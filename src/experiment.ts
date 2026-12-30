import type { PGlite } from "@electric-sql/pglite";
import type { Frame, Run, Snapshot, Strategy, Fault } from "./model.ts";

// Sender and receiver use disjoint tables. Cross-service foreign keys would
// accidentally give the simulated warehouse access to the shop's state.
export const schema = `
CREATE TABLE orders (order_id integer PRIMARY KEY);
CREATE TABLE outbox (
 event_id text PRIMARY KEY,
 order_id integer NOT NULL REFERENCES orders,
 sent boolean NOT NULL DEFAULT false
);
CREATE TABLE receipts (event_id text PRIMARY KEY);
CREATE TABLE shipments (
 label_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 order_id integer NOT NULL,
 event_id text NOT NULL
);`;

export async function snapshot(db: PGlite): Promise<Snapshot> {
  return {
    orders: (
      await db.query<Snapshot["orders"][number]>(
        "SELECT * FROM orders ORDER BY order_id",
      )
    ).rows,
    outbox: (
      await db.query<Snapshot["outbox"][number]>(
        "SELECT * FROM outbox ORDER BY event_id",
      )
    ).rows,
    receipts: (
      await db.query<Snapshot["receipts"][number]>(
        "SELECT * FROM receipts ORDER BY event_id",
      )
    ).rows,
    shipments: (
      await db.query<Snapshot["shipments"][number]>(
        "SELECT * FROM shipments ORDER BY label_id",
      )
    ).rows,
  };
}
const insertOrder = "INSERT INTO orders VALUES (1042);";
const enqueue =
  "INSERT INTO outbox (event_id, order_id) VALUES ('evt-1042', 1042);";
const pending = "SELECT event_id, order_id FROM outbox WHERE sent = false;";
const ack = "UPDATE outbox SET sent = true WHERE event_id = 'evt-1042';";
export const claim = `INSERT INTO receipts (event_id)
VALUES ('evt-1042')
ON CONFLICT (event_id) DO NOTHING
RETURNING event_id;`;
export const ship =
  "INSERT INTO shipments (order_id, event_id) VALUES (1042, 'evt-1042');";

// Only fixed instructional SQL is executed. No URL or user data enters a query.
export async function experiment(
  db: PGlite,
  strategy: Strategy,
  fault: Fault,
): Promise<Run> {
  const frames: Frame[] = [];
  const run = { strategy, fault, frames };
  const durable = strategy !== "direct";
  const guard = strategy === "inbox";
  let attempts = 0;
  async function record(
    station: Frame["station"],
    title: string,
    detail: string,
    sql = "",
    tone: Frame["tone"] = "normal",
  ) {
    frames.push({
      station,
      title,
      detail,
      sql,
      tone,
      attempts,
      rows: await snapshot(db),
    });
  }
  const clear =
    "TRUNCATE orders, outbox, receipts, shipments RESTART IDENTITY;";
  await db.exec(clear);
  await record(
    "shop",
    "Order received",
    "The shop receives order #1042. Nothing has committed yet.",
    clear,
  );
  const producer = [
    "BEGIN;",
    insertOrder,
    ...(durable ? [enqueue] : []),
    fault === "rollback" ? "ROLLBACK;" : "COMMIT;",
  ].join("\n");
  await db.exec(producer);
  if (fault === "rollback") {
    await record(
      "shop",
      "Order rolled back",
      "The transaction failed before commit. The warehouse should never see this order.",
      producer,
      "fault",
    );
    return run;
  }
  await record(
    "shop",
    durable ? "Order and event committed" : "Order committed",
    durable
      ? "One transaction saved order #1042 and a pending event. The relay can find it after a restart."
      : "Only the order is stored. The next step depends on the shop process staying alive.",
    producer,
  );
  if (fault === "lost") {
    await record(
      "shop",
      "Shop process stopped",
      durable
        ? "The pending event survived the crash. A relay can pick it up."
        : "The order survived, but the send was only in memory. There is no retry record.",
      "",
      "fault",
    );
    if (!durable) return run;
  }
  for (let pass = 0; pass < 2; pass++) {
    if (durable && !(await db.query(pending)).rows.length)
      throw new Error("Expected a pending event");
    attempts++;
    await record(
      "relay",
      pass
        ? "Event sent again"
        : durable
          ? "Relay sent the event"
          : "Shop sent the event",
      pass
        ? "The same event ID arrives a second time. The sender still sees an unconfirmed delivery."
        : durable
          ? "The relay reads evt-1042 from the outbox and sends it. The row stays pending until confirmation."
          : "The shop contacts the warehouse directly. This strategy makes a single attempt.",
      durable ? pending : "",
      pass || fault === "lost" ? "recovery" : "normal",
    );
    const interrupted = pass === 0 && fault === "interrupted";
    const executed = ["BEGIN;"];
    let applied = true;
    await db.transaction(async (tx) => {
      if (guard) {
        executed.push(claim);
        applied = (await tx.query(claim)).rows.length === 1;
      }
      if (applied) {
        executed.push(ship);
        await tx.query(ship);
      }
      if (interrupted) await tx.rollback();
    });
    executed.push(interrupted ? "ROLLBACK;" : "COMMIT;");
    const sql = executed.join("\n");
    if (interrupted) {
      await record(
        "warehouse",
        "Warehouse rolled back",
        guard
          ? "The receipt and shipment rolled back together. The retry can still claim the event."
          : "The shipment did not commit. " +
              (durable
                ? "The outbox still has a pending event."
                : "Direct send has no retry record."),
        sql,
        "fault",
      );
      if (!durable) return run;
      continue;
    }
    await record(
      "warehouse",
      applied ? "Shipment committed" : "Duplicate ignored",
      !applied
        ? "The event ID already exists. RETURNING yielded no row, so the warehouse skipped the insert."
        : pass && fault === "ack"
          ? "Without a receipt check, the same event created a second shipping label."
          : guard
            ? "The receipt and label committed together. One event ID can claim this effect once."
            : "The warehouse created a shipping label for #1042.",
      sql,
      !applied ? "recovery" : pass && fault === "ack" ? "fault" : "normal",
    );
    if (!pass && fault === "ack") {
      await record(
        "relay",
        "Confirmation lost",
        durable
          ? "The relay stopped before it marked the event sent. The shipment already exists."
          : "The sender cannot tell if the warehouse succeeded. This direct sender does not retry.",
        "",
        "fault",
      );
      if (!durable) return run;
      continue;
    }
    if (durable) {
      await db.exec(ack);
      await record(
        "relay",
        "Delivery confirmed",
        "The relay marked the outbox event sent. It will no longer appear in the pending query.",
        ack,
      );
    } else
      await record(
        "relay",
        "Delivery confirmed",
        "The warehouse confirmed the single attempt.",
      );
    return run;
  }
  throw new Error("Recovery did not finish");
}
