# ChunkDummy – Simulated-Player Chunk Dummy

[简体中文](README.md) | **English**

A **Minecraft Bedrock Edition** behavior pack + resource pack adding a craftable **Chunk Dummy** and **Chunk Dummy Viewer**. In 3.x the dummy **is the official `SimulatedPlayer` itself**: right-clicking the item directly creates a `minecraft:player` actor—no armor stand. The script maintains an invisible 9×9 ticking area so the chunk keeps ticking after human players leave; the simulated player supplies genuine player presence and vanilla natural-spawn rules apply. The viewer can teleport the sender to a chosen dummy and supports persistent multi-select deletion. Since 3.0.1, although simulated players never sleep, the script completes sleep on behalf of real Overworld players once they satisfy the world's sleep rule (advancing to day and clearing weather), so dummies no longer block sleeping.

- Current release: **3.0.1**
- Developed/tested on Minecraft for Windows Bedrock **1.26.71**
- Minimum engine: `min_engine_version = [1,26,70]`
- Dependencies: `@minecraft/server 2.13.0-beta`, `@minecraft/server-ui 2.5.0-beta`, `@minecraft/server-gametest 1.0.0-beta`
- **The world must enable the Beta APIs experiment** and will show an Experimental badge
- Release: [dist/ChunkDummy-3.0.1.mcaddon](dist/ChunkDummy-3.0.1.mcaddon), 24,988 bytes, SHA-256 `50335eec4c5f13fe151f51466ebfd382fb0129898f30e510d5747c630938ecb4`
- Release package is `DEBUG=false`; diagnostic output exists only in test copies

> Measured clarification: on this Windows client, **a `SimulatedPlayer` alone did not reliably keep a remote chunk loaded**. Direct remote spawning succeeded, but the tower sim reported `isChunkLoaded=false` and natural witch spawning stopped; restoring an invisible backing ticking area produced `chunkLoaded=true` and natural spawning resumed. 3.x removes the armor stand, not the required chunk loading.

## Quick Download and Install

**[Download ChunkDummy 3.0.1 (.mcaddon)](dist/ChunkDummy-3.0.1.mcaddon)** · [All releases](https://github.com/Lswn/ChunkDummy/releases)

1. Download the `.mcaddon` and open it with Minecraft to import it; the file contains both the behavior pack and the resource pack.
2. In your world, open Settings → Experiments and enable **Beta APIs** (the world will show an Experimental badge). Back up existing worlds first; old 1.x/2.x worlds migrate automatically the first time they load with 3.0.1.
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
| ChunkDummy_BP | behavior pack | `a36ced4d-6e7b-45b6-a870-7439b80911bb` | `[3,0,1]` | items, recipes, dummy/area lifecycle, migration, viewer, sleep compensation |
| ChunkDummy_RP | resource pack | `30336922-2bb2-40f4-949e-8456000ddbca` | `[3,0,1]` | icons, names, appearance resources |

Other UUIDs: BP data `b81ae40d-5bd1-48a3-83ab-a0f794386f94`, BP script `685dfb5b-7074-40c0-ab86-5052fd402caa`, RP resources `0a650c01-35db-46a2-83c9-5ea426943521`. BP depends on `@minecraft/server 2.13.0-beta`, `@minecraft/server-ui 2.5.0-beta`, `@minecraft/server-gametest 1.0.0-beta` and RP `[3,0,1]`.

### Windows local/LAN

Back up and fully exit Minecraft. Import [dist/ChunkDummy-3.0.1.mcaddon](dist/ChunkDummy-3.0.1.mcaddon), enable **both** BP and RP in world settings, enable **Beta APIs** under Experiments, fully restart and open the world. If RP stays only under My Packs instead of Active, names/icons are missing or raw.

Old 1.x/2.x worlds can install 3.0.1 and upgrade: first load migrates the old registry, removes old dummy armor stands and creates simulated players/backing areas at the same positions. New and old packs share UUIDs and cannot be active simultaneously; back up first.

### BDS/hosted server

Stop and back up; put `BP` under `behavior_packs/chunkdummy_bp/` and `RP` under `resource_packs/chunkdummy_rp/`. Keep unrelated packs and include in world lists:

```json
{"pack_id":"a36ced4d-6e7b-45b6-a870-7439b80911bb","version":[3,0,1]}
{"pack_id":"30336922-2bb2-40f4-949e-8456000ddbca","version":[3,0,1]}
```

The server must enable/support the matching Beta experiments and `SimulatedPlayer` GameTest API; otherwise 3.x cannot run. Only world/server installation is needed for multiplayer. Ordinary crafting/interaction permission suffices; no OP or custom commands.

## 3.x Version Notes and Verification

### 3.0.1 — Dummies no longer block player sleep

**Problem:** In 3.x the dummy is a `SimulatedPlayer`, which is a genuine `minecraft:player`. Vanilla night skipping requires the configured share of players to be asleep; simulated players never get into a bed, so the night would not advance even after the real players had gone to sleep.

**Fix (exclude dummies from sleep detection):** There is no Script API method to put a `SimulatedPlayer` to sleep (`Entity.isSleeping` is read-only and there is no `sleep`/`startSleeping`). 3.0.1 therefore compensates in script:

- Every 5 ticks it inspects `world.getAllPlayers()` and counts only **real players in the Overworld**: `instanceof SimulatedPlayer`, entities tagged `chunkdummy_simplayer`, spectators and dead players are excluded. Players in other dimensions do not take part in the Overworld sleep check.
- It reads the world's `playersSleepingPercentage` rule and applies the same ratio to real players only (the default 100 means every real Overworld player must sleep; 0 allows a single sleeper; above 100 still forbids skipping). Dummies need not sleep and are not part of the denominator.
- When the requirement is met, the script calls `world.setTimeOfDay(TimeOfDay.Day)` and `setWeather(WeatherType.Clear)` on the Overworld, matching the result of a vanilla sleep skip. It acts once per sleep session and re-arms only after all sleepers have woken.
- It **does not modify any gamerule**, places no beds or blocks, and does not change the dummies' position, count, tags or chunk loading.

**Verification:** A Node harness with mocked `@minecraft/server` modules exercised the sleep decision (single/multiple real players, spectators, dead players, other dimensions, `playersSleepingPercentage` 50/0/101, dummies excluded by class and tag, no intervention without dummies, and a single completion per sleep session). All cases passed.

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
├── dist/ChunkDummy-3.0.1.mcaddon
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
- `compensateDummySleep` every 5 ticks: counts only real Overworld players (excluding simulated players, spectators and the dead), applies `playersSleepingPercentage` to them, then advances to `TimeOfDay.Day` and clears weather so awake dummies cannot block sleep.
- `deleteDummy`: remove simplayer, ticking area and record; shared by viewer deletion and cap eviction.
- Viewer: `ActionFormData` normal/teleport lists; `ModalFormData` delete toggles. Teleport prefers adjacent standable cells then exact fallback. Available to ordinary players, no OP.
- Diagnostic scriptevents exist only when `DEBUG=true`; release is `DEBUG=false`.

## Known Limitations

- `SimulatedPlayer`, related modules and GameTest API are **Beta**; worlds show Experimental and future game updates may change behavior. Requires the tested1.26.71/Beta API baseline; revalidate on other versions.
- The simulated player is a genuine in-game player actor and may affect player count, mob caps, targeting and other real-player rules. It is not a separate network account/client and cannot advance a stopped world. Since 3.0.1 the script ignores dummies when completing sleep for real Overworld players, but dummies still appear in the player list; leaderboards, all mob AI and other side effects were not individually accepted.
- Survival simplayers may be attacked/die; reconciliation recreates them while record/area exist. Delete dummies through the viewer, not `/kill`.
- This client did not keep remote chunks loaded with the simplayer alone; the invisible backing ticking area remains necessary. Area without player loads but lacks real presence; player without area may not load/tick the remote chunk.
- Host exit, OS suspension or server stop halts all scripts/simplayers/areas. Multiplayer requires a running server.
- Fixed9×9 and manager300 limit: widely disjoint fit about three; nearby overlap retains up to six.
- Missing RP causes raw/missing names/icons. Old pack versions or mismatched world references can show the red `item.chunkdummy:chunk_dummy` missing icon. Install complete 3.0.1, enable RP as Active and fully restart.
- Migration removes old dummy armor stands and substitutes simplayers; keep a world backup. Old versions include the rejected scripted witch compensation and should not be used as current.
- Item artwork remains the old pixel art and does not imply an armor-stand entity is placed.

## License

This project is licensed under the [MIT License](LICENSE). You are free to use, modify and redistribute it, including commercially, provided that the copyright notice and license notice are retained. The software is provided "as is", without warranty of any kind.

## FAQ

**Right-click does nothing or the item is a red missing icon?** Confirm BP/RP are 3.0.1, RP is Active, Beta APIs is enabled and restart fully. Old `[1,6,0]/[1,8,0]/[2,0,*]` references mismatch the new packs.

**Why can players sleep normally even though a dummy never sleeps?** Since 3.0.1 the script counts only real Overworld players toward sleep; when they satisfy the world's sleep rule, it advances to day and clears weather itself, so dummies do not need to get into beds. See the 3.0.1 notes above.

**Simplayer appears but a distant farm does not run?** In DEBUG test builds inspect `chunkLoaded/areaFull`. Verify actual player-proximity behavior yourself; release exposes no diagnostics. Ensure world/server is running and version supports Beta APIs; no stable replacement exists if the simplayer API is unavailable.

**Why do witches keep spawning after the player leaves the tower?** The tower simplayer is still a real `minecraft:player`, and its backing area keeps chunks ticking; the engine spawns witches normally. The script directly creates no witches. Other farms/player-proximity mechanics may benefit, but only witch-tower natural spawning and lifecycle were accepted here.

**Why did a single selection delete the wrong one or nothing?** It was the label-induced one-position offset in `formValues`;3.0.0 includes the fix reading only the final toggle values. Record UI values/coordinates/version if another issue appears.

**Can a simplayer load chunks by itself?** Not reliably on the tested Windows1.26.71 client: with no backing area `isChunkLoaded=false` and spawning stopped.3.x retains the invisible ticking area. If a future official implementation/server behaves differently, verify `chunkLoaded` and actual machine ticking.
