# ChunkDummy Old_Version_1.6.0

> This is historical documentation, not the current release. See [README.en.md](../../README.en.md) for current3.x documentation.
> Final source archive for this major version: `legacy/ChunkDummy-1.x-source.zip`.

### 1.6.0 — Native ModalFormData toggles remove per-click flicker

Driven by the1.5.0 feedback, switched to `ModalFormData` from the same `@minecraft/server-ui` library: `.label` shows instructions, `.toggle(label,{defaultValue:false})` creates one native switch per dummy, `.submitButton("Delete selected")` submits. A switch flip is handled client-side inside the already-open form and triggers no script redraw; any number of flips keep the same window open. Only pressing Delete once invokes the script's async response. `ModalFormData` is submit-based and cannot dynamically rewrite labels/button text while open, so the old `(n)` live counter and separate Cancel button were removed; the confirm label is fixed, Cancel is X/Esc back to the normal list. Control order equals records, so `response.formValues[index]===true` selects. Zero targets only warns; success sets `mode="view"` as before.

Verified with six switches: Tab focused dummy1, Enter flipped it right/ON; moving Down focused dummy2 while dummy1 stayed ON; Enter made dummy2 ON too and the modal remained open; five more Down reached the green Delete Selected button; Enter returned to the normal list after3.5s reporting two deleted, four remaining renumbered1–4. Esc left count at4; submitting zero selection showed the red warning and left4. During the test six rows were the original real user dummy first plus five temporary DEBUG dummies2–6; deleted rows were exactly1,2. The backup was restored afterwards.
