# ChunkDummy Old_Version_1.3.0

> This is historical documentation, not the current release. See [README.en.md](../../README.en.md) for current3.x documentation.
> Final source archive for this major version: `legacy/ChunkDummy-1.x-source.zip`.

### 1.3.0 — Keep only newest six, oldest-first eviction

Added `MAX_ACTIVE_DUMMIES=6` and Map insertion order as placement order (persisted JSON array follows the same order). Records are `[entityId, areaId, dim, x, y, z]`; new ones append. At full capacity the oldest is removed from entity, ticking area and registry. Legacy worlds with ten dummies trim to newest six during startup via `trimAnchorsToLimit()`. If the 300-chunk hard cap still lacks room after freeing the oldest, older entries are freed until creation succeeds; that edge may leave fewer than six and is documented. Debug-measured: 10→6; next placement at six removed oldest id `-47244640206`, added new id `-60129542124`, other five unchanged, `anchors=6`, `used=90/300`, six areas each `full=true`.
