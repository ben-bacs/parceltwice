import { before, after, test } from "node:test";
import { strict as assert } from "node:assert";
import { PGlite } from "@electric-sql/pglite";
import { experiment, schema, snapshot } from "../src/experiment.ts";
import { strategyKeys, faultKeys, selection } from "../src/model.ts";
const db = new PGlite();
before(async () => {
  await db.exec(schema);
});
after(async () => {
  await db.close();
});
for (const strategy of strategyKeys)
  for (const fault of faultKeys) {
    test(strategy + " / " + fault, async () => {
      const { frames } = await experiment(db, strategy, fault);
      const last = frames.at(-1)!;
      const durable = strategy !== "direct";
      const orders = Number(fault !== "rollback");
      const expected = {
        clean: 1,
        rollback: 0,
        lost: +durable,
        interrupted: +durable,
        ack: strategy === "outbox" ? 2 : 1,
      }[fault];
      assert.equal(last.rows.orders.length, orders);
      assert.equal(last.rows.shipments.length, expected);
      assert.equal(last.rows.outbox.length, durable ? orders : 0);
      assert.ok(last.rows.outbox.every((row) => row.sent));
      assert.equal(
        last.rows.receipts.length,
        strategy === "inbox" ? orders : 0,
      );
      assert.equal(
        last.attempts,
        fault === "rollback" || (!durable && fault === "lost")
          ? 0
          : durable && ["ack", "interrupted"].includes(fault)
            ? 2
            : 1,
      );
      assert.deepEqual(last.rows, await snapshot(db));
      for (const frame of frames) {
        const rows = frame.rows;
        assert.ok(
          rows.shipments.every(
            (s) => s.order_id === 1042 && s.event_id === "evt-1042",
          ),
        );
        if (strategy === "inbox")
          assert.equal(rows.receipts.length, rows.shipments.length);
        if (durable) assert.equal(rows.orders.length, rows.outbox.length);
        if (frame.title === "Warehouse rolled back")
          assert.equal(rows.shipments.length, 0);
        if (frame.title === "Confirmation lost" && durable)
          assert.equal(rows.outbox[0].sent, false);
      }
    });
  }
test("every run starts empty and replays deterministically", async () => {
  const run = await experiment(db, "inbox", "ack");
  await experiment(db, "outbox", "ack");
  assert.deepEqual(run, await experiment(db, "inbox", "ack"));
  assert.equal(run.frames[0].rows.orders.length, 0);
});
test("share links only accept known configurations", () => {
  assert.deepEqual(
    selection("?strategy=constructor&fault=__proto__&step=-3"),
    selection(""),
  );
  assert.deepEqual(selection("?strategy=inbox&fault=lost&step=2"), {
    strategy: "inbox",
    fault: "lost",
    step: 1,
  });
});
