# Why replay one order?

The learner is a backend developer who already understands a database transaction and wants to know where its guarantee ends. The question for a design review is deceptively small. If the warehouse accepted my request and I timed out, should I send it again?

## Evidence and product decisions

1. **A successful commit can strand a notification.** The [AWS transactional outbox guide](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html) describes the split between saving application state and notifying another service. The lab starts with an order and one shipping instruction. Stop immediately after commit. Compare the empty direct-send record with the pending outbox record.
2. **Marking a message sent is another write.** The [transactional outbox pattern](https://microservices.io/patterns/data/transactional-outbox.html) identifies the window after publication and before bookkeeping. Here the relay calls a warehouse synchronously. Once that receiver commits, losing the response has the same retry consequence. A broker acceptance and a warehouse commit are different boundaries in a brokered system.
3. **Duplicates are normal inputs.** [Stripe’s delivery guidance](https://docs.stripe.com/webhooks#handle-duplicate-events) covers repeated event IDs and separate events that describe the same object. ParcelTwice models the former. Two different IDs for the same business action would require a business key such as a fulfillment ID. Using order ID alone would block legitimate split shipments.
4. **A receipt must share the effect’s transaction.** The [idempotent consumer pattern](https://microservices.io/patterns/communication-style/idempotent-consumer.html) motivates durable processed-message records. [PostgreSQL transaction semantics](https://www.postgresql.org/docs/current/tutorial-transactions.html) explain the rollback case. The interrupted warehouse run exercises the subtle failure where storing a receipt too early could suppress valid recovery.
5. **The database decides the claim.** With a unique key and [INSERT ... ON CONFLICT DO NOTHING RETURNING](https://www.postgresql.org/docs/current/sql-insert.html), only the successful claimant gets a row. A separate read before insert would leave a gap between the check and write. The race suite checks actual blocking with [pg_blocking_pids](https://www.postgresql.org/docs/current/functions-info.html#FUNCTIONS-INFO-SESSION).
6. **A browser is sufficient for sequential evidence.** [PGlite](https://pglite.dev/docs/about) runs PostgreSQL through WebAssembly. Its [single connection](https://pglite.dev/docs/multi-tab-worker) cannot represent competing live sessions. A separate PostgreSQL service handles that question in CI. See the [bundler notes](https://pglite.dev/docs/bundler-support) for the Vite settings.

## What existing examples do well

The [Go example by ansakharov](https://github.com/ansakharov/golang-transactional-outbox-example) runs a producer with Kafka and Postgres. The [Lydtech sample](https://github.com/lydtechconsulting/kafka-idempotent-consumer) goes further into Kafka, Debezium and integration tests. Both are good follow-ups for infrastructure behavior. For a short interview or class, the cost of bringing up that stack competes with the time available to discuss a single failure. That observation led to a static browser deployment, row-by-row inspection and a link to a specific step.

These references establish the failure modes. They do not measure learner demand. The first validation should be a small usability study. Give five developers the default case, ask them to identify the first irreversible effect, then ask for a fix and a counterexample. Record correct predictions, time to identify the lost ACK and whether anyone calls this exactly-once transport. Do not collect personal data in the app.

## Counterexamples worth keeping

- An external courier accepts the booking, then the local transaction aborts. Rolling back SQL cannot unbook that courier. A downstream idempotency key or reconciliation process is still needed.
- A receipt expires before the last possible replay. The same event can claim another label. Receipt retention has to cover redrive, delayed delivery and restore scenarios.
- A relay never returns. Durable intent permits recovery but cannot guarantee progress without a working dispatcher.
- Two independent consumers share one receipt key. One could suppress the other. Scope keys by subscriber for fan-out.
- Two distinct orders race for one remaining item. Duplicate suppression says nothing about stock allocation.

## Reproduction

Use the [architecture and result table](architecture.md) to predict each case. Run the matrix in a browser, export one evidence file and compare it with the Node replay for the same arguments. Review the transaction text and the following snapshot together. SQL for a rolled-back label can be present even when no shipment row survived.
