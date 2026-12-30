# ChunkDummy Old_Version_1.5.0

> This is historical documentation, not the current release. See [README.en.md](../../README.en.md) for current3.x documentation.
> Final source archive for this major version: `legacy/ChunkDummy-1.x-source.zip`.

### 1.5.0 — Multi-select deletion inside the viewer

Requested: add deletion to the list; clicking Delete shows a checkbox before each dummy; check then delete; selected dummies vanish, areas release, automatically exit deletion. The first implementation simulated this with `ActionFormData`: each row button labelled `[  ]`/`[✓]`, a click updated a Set and called `show` again for the entire form; bottom `Delete selected(n)` showed the live count plus a `Cancel delete` button. Selections persisted until confirmation and deletion logic was correct — six dummies, rows1 and2 chosen → four remain renumbered1–4. But every individual click closed and reopened the whole form; the user reported a visible “flash/flicker” and asked whether this is a Minecraft limitation.
