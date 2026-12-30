# ParcelTwice

**One order. Two shipments. Where did the second box come from?**

[Open the lab](https://ben-bacs.github.io/parceltwice/) · [Catch the lost ACK](https://ben-bacs.github.io/parceltwice/?strategy=outbox&fault=ack&step=5) · [Inspect the fix](https://ben-bacs.github.io/parceltwice/?strategy=inbox&fault=ack&step=7) · [CI](https://github.com/ben-bacs/parceltwice/actions)

ParcelTwice is an interactive lab for transactional outboxes and idempotent consumers. It runs 15 experiments in browser PostgreSQL. Step through the same order with different failures, inspect committed rows, and export a reproducible JSON trace. No account, API key or Docker setup needed for the demo.

![One order and two shipments in the ParcelTwice simulator](docs/preview.png)

## Find the bug in a minute

1. Open the default experiment. Pick **Confirmation lost** in the event trace, then **Database**. The warehouse already has a label. The sender still has an unsent event.
2. Step forward twice. The same event has produced a second label.
3. Select **Outbox + idempotent consumer**. Find **Duplicate ignored** in the trace. Open **SQL**. The insert now returns no receipt on retry, so the warehouse skips the second label.
4. Switch the failure to **Before shipment commit**. Why does that retry still work? The receipt rolled back with the label.

The transactions are real. The network, restart, and carrier are simulated. A shipment means one committed database row. The browser uses one connection. A separate PostgreSQL service in CI checks contention between two concurrent consumers.

## Run locally

Use Node.js 24.7+ on the 24.x line and npm.

```sh
npm ci
npm run dev
```

Reproduce a run in a terminal after installing dependencies.

```sh
npm run --silent replay -- outbox ack > duplicate.json
npm run --silent replay -- inbox ack > guarded.json
```

Strategies are `direct`, `outbox` and `inbox`. Failures are `clean`, `rollback`, `lost`, `interrupted` and `ack`.

## Verify

```sh
npx playwright install chromium --only-shell
npm run check
```

This runs 17 Node tests, type checking, the Vite build and Playwright with accessibility checks. For the two-writer tests, set `LAB_DATABASE_URL` to a disposable local PostgreSQL database with schema creation rights and run `npm run test:race`. CI provisions PostgreSQL 16 for this. The lab itself never connects to that service.

## Read the design

- [Research and counterexamples](docs/research.md)
- [System architecture, schema and expected outcomes](docs/architecture.md)
- [Interface and accessibility](docs/design.md)
- [Teaching guide and roadmap](docs/roadmap.md)
- [Development workflow](AGENTS.md)

The [Pages workflow](.github/workflows/check.yml) checks pull requests and publishes successful main builds. MIT for original code. Bundled dependencies retain their [own licenses](public/third-party.txt).
