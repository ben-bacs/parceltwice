# The dispatch floor

The learner should see the extra box before reading the explanation. Keep the order number fixed at 1042. Each box corresponds to one committed shipment row. A retry is a delivery attempt, not a new order.

```
mark  ParcelTwice    Simulator    Outcome matrix          Guide    GitHub
One order. Two shipments.                                  Share replay
Strategy [ ... ]           Failure [ ... ]                 Run replay
┌ PostgreSQL status                                       order barcode ┐
│       Shop    ======>     Relay     ======>    Warehouse    boxes     │
└ play   previous  next   ──────────●                  step / total     ┘
Event trace     Database     SQL                              Export
selectable steps                               explanation + evidence
```

Use left aligned Manrope for the UI and JetBrains Mono for identifiers, SQL and counts. Ink #142344, signal blue #2852d9, drafting paper #edf4ff, carton #ffb948, success #08765d and fault #bc3c21. A hand-built vector conveyor takes the place of a row of metric tiles. Its stenciled stations stay still while the parcel count changes. Use text alongside fault and recovery colors.

Keep controls above the scene. On phones, stack selectors and show station names under the drawing. No autoplay on arrival. Show the final state first, with replay on demand. Manual step controls and an accessible range allow inspection without animation. A shared URL should re-run the chosen case and return to the selected step. On slow loads retain the scene and a truthful status. On worker failure offer a reload.

## Review checklist

- Traverse every control by keyboard. The guide should close on Escape and restore focus.
- At 375 px fit the page without horizontal scrolling. Allow code and wide tables their own scrolling region.
- Check four failure points and the clean baseline across all three strategies at normal and reduced motion. Make sure the retry count and box count can differ.
- Test a cold visit to a shared intermediate frame. Inspect row values before and after acknowledgement.
