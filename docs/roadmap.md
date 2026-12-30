# Product plan and teaching guide

## Audience and scope

A backend developer, instructor or reviewer has five minutes to evaluate a delivery guarantee. Success means they can explain why a committed order may have no shipment, why retrying may give it two, and which operation makes one local effect safe. Keep the core exercise free and runnable without credentials.

## Five-minute exercise

| Time | Show | Ask |
| --- | --- | --- |
| 0–1 min | Direct send, after order commit | What survives the crash? |
| 1–2 min | Same failure with outbox | Which row allows recovery? |
| 2–3 min | Outbox, after shipment before ACK | Why is the second delivery rational? |
| 3–4 min | Guarded retry, SQL and receipts | What makes two workers agree on a winner? |
| 4–5 min | Receiver rollback | What if the carrier API already booked a truck? |

Look for mention of transaction boundaries, unique constraints, and uncertainty after timeout. A strong answer also distinguishes event identity from business identity. Save a JSON run for a design review. Report a surprising result with version, browser and replay URL.

## Release plan

**0.1 — replay and inspect.** One event, three strategies, five cuts, worker-based SQL, share and export, CLI reproduction, and native conflict checks. The release gate is the matrix plus both lock outcomes and a deployed browser smoke test.

**0.2 — predict before replay.** Add an optional exercise that asks how many shipments will exist before revealing the trace. Give feedback tied to the actual snapshot. Keep the simulator available immediately, support keyboard use, and store no learner identifiers. Test one wrong prediction, one correct prediction and a fresh start. Measure understanding in five observed walkthroughs before broadening scope.

**0.3 — two different IDs for one fulfillment.** Separate event and business keys. Model a new event that repeats a business operation, plus a legitimate split order. Demonstrate how a key that is too broad loses valid work. Add matrix fixtures and bump the trace format if fields change.

**Later — dispatcher behavior.** Explore leases and poison messages only when the previous scenarios are understood. Move multi-session experiments to an optional local harness. Keep the static core independent of services.

## Distribution and maintenance

Publish one failure permalink and one repair permalink in a release. A class or study group can run the exercise without sending logs to a hosted API. Keep a public issue template or request sanitized JSON only. Review dependency updates, re-run both native interleavings, verify mobile playback and compare first-visit download size before tagging.

Track activation manually in early sessions. A useful target is four of five learners explaining why a database receipt cannot make an external API call atomic. This is a target, not measured adoption. Defer accounts, analytics, paid infrastructure and real webhook delivery until a learning need justifies them.
