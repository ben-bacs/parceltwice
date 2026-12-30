import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Client } from "pg";
import { schema, claim, ship } from "../src/experiment.ts";

const url = process.env.LAB_DATABASE_URL;
if (!url)
  throw new Error(
    "Set LAB_DATABASE_URL to a disposable local PostgreSQL database.",
  );
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname))
  throw new Error("Use a loopback test server.");
for (const finish of ["COMMIT", "ROLLBACK"]) {
  test("concurrent dispatch while first writer will " + finish, async () => {
    const scope = "race_" + randomUUID().replaceAll("-", "");
    const [a, b, observer] = Array.from(
      { length: 3 },
      () => new Client({ connectionString: url, statement_timeout: 12000 }),
    );
    try {
      await Promise.all([a.connect(), b.connect(), observer.connect()]);
      await observer.query("CREATE SCHEMA " + scope);
      for (const c of [a, b]) await c.query("SET search_path TO " + scope);
      await a.query(schema);
      const pid = (await b.query("SELECT pg_backend_pid() AS pid")).rows[0].pid;
      await a.query("BEGIN");
      assert.equal((await a.query(claim)).rowCount, 1);
      await a.query(ship);
      await b.query("BEGIN");
      const second = b.query(claim);
      // Attach a rejection handler while polling so a DB error cannot escape.
      void second.catch(() => {});
      let blocked = false;
      for (let i = 0; i < 150; i++) {
        const q = await observer.query(
          "SELECT cardinality(pg_blocking_pids($1)) > 0 AS blocked",
          [pid],
        );
        if (q.rows[0].blocked) {
          blocked = true;
          break;
        }
        await delay(20);
      }
      assert.ok(blocked, "the second writer must actually wait on a lock");
      await a.query(finish);
      const accepted = (await second).rowCount;
      assert.equal(accepted, finish === "COMMIT" ? 0 : 1);
      if (accepted) await b.query(ship);
      await b.query("COMMIT");
      for (const t of ["shipments", "receipts"])
        assert.equal((await a.query("SELECT * FROM " + t)).rowCount, 1);
    } finally {
      await Promise.allSettled([a.end(), b.end()]);
      try {
        await observer.query("DROP SCHEMA IF EXISTS " + scope + " CASCADE");
      } finally {
        await observer.end();
      }
    }
  });
}
