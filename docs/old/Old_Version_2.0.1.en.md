# ChunkDummy Old_Version_2.0.1

> This is historical documentation, not the current release. See [README.en.md](../../README.en.md) for current3.x documentation.
> Final source archive for this major version: `legacy/ChunkDummy-2.x-source.zip`.

### 2.0.1 — Fix modal toggle off-by-one when deleting a single one of several candidates

**User report:** With multiple candidate dummies, selecting just one failed to delete it. The bug existed in1.x and was inherited by2.0.0 because it used the same form-value mapping; it was not caused by SimulatedPlayer support.

**Reproduction in2.0.0 with two candidates and real keyboard input:**

- The delete `ModalFormData` had a `.label(...)` instruction before the per-dummy `.toggle(...)`. Bedrock includes a `null` entry in `response.formValues` for the label.
- Toggling only row1 returned `[null,true,false]`. Old code mapped that from index0 onto the two dummies, so the `true` at index1 selected row2: it reported “Deleted1” but deleted the wrong dummy. In the test, selecting the base dummy left the base dummy and removed the tower dummy.
- Toggling only row2 returned `[null,false,true]`. Old code inspected only indices0 and1 (`null,false`), produced zero targets and showed the red “No dummies selected” warning. This is the reported single-selection failure.
- Earlier tests toggled multiple/all at once. `[null,true,true]` mapped to both first entries true, masking the one-position shift.

**Fix in2.0.1:**

- Derive the number of leading non-toggle slots from the response length: `toggleOffset = values.length - records.length`; map only `toggles = values.slice(toggleOffset)` onto records. If fewer values than toggles are returned, safely return to normal view with a red warning and delete nothing. `DEBUG=true` logs raw `values`, `offset` and sliced `toggles`; release has `DEBUG=false` and no debug chat.

**Real keyboard regression with two candidates in disposable copies:**

1. Only row1 ON: raw `[null,true,false]` → `offset=1` → `[true,false]`; reported one deleted and the original row2 remained. Before the fix this same action kept row1 and wrongly removed row2.
2. Added another dummy to make two entries again, only row2 ON: raw `[null,false,true]` → `[false,true]`; reported one deleted and original row1 remained. Before the fix this reported no selection.
3. Neither ON: raw `[null,false,false]` → `[false,false]`; red warning, neither dummy removed, both remained.
4. Both ON: raw `[null,true,true]` → `[true,true]`; reported two deleted and0 remained. Subsequent debuginfo: `max=300 used=0 anchors=0 sims=0 simRemovals=4 simFailures=0`; both dummies, both areas and both companion simulated players were released.

The original world update only advanced BP/RP references from `[2,0,0]` to `[2,0,1]`; all other79 world/database entries matched their previous SHA-256 hashes. Final original: `140,001,827` bytes, SHA-256 `077f541d67d74a274d756507f08a0b3f6aefd2479e8678d859b6fd11289126a8`. Local install is2.0.1 `DEBUG=false`.
