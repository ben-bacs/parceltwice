import { PGlite } from "@electric-sql/pglite";
import { experiment, schema } from "../src/experiment.ts";
import { strategyKeys, faultKeys } from "../src/model.ts";
const [s, f, ...rest] = process.argv.slice(2);
const strategy = strategyKeys.find((key) => key === s);
const fault = faultKeys.find((key) => key === f);
if (!strategy || !fault || rest.length) {
  console.error(
    "Usage: npm run --silent replay -- <" +
      strategyKeys.join("|") +
      "> <" +
      faultKeys.join("|") +
      ">",
  );
  process.exitCode = 2;
} else {
  const db = new PGlite();
  try {
    await db.exec(schema);
    const run = await experiment(db, strategy, fault);
    console.log(
      JSON.stringify({ format: 1, step: run.frames.length, ...run }, null, 2),
    );
  } finally {
    await db.close();
  }
}
