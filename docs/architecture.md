# Architecture and database

```mermaid
flowchart LR
    UI[Simulator and matrix] -->|start| Worker[Dedicated worker]
    Worker --> Runner[Experiment runner]
    CLI[Node replay] --> Runner
    Runner -->|fixed SQL| DB[(PGlite in memory)]
    DB -->|rows after each step| Runner
    Worker -->|15 traces| UI
    UI --> File[JSON export]
    CI[Race tests] -->|two writers and observer| PG[(PostgreSQL 16)]
```

## Execution

One tab creates one worker. The worker initializes the schema once, resets all tables and identity sequences at the start of each experiment, and takes ordered SELECT snapshots after each logical action. It sends a batch of traces, then releases the database. The main thread only selects saved frames. Sharing sends strategy, failure and one-based step in a URL. Reloading re-executes the experiments. No service receives orders. The hosting provider still sees ordinary page and asset requests.

A fresh database yields deterministic rows for a fixed build. The current schema, sample values and queries live in [experiment.ts](../src/experiment.ts). The Node command and browser worker import that same function. User input selects an enumerated case. There is no user-supplied SQL. The network, crash and restart are scripted control flow. The insert, conflict check, commit and rollback execute inside PostgreSQL.

| Ownership | Relation | Key | Meaning |
| --- | --- | --- | --- |
| Shop | orders | order_id | Accepted order |
| Shop | outbox | event_id | Intent to send, with an order FK and a sent flag |
| Warehouse | receipts | event_id | One claim per event for this single consumer |
| Warehouse | shipments | label_id | Shipment effect. Duplicate event IDs deliberately allowed |

The producer wraps order plus optional outbox insert in one transaction. The relay selects pending work. The receiver optionally inserts a receipt and uses the returned row count to decide whether to insert a shipment in that transaction. The outbox update happens after the receiver commits. At the ACK failure cut the retry uses the same event ID. With no outbox, the direct strategy makes at most one send. A direct ACK failure leaves the sender uncertain even though an observer sees one label.

## Expected final shipment rows

| Failure | Direct | Outbox | Outbox + receipt |
| --- | ---: | ---: | ---: |
| None | 1 | 1 | 1 |
| Before order commit | 0 | 0 | 0 |
| After order commit | 0 | 1 | 1 |
| Before shipment commit | 0 | 1 | 1 |
| After shipment before ACK | 1 | 2 | 1 |

Only producer rollback leaves zero accepted orders. In guarded runs the receipt count equals the shipment count after every step. A rolled-back identity allocation may leave a gap in label IDs. Count rows instead of inferring shipment counts from an ID.

## Concurrency and scope

The [native test](../tests/race.test.ts) creates a random schema in a loopback test database. Connection A claims an event and creates a label without closing its transaction. B tries the same insert. An observer requires an actual wait before A commits or rolls back. In the commit case B gets zero rows. In the rollback case B claims and completes the shipment. Both finish with one receipt and one label. Cleanup drops only that run's schema. Browser tests cannot substitute for the two sessions.

There is one event, one subscriber and at most one injected failure per run. There is no broker, distributed transaction, real network interruption, carrier integration, clock, queue leasing, or ordering simulation. A real dispatcher needs ownership for pending rows, backoff, poison-message handling, expiry policy and observability. Reliability here means one committed local effect for the modeled retries. It does not imply exactly-once transport.

## Trace contract, version 1

An export has format, strategy, fault, step and frames. Step is the one-based selected frame. Frames have station, title, detail, tone, sql, attempts and rows. Empty SQL means the action happened outside the database. Snapshot queries and transaction library housekeeping are omitted. The recorded SQL describes branch decisions in the fixed fixture, not a generalized executable migration. Treat old links as references to a scenario on the current build. Save JSON for immutable evidence.
