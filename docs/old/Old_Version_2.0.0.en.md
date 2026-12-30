# ChunkDummy Old_Version_2.0.0

> This is historical documentation, not the current release. See [README.en.md](../../README.en.md) for current3.x documentation.
> Final source archive for this major version: `legacy/ChunkDummy-2.x-source.zip`.

### 2.0.0 — Genuine SimulatedPlayer companions; no more fabricated witch spawning

**Why1.8 compensation was discarded:** It periodically called `spawnEntity("minecraft:witch",...)` to bypass vanilla spawning rules. The user explicitly rejected that workaround. All1.8 compensation functions, spawn-point learning, timers and `chunkdummy:witch_spots_v1` use are **removed from2.0**. It directly spawns no witches; drops, kills and natural spawn conditions stay with the real vanilla witch-tower mechanics.

**Existing implementations and official API consulted on2026-12-31:**

- Official `@minecraft/server-gametest` [`SimulatedPlayer`](https://learn.microsoft.com/minecraft/creator/scriptapi/minecraft/server-gametest/simulatedplayer) and `spawnSimulatedPlayer(location,name,gameMode)`. It is an official player simulation, not a custom mob and not a tag on an armor stand. Normal worlds need **Beta APIs** enabled and matching beta dependencies.
- [ForestOfLight/Canopy](https://github.com/ForestOfLight/Canopy) v1.6.4 (MIT, for MC26.70; tested here on Bedrock1.26.71). Inspected `Canopy[BP]/manifest.json`, `scripts/src/classes/simplayer/Understudy.js` and `Understudies.js`: imports `spawnSimulatedPlayer`, uses `2.13.0-beta` server, `2.5.0-beta` server-ui and `1.0.0-beta` gametest, identifies simplayers with `instanceof SimulatedPlayer`, and captures state before removal. Its README requires the Beta APIs experiment.
- [ForestOfLight/Understudy](https://github.com/ForestOfLight/Understudy), a former Canopy extension for simulated-player control (`/simplayer:join/leave/rejoin`, rejoining/saving rules), now documented as folded into Canopy from MC26.40. It establishes the spawn-and-keep-a-player-client-nearby approach.2.0 uses only the official API and a small independent lifecycle implementation; it does not bundle the entire Canopy addon or depend on its commands/rules.
- A standalone minimal probe first placed a `SimulatedPlayer` at the tower while the real player stayed home and all ChunkDummy compensation was disabled. Engine-natural witch events rose3→5 in about30s at the same hut point; `world.getAllPlayers()` listed both real and simulated players with `typeId="minecraft:player"`. Removing the sim made it disappear from the player list. Only then was the mechanism integrated.

**2.0 implementation:**

- BP manifest is `[2,0,0]`, depending on `@minecraft/server 2.13.0-beta`, `@minecraft/server-ui 2.5.0-beta`, `@minecraft/server-gametest 1.0.0-beta`; RP and mutual dependency are also `[2,0,0]`. Beta APIs must be enabled before use.
- `createAnchor()` still creates and equips the vanilla armor stand, creates the9×9 ticking area, commits the record and consumes the item. It then calls `ensureSimulatedPlayer(record)`: `spawnSimulatedPlayer({x,y,z,dimension},"CD_<entity digits>",GameMode.Survival)` creates a real player at the dummy, tagged `chunkdummy_simplayer`, displayed as `区块假人·模拟玩家`, with its stable name saved as optional seventh anchor field `simName`. Existing6-field1.x records remain readable.
- `restoreAnchors()` adopts or recreates companions for restored dummies. Every20 ticks, while the armor-stand anchor remains valid, reconciliation recreates a missing companion. `removeSimulatedPlayer()` only releases it with the dummy (manual break/viewer deletion/eviction); startup `cleanupOrphanSimulatedPlayers()` removes tagged simulated players with no anchor. The removal path captures `.name` before `.remove()`, since an invalidated simulated-player handle cannot be read afterward; an initial logging failure was found and fixed in the real test.
- The host/server must stay running. A simulated player is an in-game actor, not a remote network client, and cannot advance an exited world. It enters the player list and can affect player count, mob caps, sleeping percentage and other “real player present” rules. Natural spawning is emphasized here; not every sleeping/scoreboard/AFK consequence has been separately accepted. Survival simplayers may take damage/die; a still-valid anchor recreates them. A visible second player is an inherent trade-off of genuine player presence.

**1.x backup and migration:**

- Before editing2.0, the complete old source, bilingual docs and final `ChunkDummy-1.8.0.mcaddon` were archived. Final1.x source (1.8.0, including1.5/1.6 UI,1.7 area healing and1.8's rejected compensation) is now archived as [ChunkDummy-1.x-source.zip](../../legacy/ChunkDummy-1.x-source.zip) for rollback/audit. **2.0 contains no1.8 compensation code or witch-spot data.**
- 2.0 shares UUIDs with1.x and replaces it; do not enable both. Pre-2.0 worlds must update ChunkDummy BP/RP references to `[2,0,0]` and enable Beta APIs. The delivered original is already converted.

**2.0 in-game verification (only disposable experimental copies used `DEBUG=true`; final package/install is `DEBUG=false`):**

1. In the final1.8 working state with base `(-626.5,96,-357.5)` and tower `(373.5,100,2150.5)` dummies,2.0 automatically created `CD_128849017352` and `CD_133143986155`; chat reported both joining. Debug summary: `max=300 used=162 anchors=2 restored=true healing=0 sims=2 simSpawns=2 simFailures=0 simRemovals=0`; both areas `chunks=81 full=true`; both companions `type=minecraft:player`; real player remained home at `(-637.5,64,-349.5)`. Natural engine spawn events rose3→8 in about30s, last at `(370.7,66.0,2148.0)`, with no `offline/spots` or scripted witch spawning.
2. Removing only the base companion in play recreated the same-named `minecraft:player` within5s: `sims=2`, `simSpawns=3`, `simRemovals=1`.
3. Breaking only the base armor stand released its area and companion after~7s: `used=81 anchors=1 sims=1 simRemovals=2`. The tower area/companion stayed; natural events rose4→5.
4. Placing a new2.0 dummy through the DEBUG placement entry (same `createAnchor` path) produced `CD_141783920709` joining and a second area `chunks=81 full=true`; state `anchors=2 used=162 sims=2 simSpawns=4`. A full close/reopen still had exactly2 companions, with no duplicate accumulation.
5. A clean candidate was made from the current1.8 original baseline: keep both anchors and original UI pack reference, update BP/RP to `[2,0,0]`, set `level.dat.experiments.gametest=1`, and delete the obsolete `chunkdummy:witch_spots_v1` property from LevelDB. It booted on Bedrock1.26.71, reported both `CD_...` companions joining, `anchors=2 used=162`, both areas `full=true`, `sims=2 simSpawns=2 simFailures=0 simRemovals=0`, real player home, `witchSpawns=4` (last at tower ground);30s later `witchSpawns=8` with still2 companions. Final package was then installed as `DEBUG=false` and test worlds removed.

**Final original:** `140,001,837` bytes, SHA-256 `dc36e0b3f96a51e597a4b5a3946e7e2f838d5070c87566608e8917239680ceba`. The Experimental badge is required for Beta APIs. It was written to the same original path; the untouched source remains at `Minecraft-Backups/Original-我的世界2-pre-witch-fix-2026-12-31_002346.mcworld` (hash `0532921e...019975`).
