# ChunkDummy Old_Version_1.4.0

> This is historical documentation, not the current release. See [README.en.md](../../README.en.md) for current3.x documentation.
> Final source archive for this major version: `legacy/ChunkDummy-1.x-source.zip`.

### 1.4.0 — Any-planks viewer and UI correction

The user requested a viewer crafted from any planks, right-click to see dummy count and coordinates; its model was the copper-helmet dummy inside a display frame, borrowing only the model with no actual frame functionality. Implemented as `chunkdummy:dummy_viewer`; a generated 64×64 pixel wooden-frame-dummy icon comes from `make_chunkdummy_icon.py`; shapeless single-ingredient recipe uses `tag: minecraft:planks` for all planks. It reuses the same right-click trigger components as the dummy but is not consumed.

The first attempt printed the list to chat. The user corrected it to "open a separate list like SignWay." Switched to `@minecraft/server-ui` `ActionFormData`, a dedicated window titled `区块假人查看器` with count and each line `index.DummyN(x,y,z)`. Ordering equals eviction order; coordinates come from live entity location with one decimal. Normal mode later gained Delete Dummies / Close buttons.

Localization bug: RP initially only had `item.chunkdummy:chunk_dummy.name`, but this build requested the no-suffix `item.chunkdummy:chunk_dummy`, showing a raw key. Both no-suffix and `.name` keys are now written and Chinese name fixed to `区块假人`; viewer uses both keys with `区块假人查看器`. Text/icon changes require a full client restart to clear resource caches.
