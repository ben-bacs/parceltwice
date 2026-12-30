import { PGlite } from "@electric-sql/pglite";
import { experiment, schema } from "./experiment.ts";
import { strategyKeys, faultKeys, type Run } from "./model.ts";
async function execute() {
  const db = new PGlite();
  try {
    await db.exec(schema);
    const runs: Run[] = [];
    for (const strategy of strategyKeys)
      for (const fault of faultKeys) {
        runs.push(await experiment(db, strategy, fault));
        self.postMessage({
          completed: runs.length,
          total: strategyKeys.length * faultKeys.length,
        });
      }
    const version = (await db.query<{ version: string }>("SHOW server_version"))
      .rows[0];
    self.postMessage({ runs, version: Object.values(version)[0] });
  } finally {
    await db.close();
  }
}
execute().catch((error) => {
  console.error(error);
  self.postMessage({ failed: true });
});
