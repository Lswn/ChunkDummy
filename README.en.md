# ChunkDummy – Simulated-Player Chunk Dummy

[简体中文](README.md) | **English**

A **Minecraft Bedrock Edition** behavior pack + resource pack adding a craftable **Chunk Dummy** and **Chunk Dummy Viewer**. In 3.x the dummy **is the official `SimulatedPlayer` itself**: right-clicking the item directly creates a `minecraft:player` actor—no armor stand. The script maintains an invisible 9×9 ticking area so the chunk keeps ticking after human players leave; the simulated player supplies genuine player presence and vanilla natural-spawn rules apply. The viewer can teleport the sender to a chosen dummy and supports persistent multi-select deletion. Since 3.0.4, dummies automatically switch to Spectator while a real player is looking at a bed during a sleep-eligible night/thunderstorm or is already asleep, so vanilla sleep detection ignores them and completes the night itself; they return to Survival when nobody is preparing to sleep or asleep. Gamerules, time and weather are never modified by the add-on. 3.0.5 keeps that behaviour unchanged while reducing detection cost: the bed raycast is polled every 2 ticks while idle and every tick once a player is looking at a bed; thunder weather is cached for 20 ticks; and the player list is fetched once per tick and indexed by name instead of being scanned again for every dummy. Since 3.0.3, the Chunk Dummy Viewer item is triggered by a non-food custom item component instead of food, so right-clicking it no longer plays an eating animation.

- Current release: **3.0.5**
- Developed/tested on Minecraft for Windows Bedrock **1.26.71**
- Minimum engine: `min_engine_version = [1,26,70]`
- Dependencies: `@minecraft/server 2.13.0-beta`, `@minecraft/server-ui 2.5.0-beta`, `@minecraft/server-gametest 1.0.0-beta`
- **The world must enable the Beta APIs experiment** and will show an Experimental badge
- Release: [dist/ChunkDummy-3.0.5.mcaddon](dist/ChunkDummy-3.0.5.mcaddon), 26,007 bytes, SHA-256 `ceb44f749a7c50394a41d74bab562b54cfbd36feb836675de5f82d7c27186bbd`
- Iteration record: [dist/ChunkDummy-3.0.1.mcaddon](dist/ChunkDummy-3.0.1.mcaddon) is the first script-compensation attempt, superseded by 3.0.2. It is kept only for design-history reference and is not recommended for installation.
- Release package is `DEBUG=false`; diagnostic output exists only in test copies

> Measured clarification: on this Windows client, **a `SimulatedPlayer` alone did not reliably keep a remote chunk loaded**. Direct remote spawning succeeded, but the tower sim reported `isChunkLoaded=false` and natural witch spawning stopped; restoring an invisible backing ticking area produced `chunkLoaded=true` and natural spawning resumed. 3.x removes the armor stand, not the required chunk loading.

## Quick Download and Install

**[Download ChunkDummy 3.0.5 (.mcaddon)](https://github.com/Lswn/ChunkDummy/releases/download/v3.0.5/ChunkDummy-3.0.5.mcaddon)** · [All releases](https://github.com/Lswn/ChunkDummy/releases)

1. Download the `.mcaddon` and open it with Minecraft to import it; the file contains both the behavior pack and the resource pack.
2. In your world, open Settings → Experiments and enable **Beta APIs** (the world will show an Experimental badge). Back up existing worlds first; old 1.x/2.x worlds migrate automatically the first time they load with 3.0.5.
3. On the same settings page, activate both the ChunkDummy behavior pack and resource pack (the resource pack must be in the Active column), then fully exit and reopen the game.
4. Requires Minecraft Bedrock 1.26.70+; tested on Windows 1.26.71. See [Installation](#installation) for details.

## Contents

- [Quick Download and Install](#quick-download-and-install)
- [Features and Recipes](#features-and-recipes)
- [Player Guide](#player-guide)
- [Installation](#installation)
- [3.x Version Notes and Verification](#3x-version-notes-and-verification)
- [Old Versions and Legacy Source Archives](#old-versions-and-legacy-source-archives)
- [Implementation](#implementation)
- [Known Limitations](#known-limitations)
- [License](#license)
- [FAQ](#faq)

## Features and Recipes

| Item | Recipe | Purpose |
|---|---|---|
| **Chunk Dummy** `chunkdummy:chunk_dummy` | Shaped: top row 3 sticks, middle centre 1 stick, bottom row stick + smooth stone slab + stick; total 6 sticks + 1 slab | Right-click top face to create a `SimulatedPlayer` dummy directly plus its invisible backing area |
| **Chunk Dummy Viewer** `chunkdummy:dummy_viewer` | One plank of any type, shapeless | Opens a standalone viewer with Teleport and Delete modes |

```text
stick     stick     stick
          stick
stick   smooth stone slab   stick
```

The item icon/held appearance still uses the original framed-dummy pixel art. The placed entity is no longer an armor stand. Both items stack to 64.

## Player Guide

### Placing a dummy

Hold **Chunk Dummy**, right-click/use the **top face** of a block. One item is consumed and an official `SimulatedPlayer` named `CD_<number>`, displayed as `区块假人·模拟玩家`, is created directly at the target. It appears in the player list as `minecraft:player` and waits in Survival.

The script creates an invisible 9×9 = 81-chunk ticking area centred on it (four chunks outward horizontally, full world height). No armor stand, copper-helmet entity or second item is used. Side faces/air are rejected with a top-face message.

### Keep only the newest six

The world/server shares one placement-ordered registry. Placing a seventh removes the oldest simulated player, its backing area and record, then adds the new one—still six. Viewer numbering is placement order, smallest is oldest/evicted first.

`world.tickingAreaManager.maxChunkCount` measured 300. A disjoint 9×9 area costs 81, so widely separated dummies usually fit only about three. Nearby areas can overlap and up to six are retained, but six is not guaranteed at arbitrary distances.

### Opening the viewer

Right-click the viewer toward air or ground; it is not consumed. The standalone `ActionFormData` lists count, number and live coordinates. Buttons in order:

1. **Teleport**
2. **Delete dummies**
3. **Close**

### Teleporting to a chosen dummy

Teleport opens `区块假人查看器 · 传送`. Each dummy is a button with its number and live coordinates; choosing one teleports only the sender to that simulated player's position. Back or X/Esc returns to normal view without moving the player.

The script prefers adjacent standable cells on the same floor, searches nearby if blocked, and finally falls back to the dummy cell. Cross-dimension Overworld/Nether/End targets are allowed. Teleport does not move, consume or delete any dummy.

### Delete mode: persistent toggles, one confirmation

Delete opens a `ModalFormData` with one native toggle per dummy, all OFF. Several can be toggled while the window stays open. **Delete selected** submits once. The script reads the final `records.length` entries of `response.formValues`, ignoring the leading `null` slot contributed by `.label(...)`, and processes only `true` records.

Deleting one dummy removes its `SimulatedPlayer`, backing ticking area and registry record together; remaining dummies are renumbered in order. Zero selection only shows a red notice; X/Esc cancels. Do not `/kill` a simulated player in normal play: reconciliation recreates it while the record exists.

## Installation

### Both packs required

| Pack | Type | Header UUID | Version | Role |
|---|---|---|---|---|
| ChunkDummy_BP | behavior pack | `a36ced4d-6e7b-45b6-a870-7439b80911bb` | `[3,0,5]` | items, recipes, dummy/area lifecycle, migration, viewer and its non-food custom component, pre-sleep Spectator switch, sleep-detection performance optimization |
| ChunkDummy_RP | resource pack | `30336922-2bb2-40f4-949e-8456000ddbca` | `[3,0,5]` | icons, names, appearance resources |

Other UUIDs: BP data `b81ae40d-5bd1-48a3-83ab-a0f794386f94`, BP script `685dfb5b-7074-40c0-ab86-5052fd402caa`, RP resources `0a650c01-35db-46a2-83c9-5ea426943521`. BP depends on `@minecraft/server 2.13.0-beta`, `@minecraft/server-ui 2.5.0-beta`, `@minecraft/server-gametest 1.0.0-beta` and RP `[3,0,5]`.

### Windows local/LAN

Back up and fully exit Minecraft. Import [dist/ChunkDummy-3.0.5.mcaddon](dist/ChunkDummy-3.0.5.mcaddon), enable **both** BP and RP in world settings, enable **Beta APIs** under Experiments, fully restart and open the world. If RP stays only under My Packs instead of Active, names/icons are missing or raw.

Old 1.x/2.x worlds can install 3.0.5 and upgrade: first load migrates the old registry, removes old dummy armor stands and creates simulated players/backing areas at the same positions. New and old packs share UUIDs and cannot be active simultaneously; back up first.

### BDS/hosted server

Stop and back up; put `BP` under `behavior_packs/chunkdummy_bp/` and `RP` under `resource_packs/chunkdummy_rp/`. Keep unrelated packs and include in world lists:

```json
{"pack_id":"a36ced4d-6e7b-45b6-a870-7439b80911bb","version":[3,0,5]}
{"pack_id":"30336922-2bb2-40f4-949e-8456000ddbca","version":[3,0,5]}
```

The server must enable/support the matching Beta experiments and `SimulatedPlayer` GameTest API; otherwise 3.x cannot run. Only world/server installation is needed for multiplayer. Ordinary crafting/interaction permission suffices; no OP or custom commands.

## 3.x Version Notes and Verification

### 3.0.5 — Sleep-detection performance optimization (behaviour unchanged, re-verified in-game)

**Goal:** Keep 3.0.4's in-game-verified pre-switch behaviour unchanged while removing idle checks and repeated lookups. There are at most six dummies, and sleep handling is only relevant when a real player is asleep or in a night/Thunder sleep window; normal daytime idling now does almost no extra work.

**Implemented in 3.0.5:**

- A real player's `isSleeping === true` is still checked every tick. As soon as any real player is asleep, dummies are excluded directly and no bed raycast is needed.
- During a night/Thunder sleep window, the 5-block bed raycast that checks whether a real player is looking at a bed is polled every 2 ticks (10 Hz) while nobody is looking. Once a player is detected looking at a bed, it is tracked every tick, so looking away restores `Survival` on the next tick. Worst-case pre-switch delay is up to one additional tick (about 50 ms).
- Thunder weather is checked and cached every 20 ticks. At night the time alone opens the window; during the day, the cached thunder state decides sleep eligibility.
- When dummies exist, `world.getAllPlayers()` is called once per tick and reused between sleep detection and dummy mode sync. Sync builds a name → registered `SimulatedPlayer` map in one pass instead of calling `findSimulatedPlayer()` for every dummy over all players, reducing O(dummies × players) to O(players + dummies).
- `setGameMode` is called only when a dummy's current mode differs from the target; normal idle or looking elsewhere causes no repeated mode writes.
- Still no `setTimeOfDay`, `setWeather`, `playersSleepingPercentage` or other gamerule changes; the release remains `DEBUG=false`.

**Mock tests:** New assertions pass: five idle night ticks make only 2–3 bed raycast calls (polling reduced); `getAllPlayers` is called once per tick; looking at a bed triggers `Spectator` within 2 ticks; once tracked, looking away restores `Survival` on the next tick. All existing tests also pass: night/day/Thunder bed looking, falling asleep/waking restoration, multiplayer, error tolerance, no dummies, viewer custom component and item JSON. The final `main.js` extracted from the release package was used for the rerun.

**In-game verification (Windows 1.26.71, real commands/keys, final release code):**

- Night, white bed placed and looked at: real player `realSleeping=false`, all three dummies pre-switched `Survival:22639 -> Spectator:13214` (`tick:value:time`).
- Looked away while still night and awake: all three dummies went `Spectator:13214 -> Survival:13553`, restored on the next tick after looking away.
- Looked at the bed again and pressed use: the screen showed “Sleep through the night”; about 5 seconds later it became day and the player woke, day counter **174→175**.
- Report after waking: no real player was asleep, and all three dummies ended at `Survival:0`.
- As in 3.0.4, time, weather and gamerules were not modified; the add-on did not complete sleep itself. The optimization only reduced detection and lookup frequency.

**Verification note:** Screenshots and the full record are in the 3.0.5 section of `ChunkDummy-verification/sleep-live/LIVE_TEST_REPORT.md` and in `ChunkDummy-verification/sleep-live/screenshots-3.0.5/`.

### 3.0.4 — Fix the sleep Spectator-switch timing (found and verified in-game)

**Problem (found in-game on Windows 1.26.71):** 3.0.2/3.0.3 switched dummies to Spectator only after detecting `isSleeping === true`. Real testing showed this is too late: Bedrock fixes the sleep participant count at the moment a player enters bed, and changing dummies to Spectator afterwards does not make the engine recalculate. The game still said “3 more players must sleep” and the night did not skip. The test recorded all three dummies becoming Spectator on the same tick as sleep, while time remained 13941 (night).

**Further diagnosis:** Using a temporary test switch to keep dummies Spectator while the player was awake, then sleeping, showed “Sleep through the night” and the night skipped after about 5 seconds (day counter +1). This proves vanilla does ignore Spectator players in the sleep ratio, but dummies must be excluded **before** the player gets into bed.

**Implemented in 3.0.4 (without touching the real-player sleep rule):**

- Every tick, for each real player: if `isSleeping === true`, or it is a sleep-eligible window (`getTimeOfDay()` in the 12541–23459 night range, or the Overworld weather is Thunder) and the player's view within 5 blocks hits a bed block (`getBlockFromViewDirection` hitting `minecraft:bed` / colored `*_bed`), switch all registered dummies to `GameMode.Spectator`.
- As soon as no real player is asleep and nobody is looking at a bed during a sleep-eligible window, restore all registered dummies to `GameMode.Survival`.
- The script still does not call `setTimeOfDay` or `setWeather`, and does not read/write `playersSleepingPercentage`; night skip, weather clearing and waking are performed natively.
- Trade-off: while a real player is looking at a bed at night/thunder (preparing to sleep) or is asleep, dummies are Spectators and stop triggering nearby natural spawning / preventing despawns; they return to Survival when the player looks away or wakes.

**In-game verification (Windows 1.26.71, test world, real commands/keys):**

- Night, not looking at a bed: `time=13106`, `realSleeping=false`, CD_1/CD_2/CD_3 all `Survival` (no unnecessary switch).
- Looked at the bed: `realSleeping=false`, all three dummies pre-switched from `Survival:2053 -> Spectator:13290`.
- Pressed use on the bed: screen showed “Sleep through the night”; about 5 seconds later it became day and the player woke, day counter 176→177.
- After waking: real player `false:2026 -> true:13606 -> false:0`; all three dummies `Survival:2053 -> Spectator:13290 -> Survival:0`.
- Control diagnostics: switching Spectator only after sleep did not skip the night; keeping Spectator before bed did.

**Verification note:** Mock tests cover night/day/thunder looking at bed, already sleeping, and waking restoration. Screenshots and the live-test record are in `ChunkDummy-verification/sleep-live/`.

### 3.0.3 — Viewer uses a non-food custom item component and no longer plays an eating animation

**Problem:** Up to 3.0.2 the Chunk Dummy Viewer item used `minecraft:food` (`can_always_eat`) to generate an `itemUse` event. Even though the script cancelled vanilla consumption, the client still played the eating animation/sound from `minecraft:use_animation: "eat"`.

**Implemented in 3.0.3:**

- `BP/items/dummy_viewer.json` removes `minecraft:food` and `minecraft:use_animation`; the viewer is no longer food.
- It keeps `minecraft:use_modifiers` (`use_duration: 0.1`), enables `minecraft:interact_button`, and binds the custom component `chunkdummy:viewer_use`.
- The script registers that component during `system.beforeEvents.startup` via `itemComponentRegistry.registerCustomComponent`: `onUse` handles right-clicking in the air and `onUseOn` handles right-clicking a block.
- Vanilla block and entity interaction events are also used as fallbacks: right-clicking a door, chest or mob with the viewer cancels the vanilla interaction and opens the same viewer, so it does not accidentally trigger block or entity behaviour.
- Repeated triggers are covered by the existing `viewerBusy` guard; the viewer lists, teleport and delete flows are unchanged.
- This iteration changes only the viewer item; the `chunkdummy:chunk_dummy` placement item keeps its original food-based trigger and may still show the vanilla use action.

**Verification:** Node mock tests cover startup registration, opening the viewer through `onUse`/`onUseOn`, cancelling block/entity interactions, suppressing held-button repeats, and verifying that the viewer JSON has no `food` or `use_animation`. The package matches the source file by file. **Windows 1.26.71 in-game testing confirmed** the viewer opens within 120 ms of pressing use, with no eating pose/particles and the item unconsumed; it opens both in the air and against a block (see `ChunkDummy-verification/viewer-3.0.3-live/`).

### 3.0.2 — Dummies become Spectator while real players sleep; vanilla sleep logic unchanged

> **Iteration record:** 3.0.1 was the first fix attempt. It counted real Overworld players, applied `playersSleepingPercentage` to them, and then called `setTimeOfDay`/`setWeather` from script. Although it did not modify gamerules, it effectively took over completion of the player's sleep flow, which did not meet the requirement that player sleep detection remain untouched. It was therefore superseded by the 3.0.2 Spectator exclusion approach. The 3.0.1 source, notes and package remain in Git history, the `v3.0.1` tag and [dist/ChunkDummy-3.0.1.mcaddon](dist/ChunkDummy-3.0.1.mcaddon) (24,988 bytes, SHA-256 `50335eec4c5f13fe151f51466ebfd382fb0129898f30e510d5747c630938ecb4`) for design-history reference only; it is not recommended for installation.

**Problem:** In 3.x the dummy is a `SimulatedPlayer`, which is a genuine `minecraft:player` that never sleeps. Vanilla night skipping requires enough non-spectator players to be asleep, so wide-awake dummies stay in the denominator and prevent real players from completing the night even when they meet the rule themselves.

**Why Spectator:** The current API has no per-player “ignore sleep” flag equivalent to Java's `sleepingIgnored` (`Entity.isSleeping` is read-only and `SimulatedPlayer` has no `sleep`/`startSleeping`). However, vanilla `playersSleepingPercentage` explicitly counts only **non-spectator players**: spectators are excluded from the sleep ratio and never sleep themselves. Temporarily making dummies Spectator therefore lets vanilla detection ignore them without the script deciding when to skip the night.

**Implemented in 3.0.2:**

- Every tick the script reads `isSleeping` for all players and considers only real players, excluding `SimulatedPlayer` instances and entities tagged `chunkdummy_simplayer`.
- As soon as **any real player is sleeping**, every registered dummy switches to Spectator (`GameMode.Spectator`). The engine then applies its native sleep check, sleep percentage, night/Thunder skip, weather clearing and waking to the real players on its own.
- When no real player is sleeping any more (normal dawn wake-up or leaving the bed), every registered dummy is restored to Survival (`GameMode.Survival`).
- The script does **not** call `setTimeOfDay`, does **not** call `setWeather`, does **not** modify `playersSleepingPercentage` or any other gamerule, and does not decide whether the real players have reached the sleep ratio. Sleep detection remains entirely vanilla.
- After a dummy dies and is recreated, is deleted/evicted through the viewer, is placed during someone's sleep, or after a world reload, the mode is re-synchronized from the current real sleeper state: Spectator while someone is asleep, otherwise Survival.
- Trade-off: while dummies are Spectators they do not trigger nearby natural mob spawning and do not prevent despawning; farms that depend on dummy player presence pause for that window. In normal single-player sleep the window lasts only from lying down until vanilla skips the night. In multiplayer, if one real player stays in bed while others remain awake, dummies stay Spectator for that whole period. They return to Survival as soon as all real players are awake.

**Verification:** The 3.0.2 initial version had Node mock tests only. In-game acceptance in 3.0.4 found that switching Spectator after falling asleep is too late for Bedrock; it was changed to pre-sleep exclusion and passed live testing, as described under 3.0.4 above.

### 3.0.0 — The simulated player is the dummy; backing chunk load still necessary

**Official API → GitHub mature projects → our glue:**

- Official [`SimulatedPlayer`](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-gametest/simulatedplayer?view=minecraft-bedrock-experimental) extends `Player`; [`spawnSimulatedPlayer`](https://learn.microsoft.com/es-mx/minecraft/creator/scriptapi/minecraft/server-gametest/minecraft-server-gametest?view=minecraft-bedrock-experimental) is not tied to a Test and `remove()` releases it. Official docs provide no ready-made item/persistence/viewer flow and no guarantee that simplayers keep remote chunks loaded.
- [Canopy v1.6.4](https://github.com/ForestOfLight/Canopy): `Understudy.js`, `Understudies.js`, `simplayerRejoining.js`, `PlayerInfoSaver.js` spawn directly at the target, persist name/location/dimension/rotation in dynamic properties, save names before shutdown and rejoin on startup, and check `dimension.isChunkLoaded(sim.location)`. Former [Understudy](https://github.com/ForestOfLight/Understudy) is folded into Canopy; its README advertises “AFK farms, load areas” and warns to spawn in Overworld before teleporting to other dimensions. Neither gives each simplayer an armor stand.
- Our code supplies only glue: item entry, persistent registry/rebuild, six cap, viewer teleport/delete, legacy migration. **Chunk loading was measured rather than assumed.**

**Controlled local test (Windows 1.26.71, Beta APIs on, real player at base):**

1. A draft with no ticking area at all succeeded at direct remote spawn (`direct=2, fallback=0, simFailures=0`), but the tower sim reported `chunkLoaded=false` and `witchSpawns=0` after about 40s. Spawning at home then teleporting also yielded false. So remote loading did not follow from the official API or Canopy description on this client.
2. Adding an invisible backing ticking area left exactly two visible entities, both `SimulatedPlayer`/`minecraft:player`, with `chunkLoaded=true` and `areaFull=true`. With the human still at base, the content log recorded `witch spawned at 370.7,66.0,2148.0` and cumulative events reached 8. Conclusion: remove the armor stand, keep the backing loader.

**Implementation in 3.0:**

- `createDummy` directly calls `spawnSimulatedPlayer` at the target and creates its invisible 9×9 area. Failures clean only the new sim/area. There is no `spawnEntity` armor-stand creation; the class is referenced only to identify/remove legacy stands.
- New registry `chunkdummy:simdummies_v3`: `[name,area,dim,x,y,z]`, plus `chunkdummy:next_sim_id_v1`. Every 20 ticks, missing/incomplete areas are rebuilt; missing players are recreated by name. Delete/eviction releases both together.
- Legacy migration reads `chunkdummy:anchors_v1`, temporarily loads old area, removes the old armor stand, creates a new simplayer/area at that position, writes the new registry, then deletes old anchor and compensation keys. Final test DB had only `CD_1` base and `CD_2` tower; `chunkdummy_anchor` tag occurrences0; no old keys.
- Viewer acts on simplayers: normal buttons Teleport / Delete / Close; teleport list with each dummy as a button and Back; delete native toggles with corrected `.label` index offset.

**Real keyboard checks:**

- Upgraded2.0.1 original copy showed exactly two simplayers and no armor stands; base/tower `chunkLoaded=true`, areas full; natural events reached8 with human away.
- From base Teleport→second target arrived at tower `(374.5,100,2150.5)`; from tower→first target returned to base dummy. No dummy moved/deleted.
- Delete-only-second among two reported one removed and left base `CD_1` plus its area; fresh placement created `CD_3` as `minecraft:player` with `full=true` area and no nearby armor stand.
- Final acceptance original was saved through the game's Save and Exit menu before packaging and run with3.0.0 `DEBUG=false`.

## Old Versions and Legacy Source Archives

Main READMEs now cover current3.x only. Every released1.x/2.x version has separate Chinese and English historical documentation:

| Old version | Chinese | English |
|---|---|---|
| 1.0.0 | [Old_Version_1.0.0.md](docs/old/Old_Version_1.0.0.md) | [Old_Version_1.0.0.en.md](docs/old/Old_Version_1.0.0.en.md) |
| 1.1.0 | [Old_Version_1.1.0.md](docs/old/Old_Version_1.1.0.md) | [Old_Version_1.1.0.en.md](docs/old/Old_Version_1.1.0.en.md) |
| 1.2.0 | [Old_Version_1.2.0.md](docs/old/Old_Version_1.2.0.md) | [Old_Version_1.2.0.en.md](docs/old/Old_Version_1.2.0.en.md) |
| 1.3.0 | [Old_Version_1.3.0.md](docs/old/Old_Version_1.3.0.md) | [Old_Version_1.3.0.en.md](docs/old/Old_Version_1.3.0.en.md) |
| 1.4.0 | [Old_Version_1.4.0.md](docs/old/Old_Version_1.4.0.md) | [Old_Version_1.4.0.en.md](docs/old/Old_Version_1.4.0.en.md) |
| 1.5.0 | [Old_Version_1.5.0.md](docs/old/Old_Version_1.5.0.md) | [Old_Version_1.5.0.en.md](docs/old/Old_Version_1.5.0.en.md) |
| 1.6.0 | [Old_Version_1.6.0.md](docs/old/Old_Version_1.6.0.md) | [Old_Version_1.6.0.en.md](docs/old/Old_Version_1.6.0.en.md) |
| 1.7.0 | [Old_Version_1.7.0.md](docs/old/Old_Version_1.7.0.md) | [Old_Version_1.7.0.en.md](docs/old/Old_Version_1.7.0.en.md) |
| 1.8.0 | [Old_Version_1.8.0.md](docs/old/Old_Version_1.8.0.md) | [Old_Version_1.8.0.en.md](docs/old/Old_Version_1.8.0.en.md) |
| 2.0.0 | [Old_Version_2.0.0.md](docs/old/Old_Version_2.0.0.md) | [Old_Version_2.0.0.en.md](docs/old/Old_Version_2.0.0.en.md) |
| 2.0.1 | [Old_Version_2.0.1.md](docs/old/Old_Version_2.0.1.md) | [Old_Version_2.0.1.en.md](docs/old/Old_Version_2.0.1.en.md) |

Legacy source is archived separately and never mixed into current3.x BP/RP:

- [legacy/ChunkDummy-1.x-source.zip](legacy/ChunkDummy-1.x-source.zip): final1.x (1.8.0) full source, recipes/resources and bilingual historical READMEs.
- [legacy/ChunkDummy-2.x-source.zip](legacy/ChunkDummy-2.x-source.zip): final2.x (2.0.1) full source, recipes/resources and bilingual historical READMEs.
- Checksums: [legacy/SHA256SUMS.txt](legacy/SHA256SUMS.txt). Archives are for rollback/audit only; their known issues are not carried into3.x.

## Implementation

```text
ChunkDummy/
├── README.md / README.en.md
├── dist/ChunkDummy-3.0.0.mcaddon
├── dist/ChunkDummy-3.0.1.mcaddon (superseded first attempt, kept for history)
├── dist/ChunkDummy-3.0.2.mcaddon
├── dist/ChunkDummy-3.0.4.mcaddon
├── dist/ChunkDummy-3.0.5.mcaddon
├── docs/old/Old_Version_<version>.md / .en.md
├── legacy/ChunkDummy-1.x-source.zip
├── legacy/ChunkDummy-2.x-source.zip
├── legacy/SHA256SUMS.txt
├── BP/
│   ├── manifest.json
│   ├── pack_icon.png
│   ├── items/chunk_dummy.json
│   ├── items/dummy_viewer.json
│   ├── recipes/*.json
│   ├── scripts/main.js
│   └── texts/*
└── RP/
    ├── manifest.json
    ├── pack_icon.png
    ├── textures/item_texture.json
    ├── textures/items/*.png
    └── texts/*
```

- `dummies: Map<name,{name,id,area,dim,x,y,z}>`, insertion order = placement order; persisted in `chunkdummy:simdummies_v3` plus sequence property.
- `createDummy`: validate → evict oldest at six → allocate `CD_<n>`/unique area id → create81-chunk backing area → direct `spawnSimulatedPlayer` → consume item → register. Failures clean newly created objects.
- `initializeDummies`: load new registry; migrate old `anchors_v1` only if absent; restore areas and simplayers; remove orphan tagged simplayers without records.
- `reconcileDummies` every20 ticks: heal missing/incomplete areas asynchronously; recreate missing simplayer by name without deleting the record.
- `syncDummySleepExclusion` every tick: when a real player is asleep, or is looking at a bed during a night/Thunder sleep-eligible window, all registered dummies are set to `GameMode.Spectator`; when nobody is sleeping or preparing to sleep they are restored to `GameMode.Survival`. Time, weather and gamerules are untouched. In 3.0.5, one player-list fetch per tick is reused: `isSleeping` is still checked every tick; the bed raycast runs every 2 ticks while idle and every tick when a bed look is detected; thunder is cached for 20 ticks; dummy sync uses a map built in one pass, and only calls `setGameMode` when a dummy's mode differs.
- `registerViewerItemComponent`: registers the `chunkdummy:viewer_use` custom item component during startup; `onUse`/`onUseOn` open the viewer. The viewer JSON no longer uses food or an eating animation.
- `deleteDummy`: remove simplayer, ticking area and record; shared by viewer deletion and cap eviction.
- Viewer: `ActionFormData` normal/teleport lists; `ModalFormData` delete toggles. Teleport prefers adjacent standable cells then exact fallback. Available to ordinary players, no OP.
- Diagnostic scriptevents exist only when `DEBUG=true`; release is `DEBUG=false`.

## Known Limitations

- `SimulatedPlayer`, related modules and GameTest API are **Beta**; worlds show Experimental and future game updates may change behavior. Requires the tested1.26.71/Beta API baseline; revalidate on other versions.
- The simulated player is a genuine in-game player actor and may affect player count, mob caps, targeting and other real-player rules. It is not a separate network account/client and cannot advance a stopped world. Leaderboards, all mob AI and other side effects were not individually accepted.
- The 3.0.5 sleep exclusion (retaining 3.0.4's pre-switch logic) relies on vanilla ignoring spectators in the sleep ratio: while a real player is looking at a bed at night/Thunder (preparing to sleep) or asleep, all dummies become Spectators and stop triggering nearby natural spawning / preventing despawns; they return to Survival when the player looks away or all real sleepers wake. Single-player nights skip after the normal short sleep animation, but in multiplayer dummies can stay Spectator for as long as someone remains in bed while others stay awake. Bed interaction assumes the player's view is aimed at the bed block during night/Thunder; the bed raycast polls every 2 ticks while idle, so pre-switch can be up to about 1 tick late. An unusual input path that enters bed without ever looking at it could miss the pre-switch.
- Survival simplayers may be attacked/die; reconciliation recreates them while record/area exist. Delete dummies through the viewer, not `/kill`.
- This client did not keep remote chunks loaded with the simplayer alone; the invisible backing ticking area remains necessary. Area without player loads but lacks real presence; player without area may not load/tick the remote chunk.
- Host exit, OS suspension or server stop halts all scripts/simplayers/areas. Multiplayer requires a running server.
- Fixed9×9 and manager300 limit: widely disjoint fit about three; nearby overlap retains up to six.
- Missing RP causes raw/missing names/icons. Old pack versions or mismatched world references can show the red `item.chunkdummy:chunk_dummy` missing icon. Install complete 3.0.5, enable RP as Active and fully restart.
- Migration removes old dummy armor stands and substitutes simplayers; keep a world backup. Old versions include the rejected scripted witch compensation and should not be used as current.
- Item artwork remains the old pixel art and does not imply an armor-stand entity is placed.

## License

This project is licensed under the [MIT License](LICENSE). You are free to use, modify and redistribute it, including commercially, provided that the copyright notice and license notice are retained. The software is provided "as is", without warranty of any kind.

## FAQ

**Right-click does nothing or the item is a red missing icon?** Confirm BP/RP are 3.0.5, RP is Active, Beta APIs is enabled and restart fully. Old `[1,6,0]/[1,8,0]/[2,0,*]` references mismatch the new packs.

**Why does the viewer no longer show an eating animation on right-click?** Since 3.0.3 the viewer no longer uses `minecraft:food` or `use_animation: "eat"`. It is triggered by the `chunkdummy:viewer_use` custom item component via `onUse`/`onUseOn`, so the eating animation is not played. See the 3.0.3 notes above.

**Why can players skip the night normally even though dummies never sleep?** Since 3.0.4, while a real player is looking at a bed at night/Thunder (preparing to sleep) or is asleep, the script switches dummies to Spectator so vanilla's non-spectator sleep check ignores them. Vanilla performs the night skip, weather clearing and waking itself. Dummies return to Survival when the player looks away or all real sleepers wake. Dummies do not provide spawning player presence during that Spectator window. 3.0.5 only reduces detection frequency: pre-switching requires looking at a bed during night/Thunder, the idle bed raycast runs every 2 ticks and is then tracked every tick. If the game still says “N more players must sleep”, confirm you are on 3.0.5, looking at the bed during night/Thunder, and have allowed at least one tick for the pre-switch.

**Simplayer appears but a distant farm does not run?** In DEBUG test builds inspect `chunkLoaded/areaFull`. Verify actual player-proximity behavior yourself; release exposes no diagnostics. Ensure world/server is running and version supports Beta APIs; no stable replacement exists if the simplayer API is unavailable.

**Why do witches keep spawning after the player leaves the tower?** The tower simplayer is still a real `minecraft:player`, and its backing area keeps chunks ticking; the engine spawns witches normally. The script directly creates no witches. Other farms/player-proximity mechanics may benefit, but only witch-tower natural spawning and lifecycle were accepted here.

**Why did a single selection delete the wrong one or nothing?** It was the label-induced one-position offset in `formValues`;3.0.0 includes the fix reading only the final toggle values. Record UI values/coordinates/version if another issue appears.

**Can a simplayer load chunks by itself?** Not reliably on the tested Windows1.26.71 client: with no backing area `isChunkLoaded=false` and spawning stopped.3.x retains the invisible ticking area. If a future official implementation/server behaves differently, verify `chunkLoaded` and actual machine ticking.
