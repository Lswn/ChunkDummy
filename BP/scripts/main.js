import {
  Direction,
  EntityComponentTypes,
  GameMode,
  system,
  WeatherType,
  world
} from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { SimulatedPlayer, spawnSimulatedPlayer } from "@minecraft/server-gametest";

// Temporary test copies flip this to true and install in a disposable world.
// The distributed build must keep it false.
const DEBUG = false;

const ITEM_ID = "chunkdummy:chunk_dummy";
const VIEWER_ID = "chunkdummy:dummy_viewer";
const VIEWER_USE_COMPONENT = "chunkdummy:viewer_use";
const ARMOR_STAND_ID = "minecraft:armor_stand";
const ANCHOR_TAG = "chunkdummy_anchor";
const DATA_KEY = "chunkdummy:simdummies_v3";
const NEXT_SEQUENCE_KEY = "chunkdummy:next_sim_id_v1";
const LEGACY_ANCHOR_KEY = "chunkdummy:anchors_v1";
const LEGACY_SPOTS_KEY = "chunkdummy:witch_spots_v1";
const WITCH_ID = "minecraft:witch";
const SIM_TAG = "chunkdummy_simplayer";
const SIM_NAME_TAG = "§b区块假人§r·模拟玩家";
const BED_TYPE_IDS = new Set([
  "minecraft:bed",
  "minecraft:white_bed",
  "minecraft:orange_bed",
  "minecraft:magenta_bed",
  "minecraft:light_blue_bed",
  "minecraft:yellow_bed",
  "minecraft:lime_bed",
  "minecraft:pink_bed",
  "minecraft:gray_bed",
  "minecraft:light_gray_bed",
  "minecraft:cyan_bed",
  "minecraft:purple_bed",
  "minecraft:blue_bed",
  "minecraft:brown_bed",
  "minecraft:green_bed",
  "minecraft:red_bed",
  "minecraft:black_bed"
]);
const PREFIX = "§6[区块假人]§r ";
const MAX_ACTIVE_DUMMIES = 6;
const RADIUS_CHUNKS = 4;
const LEGACY_RADIUS_CHUNKS = 4;
const BED_LOOK_POLL_INTERVAL = 2;
const WEATHER_CACHE_TICKS = 20;

/** @type {Map<string, {name:string, id:string, area:string, dim:string, x:number, y:number, z:number}>} */
const dummies = new Map();
let dummiesLoaded = false;
let hasNewStore = false;
let nextSequence = 1;
let restored = false;
const pendingPlacements = new Set();
const viewerBusy = new Set();
const areaHealing = new Set();
let preSleepBedWatch = false;
let lastBedLookPollTick = -1000;
let cachedThunder = false;
let weatherCheckedTick = -1000;

let lifecycle = Promise.resolve();
let debugWitchSpawns = 0;
let debugWitchLast = "none";
let debugSimSpawns = 0;
let debugSimDirectSpawns = 0;
let debugSimFallbackSpawns = 0;
let debugSimFailures = 0;
let debugSimRemovals = 0;
let debugSleepSpectatorSwitches = 0;

function enqueue(task) {
  const run = lifecycle.then(task, task);
  lifecycle = run.catch((error) => {
    console.warn(`[ChunkDummy] Lifecycle task failed: ${error}`);
  });
  return run;
}

function msg(player, text) {
  try {
    player.sendMessage(`${PREFIX}${text}`);
  } catch {
    // The player may have disconnected.
  }
}

function normalizeDimension(dimensionId) {
  return String(dimensionId ?? "").replace(/^minecraft:/, "");
}

function dimensionName(dimensionId) {
  if (dimensionId === "overworld") return "主世界";
  if (dimensionId === "nether") return "下界";
  if (dimensionId === "the_end") return "末地";
  return dimensionId;
}

function validPlayer(player) {
  try {
    return Boolean(player) && player.isValid !== false && player.typeId === "minecraft:player";
  } catch {
    return false;
  }
}

function areaOptions(dimension, x, z) {
  const cx = Math.floor(x / 16);
  const cz = Math.floor(z / 16);
  const hr = dimension.heightRange;
  return {
    dimension,
    from: {
      x: (cx - RADIUS_CHUNKS) * 16,
      y: hr.min,
      z: (cz - RADIUS_CHUNKS) * 16
    },
    to: {
      x: (cx + RADIUS_CHUNKS) * 16 + 15,
      y: hr.max,
      z: (cz + RADIUS_CHUNKS) * 16 + 15
    }
  };
}

function uniqueAreaId(name) {
  const safe = String(name).replace(/[^a-zA-Z0-9_]/g, "_").slice(-60);
  const used = new Set(Array.from(dummies.values(), (record) => record.area));
  let candidate = `chunkdummy_${safe}`;
  let suffix = 2;
  while (used.has(candidate) || world.tickingAreaManager.hasTickingArea(candidate)) {
    candidate = `chunkdummy_${safe}_${suffix++}`;
  }
  return candidate;
}

async function ensureArea(record) {
  const manager = world.tickingAreaManager;
  if (manager.hasTickingArea(record.area)) {
    const existing = manager.getTickingArea(record.area);
    if (existing) return existing;
  }
  const dimension = world.getDimension(record.dim);
  const options = areaOptions(dimension, record.x, record.z);
  if (!manager.hasCapacity(options)) {
    throw new Error(`区块常加载名额不足（已用 ${manager.chunkCount}/${manager.maxChunkCount}，需要 81）`);
  }
  await manager.createTickingArea(record.area, options);
  const area = manager.getTickingArea(record.area);
  if (!area) throw new Error("创建常加载区块后未能查询到区域");
  return area;
}

function areaLoaded(record) {
  try {
    const manager = world.tickingAreaManager;
    if (!manager.hasTickingArea(record.area)) return false;
    return manager.getTickingArea(record.area)?.isFullyLoaded === true;
  } catch {
    return false;
  }
}

async function healDummyArea(record) {
  try {
    if (dummies.get(record.name) !== record) return;
    const manager = world.tickingAreaManager;
    if (manager.hasTickingArea(record.area)) {
      const existing = manager.getTickingArea(record.area);
      if (existing?.isFullyLoaded) return;
      try {
        manager.removeTickingArea(record.area);
      } catch (error) {
        console.warn(`[ChunkDummy] Could not remove incomplete area ${record.area}: ${error}`);
      }
    }
    const area = await ensureArea(record);
    console.warn(`[ChunkDummy] Rebuilt ticking area ${record.area}; full=${area.isFullyLoaded}.`);
  } catch (error) {
    console.warn(`[ChunkDummy] Ticking area repair for ${record.area} deferred: ${error}`);
  } finally {
    areaHealing.delete(record.area);
  }
}

function requestAreaHeal(record) {
  if (dummies.get(record.name) !== record) return;
  if (areaHealing.has(record.area)) return;
  areaHealing.add(record.area);
  enqueue(() => healDummyArea(record));
}

function loadDummies() {
  if (dummiesLoaded) return;
  dummiesLoaded = true;
  try {
    const raw = world.getDynamicProperty(DATA_KEY);
    if (typeof raw === "string") {
      hasNewStore = true;
      const saved = raw.length > 0 ? JSON.parse(raw) : [];
      if (Array.isArray(saved)) {
        for (const item of saved) {
          if (!Array.isArray(item) || item.length < 6) continue;
          const [name, area, dim, x, y, z] = item;
          if (typeof name !== "string" || !name || typeof area !== "string" || !area) continue;
          if (typeof dim !== "string" || !dim) continue;
          if (![x, y, z].every((value) => typeof value === "number" && Number.isFinite(value))) continue;
          dummies.set(name, { name, id: "", area, dim: normalizeDimension(dim), x, y, z });
        }
      }
    }
    const sequence = world.getDynamicProperty(NEXT_SEQUENCE_KEY);
    if (typeof sequence === "number" && Number.isFinite(sequence) && sequence >= 1) {
      nextSequence = Math.floor(sequence);
    }
  } catch (error) {
    console.warn(`[ChunkDummy] Could not load simulated-player dummies: ${error}`);
  }
}

function persistDummies() {
  try {
    const saved = [];
    for (const record of dummies.values()) {
      saved.push([record.name, record.area, record.dim, record.x, record.y, record.z]);
    }
    world.setDynamicProperty(DATA_KEY, JSON.stringify(saved));
    world.setDynamicProperty(NEXT_SEQUENCE_KEY, nextSequence);
    hasNewStore = true;
  } catch (error) {
    console.warn(`[ChunkDummy] Could not persist simulated-player dummies: ${error}`);
  }
}

function isOwnedSimulatedPlayer(player) {
  try {
    if (player instanceof SimulatedPlayer) return true;
  } catch {
    // Fall through to the ownership tag.
  }
  try {
    return player.hasTag(SIM_TAG) === true;
  } catch {
    return false;
  }
}

function isSleepWindowOpen() {
  try {
    const time = world.getTimeOfDay();
    if (time >= 12541 && time <= 23459) return true;
  } catch {
    // Fall through to the cached thunder check.
  }
  const now = system.currentTick;
  if (now - weatherCheckedTick >= WEATHER_CACHE_TICKS) {
    weatherCheckedTick = now;
    try {
      cachedThunder = world.getDimension("overworld").getWeather() === WeatherType.Thunder;
    } catch {
      cachedThunder = false;
    }
  }
  return cachedThunder;
}

function isRealPlayerLookingAtBed(player) {
  try {
    const hit = player.getBlockFromViewDirection({
      maxDistance: 5,
      includeLiquidBlocks: false,
      includePassableBlocks: false
    });
    const typeId = hit?.block?.typeId;
    return typeof typeId === "string" && BED_TYPE_IDS.has(typeId);
  } catch {
    return false;
  }
}

function shouldExcludeDummiesFromSleep(players) {
  const sleepWindow = isSleepWindowOpen();
  const now = system.currentTick;
  // Poll the short bed raycast at half rate while idle, but track it every
  // tick once a real player is looking at a bed so restoring Survival is
  // immediate when they look away.
  const pollBedLook = sleepWindow
    && (preSleepBedWatch || now - lastBedLookPollTick >= BED_LOOK_POLL_INTERVAL);
  let anySleeping = false;
  let anyLookingAtBed = false;
  try {
    for (const player of players) {
      try {
        if (!player || player.isValid === false || player.typeId !== "minecraft:player") continue;
        if (isOwnedSimulatedPlayer(player)) continue;
        if (player.isSleeping === true) {
          anySleeping = true;
          break;
        }
        // Bedrock fixes its sleep participant count when a player gets into
        // bed; switching dummies after isSleeping becomes true does not make
        // the engine recalculate. Pre-exclude them once a real player is
        // looking at a bed during a sleep-eligible time, so the native check
        // sees only real players at the moment they actually lie down.
        if (pollBedLook && isRealPlayerLookingAtBed(player)) {
          anyLookingAtBed = true;
        }
      } catch {
        // Skip a handle that became invalid mid-iteration.
      }
    }
  } catch (error) {
    console.warn(`[ChunkDummy] Could not inspect sleeping players: ${error}`);
  }
  if (!sleepWindow) {
    preSleepBedWatch = false;
  } else if (pollBedLook) {
    lastBedLookPollTick = now;
    preSleepBedWatch = anyLookingAtBed;
  }
  if (anySleeping) return true;
  return sleepWindow && (pollBedLook ? anyLookingAtBed : preSleepBedWatch);
}

function syncDummySleepExclusion() {
  loadDummies();
  if (dummies.size === 0) return;
  let players;
  try {
    players = world.getAllPlayers();
  } catch (error) {
    console.warn(`[ChunkDummy] Could not enumerate players for sleep handling: ${error}`);
    return;
  }
  // Vanilla's sleep check counts every non-spectator player. While any real
  // player is in bed (or is about to get into one), put the dummies into
  // Spectator so the engine ignores them and performs its own unmodified
  // night-skip calculation. Once nobody is sleeping or preparing to sleep,
  // return them to Survival for normal player-presence behavior.
  const targetMode = shouldExcludeDummiesFromSleep(players) ? GameMode.Spectator : GameMode.Survival;
  const simulatedByName = new Map();
  for (const player of players) {
    try {
      if (!player || player.isValid === false || !(player instanceof SimulatedPlayer)) continue;
      if (!dummies.has(player.name)) continue;
      simulatedByName.set(player.name, player);
    } catch {
      // Skip a handle that became invalid mid-iteration.
    }
  }
  for (const record of dummies.values()) {
    const simulated = simulatedByName.get(record.name);
    if (!simulated) continue;
    try {
      if (simulated.getGameMode() === targetMode) continue;
      simulated.setGameMode(targetMode);
      if (targetMode === GameMode.Spectator) debugSleepSpectatorSwitches++;
    } catch (error) {
      console.warn(`[ChunkDummy] Could not switch dummy ${record.name} to ${targetMode} for sleep handling: ${error}`);
    }
  }
}

function getOwnedSimulatedPlayers() {
  const result = [];
  try {
    for (const player of world.getAllPlayers()) {
      try {
        if (player.isValid !== false && player instanceof SimulatedPlayer && player.hasTag(SIM_TAG)) {
          result.push(player);
        }
      } catch {
        // Skip a player invalidated mid-iteration.
      }
    }
  } catch (error) {
    console.warn(`[ChunkDummy] Could not enumerate simulated players: ${error}`);
  }
  return result;
}

function findSimulatedPlayer(nameOrRecord) {
  const name = typeof nameOrRecord === "string" ? nameOrRecord : nameOrRecord?.name;
  if (!name) return undefined;
  try {
    for (const player of world.getAllPlayers()) {
      try {
        if (player.isValid !== false && player instanceof SimulatedPlayer && player.name === name) {
          return player;
        }
      } catch {
        // Skip this handle and continue.
      }
    }
  } catch (error) {
    console.warn(`[ChunkDummy] Could not look up simulated player ${name}: ${error}`);
  }
  return undefined;
}

function decorateSimulatedPlayer(simulated) {
  try {
    if (!simulated.hasTag(SIM_TAG)) simulated.addTag(SIM_TAG);
  } catch {
    // The stable record name still identifies our simulated player.
  }
  try {
    if (simulated.nameTag !== SIM_NAME_TAG) simulated.nameTag = SIM_NAME_TAG;
  } catch {
    // The visible name is optional.
  }
}

function fallbackSpawnAnchor() {
  try {
    for (const player of world.getAllPlayers()) {
      try {
        if (player instanceof SimulatedPlayer || player.isValid === false) continue;
        if (normalizeDimension(player.dimension.id) === "overworld") {
          const at = player.location;
          return {
            dimension: player.dimension,
            location: { x: at.x, y: at.y, z: at.z }
          };
        }
      } catch {
        // Try the next real player.
      }
    }
    const overworld = world.getDimension("overworld");
    let location = { x: 0, y: 100, z: 0 };
    try {
      const spawn = world.getDefaultSpawnLocation();
      location = { x: spawn.x, y: spawn.y, z: spawn.z };
    } catch {
      // Keep the defensive fallback coordinates.
    }
    return { dimension: overworld, location };
  } catch (error) {
    throw new Error(`找不到可生成模拟玩家的已加载位置：${error}`);
  }
}

function realPlayerNear(dimensionId, location) {
  if (dimensionId !== "overworld") return false;
  try {
    for (const player of world.getAllPlayers()) {
      try {
        if (player instanceof SimulatedPlayer || player.isValid === false) continue;
        if (normalizeDimension(player.dimension.id) !== dimensionId) continue;
        const at = player.location;
        const dx = at.x - location.x;
        const dy = at.y - location.y;
        const dz = at.z - location.z;
        if (dx * dx + dy * dy + dz * dz <= 128 * 128) return true;
      } catch {
        // Try the next real player.
      }
    }
  } catch {
    return false;
  }
  return false;
}

function spawnDummySimulatedPlayer(name, dimensionId, location, preferDirect) {
  const targetDimension = world.getDimension(dimensionId);
  let simulated;
  let directError;
  if (preferDirect && dimensionId === "overworld") {
    try {
      simulated = spawnSimulatedPlayer(
        { x: location.x, y: location.y, z: location.z, dimension: targetDimension },
        name,
        GameMode.Survival
      );
      debugSimDirectSpawns++;
    } catch (error) {
      directError = error;
      console.warn(`[ChunkDummy] Direct remote spawn for ${name} failed; using Overworld anchor then teleport: ${error}`);
    }
  }

  if (!simulated) {
    // Remote starts use a loaded Overworld player position and immediately
    // teleport. The simulated player is itself a real Player and loads the
    // chunks around its destination; no armor stand or ticking area is kept.
    const anchor = fallbackSpawnAnchor();
    simulated = spawnSimulatedPlayer(
      {
        x: anchor.location.x,
        y: anchor.location.y,
        z: anchor.location.z,
        dimension: anchor.dimension
      },
      name,
      GameMode.Survival
    );
    if (!simulated || simulated.isValid === false || !(simulated instanceof SimulatedPlayer)) {
      throw new Error(`spawnSimulatedPlayer 返回无效实体${directError ? `；直接生成错误：${directError}` : ""}`);
    }
    debugSimFallbackSpawns++;
    decorateSimulatedPlayer(simulated);
    simulated.teleport(
      { x: location.x, y: location.y, z: location.z },
      { dimension: targetDimension }
    );
  }

  if (!simulated || simulated.isValid === false || !(simulated instanceof SimulatedPlayer)) {
    throw new Error("spawnSimulatedPlayer 未返回有效的 SimulatedPlayer");
  }
  decorateSimulatedPlayer(simulated);
  return simulated;
}

function ensureSimulatedPlayer(record, preferDirect = false) {
  if (!record) return undefined;
  const existing = findSimulatedPlayer(record.name);
  if (existing) {
    decorateSimulatedPlayer(existing);
    try {
      record.id = existing.id;
    } catch {
      // The stable record name remains authoritative.
    }
    return existing;
  }
  try {
    // Canopy's rejoin path creates the simulated player directly at the saved
    // Overworld location. A sim spawned near the real player and then
    // teleported far away did NOT keep the remote chunk loaded in our test.
    // Non-Overworld uses the documented workaround: spawn in Overworld, then
    // teleport to the target dimension.
    const directOverworld = preferDirect || record.dim === "overworld";
    const simulated = spawnDummySimulatedPlayer(
      record.name,
      record.dim,
      { x: record.x, y: record.y, z: record.z },
      directOverworld
    );
    record.id = simulated.id;
    debugSimSpawns++;
    console.warn(`[ChunkDummy] Simulated player ${record.name} is now the dummy itself at ${record.dim} (${record.x}, ${record.y}, ${record.z}).`);
    return simulated;
  } catch (error) {
    debugSimFailures++;
    console.warn(`[ChunkDummy] Could not create simulated player ${record.name} (Beta APIs must be enabled): ${error}`);
    return undefined;
  }
}

function allocateDummyName() {
  for (let attempt = 0; attempt < 100000; attempt++) {
    const candidate = `CD_${nextSequence++}`;
    if (!dummies.has(candidate) && !findSimulatedPlayer(candidate)) return candidate;
  }
  throw new Error("无法分配唯一的模拟玩家名称");
}

function removeSimulatedPlayerEntity(record) {
  const simulated = findSimulatedPlayer(record);
  if (!simulated) return false;
  let label = record.name;
  try {
    label = simulated.name;
  } catch {
    // Use the stable registry name if the handle became invalid.
  }
  try {
    simulated.remove();
    debugSimRemovals++;
    console.warn(`[ChunkDummy] Removed simulated-player dummy ${label}.`);
    return true;
  } catch (error) {
    console.warn(`[ChunkDummy] Could not remove simulated-player dummy ${label}: ${error}`);
    return false;
  }
}

function persistSimulatedReality() {
  try {
    for (const record of dummies.values()) {
      const simulated = findSimulatedPlayer(record);
      if (!simulated) continue;
      const at = simulated.location;
      record.x = at.x;
      record.y = at.y;
      record.z = at.z;
      record.id = simulated.id;
    }
  } catch {
    // Registry coordinates are only used as a fallback while a player is gone.
  }
}

function deleteDummy(record) {
  const existing = dummies.get(record.name);
  if (!existing) return false;
  removeSimulatedPlayerEntity(existing);
  try {
    if (world.tickingAreaManager.hasTickingArea(existing.area)) {
      world.tickingAreaManager.removeTickingArea(existing.area);
    }
  } catch (error) {
    console.warn(`[ChunkDummy] Could not remove ticking area ${existing.area}: ${error}`);
  }
  areaHealing.delete(existing.area);
  dummies.delete(existing.name);
  persistDummies();
  return true;
}

function removeOldestDummy() {
  const oldest = dummies.values().next().value;
  if (!oldest) return undefined;
  deleteDummy(oldest);
  return oldest;
}

function reconcileDummies() {
  if (!restored) return;
  for (const record of Array.from(dummies.values())) {
    if (dummies.get(record.name) !== record) continue;
    if (!areaLoaded(record)) requestAreaHeal(record);
    if (!findSimulatedPlayer(record)) ensureSimulatedPlayer(record, false);
  }
}

function cleanupOrphanSimulatedPlayers() {
  for (const simulated of getOwnedSimulatedPlayers()) {
    let name = "<unknown>";
    try {
      name = simulated.name;
      if (dummies.has(name)) continue;
      simulated.remove();
      debugSimRemovals++;
      console.warn(`[ChunkDummy] Removed orphaned simulated-player dummy ${name}.`);
    } catch (error) {
      console.warn(`[ChunkDummy] Could not remove orphaned simulated-player dummy ${name}: ${error}`);
    }
  }
}

function consumeHeldDummy(player) {
  try {
    const inventory = player.getComponent(EntityComponentTypes.Inventory);
    const container = inventory?.container;
    if (!container) return false;
    const slot = player.selectedSlotIndex;
    const held = container.getItem(slot);
    if (!held || held.typeId !== ITEM_ID) return false;
    if (held.amount <= 1) {
      container.setItem(slot, undefined);
    } else {
      held.amount -= 1;
      container.setItem(slot, held);
    }
    return true;
  } catch (error) {
    console.warn(`[ChunkDummy] Could not consume item: ${error}`);
    return false;
  }
}

async function createDummy(player, dimensionId, location, consumeItem) {
  loadDummies();
  if (!validPlayer(player)) return { ok: false, message: "玩家已离线。" };
  if (dimensionId !== normalizeDimension(player.dimension.id)) {
    return { ok: false, message: "只能在玩家当前所在世界放置。" };
  }
  if (consumeItem) {
    const inventory = player.getComponent(EntityComponentTypes.Inventory)?.container;
    if (!inventory) return { ok: false, message: "找不到物品栏。" };
    const held = inventory.getItem(player.selectedSlotIndex);
    if (!held || held.typeId !== ITEM_ID) return { ok: false, message: "手中已没有区块假人物品。" };
  }

  let simulated;
  let record;
  let evictedCount = 0;
  try {
    if (dummies.size >= MAX_ACTIVE_DUMMIES && removeOldestDummy()) evictedCount++;
    const name = allocateDummyName();
    const area = uniqueAreaId(name);
    record = {
      name,
      id: "",
      area,
      dim: dimensionId,
      x: location.x,
      y: location.y,
      z: location.z
    };
    // SimulatedPlayer alone did not keep a remote client chunk loaded in our
    // real test. The only persistent visible dummy is still the simulated
    // player; this invisible area is its required ticking backing.
    await ensureArea(record);
    simulated = spawnDummySimulatedPlayer(
      name,
      dimensionId,
      location,
      realPlayerNear(dimensionId, location)
    );
    if (consumeItem && !consumeHeldDummy(player)) {
      try {
        simulated.remove();
      } catch {
        // Best-effort rollback.
      }
      try {
        if (world.tickingAreaManager.hasTickingArea(area)) world.tickingAreaManager.removeTickingArea(area);
      } catch {
        // Best-effort rollback.
      }
      return { ok: false, message: "物品已不在手中，假人没有放置。" };
    }
    record.id = simulated.id;
    record.x = simulated.location.x ?? location.x;
    record.y = simulated.location.y ?? location.y;
    record.z = simulated.location.z ?? location.z;
    dummies.set(name, record);
    while (dummies.size > MAX_ACTIVE_DUMMIES) {
      if (!removeOldestDummy()) break;
      evictedCount++;
    }
    persistDummies();
    const evictionNote = evictedCount > 0
      ? `已达 ${MAX_ACTIVE_DUMMIES} 个上限，自动消除了最早放置的 ${evictedCount} 个假人。`
      : "";
    return {
      ok: true,
      simulated,
      record,
      message: `已放置区块假人（官方模拟玩家 ${name}），不再需要盔甲架；后台为它保持81区块常加载。维度：${dimensionName(dimensionId)}。${evictionNote}`
    };
  } catch (error) {
    if (simulated && (!record || dummies.get(record.name) !== record)) {
      try {
        simulated.remove();
      } catch {
        // Best-effort cleanup.
      }
    }
    if (record && !dummies.has(record.name)) {
      try {
        if (world.tickingAreaManager.hasTickingArea(record.area)) {
          world.tickingAreaManager.removeTickingArea(record.area);
        }
      } catch {
        // Best-effort cleanup.
      }
    }
    console.warn(`[ChunkDummy] Placement failed: ${error}`);
    return { ok: false, message: `放置失败：${error}` };
  }
}

function legacyAreaOptions(dimension, x, z) {
  const cx = Math.floor(x / 16);
  const cz = Math.floor(z / 16);
  const hr = dimension.heightRange;
  return {
    dimension,
    from: {
      x: (cx - LEGACY_RADIUS_CHUNKS) * 16,
      y: hr.min,
      z: (cz - LEGACY_RADIUS_CHUNKS) * 16
    },
    to: {
      x: (cx + LEGACY_RADIUS_CHUNKS) * 16 + 15,
      y: hr.max,
      z: (cz + LEGACY_RADIUS_CHUNKS) * 16 + 15
    }
  };
}

async function migrateLegacyAnchors() {
  const raw = world.getDynamicProperty(LEGACY_ANCHOR_KEY);
  if (typeof raw !== "string" || raw.length === 0) return;
  let legacy;
  try {
    legacy = JSON.parse(raw);
  } catch (error) {
    console.warn(`[ChunkDummy] Could not parse legacy anchor registry: ${error}`);
    return;
  }
  if (!Array.isArray(legacy)) return;
  let manager;
  try {
    manager = world.tickingAreaManager;
  } catch {
    manager = undefined;
  }

  for (const item of legacy) {
    if (!Array.isArray(item) || item.length < 6) continue;
    const [oldId, areaId, dimRaw, x, y, z] = item;
    const dim = normalizeDimension(dimRaw);
    if (!areaId || typeof dim !== "string" || ![x, y, z].every((v) => typeof v === "number" && Number.isFinite(v))) continue;
    let createdArea = false;
    try {
      const dimension = world.getDimension(dim);
      // The old armor stand may be in a remote unloaded chunk. Temporarily load
      // its former area solely to remove that obsolete visual entity; the new
      // simulated player is the only persistent dummy and loads chunks itself.
      if (manager && !manager.hasTickingArea(areaId)) {
        const options = legacyAreaOptions(dimension, x, z);
        if (manager.hasCapacity(options)) {
          await manager.createTickingArea(areaId, options);
          createdArea = true;
        }
      }
      let stand;
      try {
        stand = world.getEntity(oldId);
      } catch {
        stand = undefined;
      }
      if (!stand || stand.typeId !== ARMOR_STAND_ID) {
        try {
          const nearby = dimension.getEntities({
            type: ARMOR_STAND_ID,
            tags: [ANCHOR_TAG],
            location: { x, y, z },
            maxDistance: 3
          });
          stand = nearby[0];
        } catch {
          stand = undefined;
        }
      }
      if (stand) {
        try {
          stand.remove();
        } catch (error) {
          console.warn(`[ChunkDummy] Could not remove legacy armor stand ${oldId}: ${error}`);
        }
      }

      const name = allocateDummyName();
      const record = { name, id: "", area: uniqueAreaId(name), dim, x, y, z };
      await ensureArea(record);
      const simulated = ensureSimulatedPlayer(record, false);
      if (!simulated) throw new Error("legacy dummy could not create its simulated player");
      dummies.set(name, record);
      console.warn(`[ChunkDummy] Migrated legacy dummy at ${dim} (${x}, ${y}, ${z}) to simulated player ${name}; obsolete armor stand and ticking area removed.`);
    } catch (error) {
      console.warn(`[ChunkDummy] Could not migrate legacy dummy ${oldId}: ${error}`);
    } finally {
      if (createdArea) {
        try {
          manager.removeTickingArea(areaId);
        } catch (error) {
          console.warn(`[ChunkDummy] Could not remove temporary migration area ${areaId}: ${error}`);
        }
      }
    }
  }

  while (dummies.size > MAX_ACTIVE_DUMMIES) removeOldestDummy();
  persistDummies();
  try {
    world.setDynamicProperty(LEGACY_ANCHOR_KEY, undefined);
    world.setDynamicProperty(LEGACY_SPOTS_KEY, undefined);
  } catch (error) {
    console.warn(`[ChunkDummy] Could not clear legacy registry keys: ${error}`);
  }
}

async function initializeDummies() {
  loadDummies();
  if (!hasNewStore) await migrateLegacyAnchors();
  for (const record of Array.from(dummies.values())) {
    try {
      await ensureArea(record);
    } catch (error) {
      console.warn(`[ChunkDummy] Could not restore ticking area ${record.area} yet: ${error}`);
    }
  }
  restored = true;
  for (const record of Array.from(dummies.values())) {
    ensureSimulatedPlayer(record, false);
  }
  cleanupOrphanSimulatedPlayers();
  persistDummies();
  console.warn(`[ChunkDummy] Active simulated-player dummies: ${dummies.size}; invisible ticking areas back their loaded chunks. No armor stand is used.`);
}

function formatCoordinate(value) {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function viewerDummyLocation(record) {
  let x = record.x;
  let y = record.y;
  let z = record.z;
  try {
    const simulated = findSimulatedPlayer(record);
    if (simulated) {
      const location = simulated.location;
      x = location.x;
      y = location.y;
      z = location.z;
    }
  } catch {
    // Fall back to the placement position kept in the registry.
  }
  return { x, y, z };
}

function viewerDummyLabel(record, index) {
  const location = viewerDummyLocation(record);
  return `假人${index + 1}（${formatCoordinate(location.x)}, ${formatCoordinate(location.y)}, ${formatCoordinate(location.z)}）`;
}

function viewerBlock(dimension, x, y, z) {
  try {
    return dimension.getBlock({ x, y, z });
  } catch {
    return undefined;
  }
}

function isOpenViewerCell(block) {
  try {
    return Boolean(block) && block.isAir === true;
  } catch {
    return false;
  }
}

function isSolidViewerGround(block) {
  try {
    return Boolean(block) && block.isAir !== true && block.isLiquid !== true;
  } catch {
    return false;
  }
}

function dummyArrivalCandidates(dimension, location, chunkLoaded) {
  const out = [];
  const seen = new Set();
  const baseX = Math.floor(location.x);
  const baseY = Math.floor(location.y);
  const baseZ = Math.floor(location.z);
  const offsets = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1]
  ];

  function add(x, y, z) {
    const key = `${x}|${y}|${z}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ x: x + 0.5, y, z: z + 0.5 });
  }

  // Prefer an adjacent standing cell on the dummy's floor, then look a few
  // blocks down beside it if the dummy is against a wall or on a ledge.
  for (let drop = 0; drop <= (chunkLoaded ? 6 : 3); drop++) {
    for (const [dx, dz] of offsets) {
      const x = baseX + dx;
      const y = baseY - drop;
      const z = baseZ + dz;
      if (!chunkLoaded) {
        add(x, y, z);
        continue;
      }
      if (!isOpenViewerCell(viewerBlock(dimension, x, y, z))) continue;
      if (!isOpenViewerCell(viewerBlock(dimension, x, y + 1, z))) continue;
      if (!isSolidViewerGround(viewerBlock(dimension, x, y - 1, z))) continue;
      add(x, y, z);
      if (out.length >= 12) return out;
    }
  }
  return out;
}

function teleportToDummy(player, record, index) {
  if (!validPlayer(player)) return { ok: false, message: "玩家已离线。" };
  let dimension;
  try {
    dimension = world.getDimension(record.dim);
  } catch (error) {
    return { ok: false, message: `目标维度不可用：${error}` };
  }
  const location = viewerDummyLocation(record);
  const centerBlock = viewerBlock(
    dimension,
    Math.floor(location.x),
    Math.floor(location.y),
    Math.floor(location.z)
  );
  const candidates = dummyArrivalCandidates(dimension, location, centerBlock !== undefined);
  // Very enclosed dummy cells may have no adjacent standing room. The dummy's
  // own cell is the final fallback; the engine resolves the entity overlap.
  candidates.push({ x: location.x, y: location.y, z: location.z });

  let lastError;
  for (const destination of candidates) {
    try {
      player.teleport(destination, {
        dimension,
        checkForBlocks: true,
        keepVelocity: false
      });
      try {
        dimension.playSound("mob.endermen.portal", destination, { volume: 0.7, pitch: 1.2 });
      } catch {
        // Sound is cosmetic.
      }
      msg(
        player,
        `§a已传送到假人${index + 1}§r（${dimensionName(record.dim)}，`
        + `${formatCoordinate(destination.x)}, ${formatCoordinate(destination.y)}, ${formatCoordinate(destination.z)}）。`
      );
      return { ok: true };
    } catch (error) {
      lastError = error;
    }
  }
  console.warn(`[ChunkDummy] Teleport to dummy ${record.name} failed after ${candidates.length} candidates: ${lastError}`);
  return { ok: false, message: "目标假人附近没有找到可用落脚点，未传送。" };
}

async function openDummyViewer(player) {
  if (!validPlayer(player) || viewerBusy.has(player.id)) return;
  viewerBusy.add(player.id);
  try {
    let mode = "view";
    let notice = "";

    for (let attempt = 0; attempt < 128; attempt++) {
      if (!validPlayer(player)) return;
      loadDummies();
      reconcileDummies();
      const records = Array.from(dummies.values());
      if ((mode === "delete" || mode === "teleport") && records.length === 0) {
        mode = "view";
        notice = "";
      }

      if (mode === "view") {
        let body;
        if (records.length === 0) {
          body = "当前共有 0 个假人。\n\n当前没有已登记的区块假人。";
        } else {
          const lines = records.map((record, index) =>
            `§e${index + 1}.${viewerDummyLabel(record, index)}§r`
          );
          body = `当前共有 ${records.length} 个假人（编号小的先放置）：\n\n${lines.join("\n")}`;
        }
        if (notice) body = `${notice}\n\n${body}`;

        const form = new ActionFormData()
          .title("区块假人查看器")
          .body(body);
        const actions = [];
        if (records.length > 0) {
          form.button("§a传送§r");
          actions.push({ type: "enter-teleport" });
          form.button("§c删除假人§r");
          actions.push({ type: "enter-delete" });
        }
        form.button("关闭");
        actions.push({ type: "close" });

        const response = await form.show(player);
        if (response.canceled) return;
        const action = actions[response.selection];
        if (!action || action.type === "close") return;
        if (action.type === "enter-teleport") {
          mode = "teleport";
          notice = "";
          continue;
        }
        if (action.type === "enter-delete") {
          mode = "delete";
          notice = "";
        }
        continue;
      }

      if (mode === "teleport") {
        const teleportForm = new ActionFormData()
          .title("区块假人查看器 · 传送")
          .body("§e点击要传送到的假人：\n\n§7只会传送玩家，不会移动、消耗或删除假人。");
        records.forEach((record, index) => {
          teleportForm.button(`§a${viewerDummyLabel(record, index)}§r`);
        });
        teleportForm.button("§7返回§r");

        const response = await teleportForm.show(player);
        if (response.canceled || response.selection === undefined || response.selection >= records.length) {
          mode = "view";
          notice = "";
          continue;
        }
        const record = records[response.selection];
        const result = teleportToDummy(player, record, response.selection);
        if (result.ok) return;
        mode = "view";
        notice = `§c${result.message}§r`;
        continue;
      }

      // ModalFormData toggles update in-place on the client. Submitting once
      // applies the whole selection, unlike ActionFormData which must be
      // closed and reopened to redraw button labels.
      const deleteForm = new ModalFormData()
        .title("区块假人查看器 · 删除模式")
        .label(
          `${notice ? `${notice}\n\n` : ""}`
          + "§e打开要删除的假人前面的开关，可同时选择多个。\n"
          + "§e选好后点「删除所选」；点右上角 X 取消。"
        );
      records.forEach((record, index) => {
        deleteForm.toggle(`§e${viewerDummyLabel(record, index)}§r`, { defaultValue: false });
      });
      deleteForm.submitButton("§c删除所选§r");

      const response = await deleteForm.show(player);
      if (response.canceled) {
        // X/Esc cancels delete mode and goes back to the normal viewer list.
        mode = "view";
        notice = "";
        continue;
      }

      const values = response.formValues ?? [];
      // ModalFormData includes a null slot for each preceding .label() in
      // formValues. Only the final records.length entries are our toggles;
      // reading from index0 shifted selections and made single-choice deletes
      // hit the wrong dummy or nothing at all.
      if (values.length < records.length) {
        mode = "view";
        notice = "§c删除表单返回值异常，本次没有删除任何假人。§r";
        console.warn(`[ChunkDummy] Delete form returned ${values.length} values for ${records.length} toggles.`);
        continue;
      }
      const toggleOffset = values.length - records.length;
      const toggles = values.slice(toggleOffset);
      if (DEBUG) {
        msg(player, `§b[debug] delete form records=${records.length} values=${JSON.stringify(response.formValues)} offset=${toggleOffset} toggles=${JSON.stringify(toggles)}`);
      }
      const targets = records.filter((_record, index) => toggles[index] === true);
      if (targets.length === 0) {
        mode = "view";
        notice = "§c没有勾选任何假人，未执行删除。§r";
        continue;
      }
      let deleted = 0;
      for (const record of targets) {
        if (deleteDummy(record)) deleted++;
      }
      mode = "view";
      notice = `§a已删除 ${deleted} 个假人并释放对应常加载区块，已退出删除模式。§r`;
    }
  } catch (error) {
    console.warn(`[ChunkDummy] Viewer failed: ${error}`);
  } finally {
    viewerBusy.delete(player.id);
  }
}

function registerGameplayEvents() {
  // The placement item's tiny food component makes the use button generate an
  // item-use event. Cancel that vanilla use and spawn our managed simulated
  // player. The viewer no longer uses food; it is driven by the custom item
  // component registered below.
  world.beforeEvents.itemUse.subscribe((event) => {
    const usedId = event.itemStack?.typeId;
    if (usedId !== ITEM_ID) return;
    event.cancel = true;
    const player = event.source;
    if (!validPlayer(player) || pendingPlacements.has(player.id)) return;
    let hit;
    try {
      hit = player.getBlockFromViewDirection({
        maxDistance: 8,
        includeLiquidBlocks: false,
        includePassableBlocks: false
      });
    } catch {
      hit = undefined;
    }
    if (!hit || hit.face !== Direction.Up) {
      system.run(() => msg(player, "请对着方块的顶面使用假人物品，让模拟玩家有地方站立。"));
      return;
    }
    const dimensionId = normalizeDimension(hit.block.dimension.id);
    const location = {
      x: Math.floor(hit.block.location.x) + 0.5,
      y: Math.floor(hit.block.location.y) + 1,
      z: Math.floor(hit.block.location.z) + 0.5
    };
    pendingPlacements.add(player.id);
    enqueue(async () => {
      try {
        const result = await createDummy(player, dimensionId, location, true);
        if (validPlayer(player)) msg(player, result.message);
      } catch (error) {
        console.warn(`[ChunkDummy] Item-use placement failed: ${error}`);
        if (validPlayer(player)) msg(player, `放置失败：${error}`);
      } finally {
        pendingPlacements.delete(player.id);
      }
    });
  });

  world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    const held = event.itemStack;
    if (held && held.typeId === VIEWER_ID) {
      event.cancel = true;
      if (!event.isFirstEvent) return;
      openViewerFromUse(event.player);
      return;
    }
    if (!held || held.typeId !== ITEM_ID) return;
    event.cancel = true;
    if (!event.isFirstEvent) return;
    const player = event.player;
    if (!validPlayer(player) || pendingPlacements.has(player.id)) return;
    if (event.blockFace !== Direction.Up) {
      system.run(() => msg(player, "请对着方块的顶面放置假人，让模拟玩家有地方站立。"));
      return;
    }
    const dimensionId = normalizeDimension(event.block.dimension.id);
    const location = {
      x: Math.floor(event.block.location.x) + 0.5,
      y: Math.floor(event.block.location.y) + 1,
      z: Math.floor(event.block.location.z) + 0.5
    };
    pendingPlacements.add(player.id);
    enqueue(async () => {
      try {
        const result = await createDummy(player, dimensionId, location, true);
        if (validPlayer(player)) msg(player, result.message);
      } catch (error) {
        console.warn(`[ChunkDummy] Placement event failed: ${error}`);
        if (validPlayer(player)) msg(player, `放置失败：${error}`);
      } finally {
        pendingPlacements.delete(player.id);
      }
    });
  });

  world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
    if (event.itemStack?.typeId !== VIEWER_ID) return;
    event.cancel = true;
    openViewerFromUse(event.player);
  });

  system.runInterval(() => {
    try {
      reconcileDummies();
    } catch (error) {
      console.warn(`[ChunkDummy] Simulated-player reconciliation failed: ${error}`);
    }
  }, 20);

  system.runInterval(() => {
    try {
      syncDummySleepExclusion();
    } catch (error) {
      console.warn(`[ChunkDummy] Sleep exclusion update failed: ${error}`);
    }
  }, 1);
}

function registerDebug() {
  if (!DEBUG) return;
  world.afterEvents.entitySpawn.subscribe((event) => {
    try {
      if (event.entity?.typeId === WITCH_ID) {
        debugWitchSpawns++;
        const loc = event.entity.location;
        debugWitchLast = `${loc.x.toFixed(1)},${loc.y.toFixed(1)},${loc.z.toFixed(1)}`;
        console.warn(`[ChunkDummy] [debug] witch spawned at ${debugWitchLast}`);
      }
    } catch {
      // Diagnostics only.
    }
  });

  system.afterEvents.scriptEventReceive.subscribe((event) => {
    if (!event.id.startsWith("chunkdummy:debug")) return;
    const player = event.sourceEntity;
    if (!player || player.typeId !== "minecraft:player") return;

    if (event.id === "chunkdummy:debuginfo") {
      system.run(() => {
        loadDummies();
        persistSimulatedReality();
        const live = getOwnedSimulatedPlayers();
        msg(player, `§b[debug] dummies=${dummies.size} max=${MAX_ACTIVE_DUMMIES} restored=${restored} next=${nextSequence} sims=${live.length} simSpawns=${debugSimSpawns} direct=${debugSimDirectSpawns} fallback=${debugSimFallbackSpawns} simFailures=${debugSimFailures} simRemovals=${debugSimRemovals} witchSpawns=${debugWitchSpawns} last=${debugWitchLast} sleepSwitches=${debugSleepSpectatorSwitches}`);
        for (const record of dummies.values()) {
          const simulated = findSimulatedPlayer(record);
          let at = { x: record.x, y: record.y, z: record.z };
          let loaded = "unknown";
          let mode = "unknown";
          try {
            if (simulated) at = simulated.location;
            if (simulated) {
              try {
                mode = String(simulated.getGameMode());
              } catch {
                mode = "unknown";
              }
            }
            const dimension = world.getDimension(record.dim);
            if (typeof dimension.isChunkLoaded === "function") {
              loaded = String(dimension.isChunkLoaded({ x: at.x, y: at.y, z: at.z }));
            }
          } catch {
            // Keep the registry location and unknown load status.
          }
          msg(player, `§b[debug] dummy ${record.name} type=${simulated?.typeId ?? "missing"} mode=${mode} ${record.dim} @${at.x.toFixed(1)},${at.y.toFixed(1)},${at.z.toFixed(1)} chunkLoaded=${loaded} area=${record.area} areaFull=${areaLoaded(record)} tag=${simulated ? simulated.hasTag(SIM_TAG) : false}`);
        }
        for (const simulated of live) {
          try {
            const at = simulated.location;
            msg(player, `§b[debug] sim ${simulated.name} type=${simulated.typeId} ${normalizeDimension(simulated.dimension.id)} @${at.x.toFixed(1)},${at.y.toFixed(1)},${at.z.toFixed(1)}`);
          } catch (error) {
            msg(player, `§b[debug] sim unavailable ${error}`);
          }
        }
        try {
          msg(player, `§b[debug] real player ${normalizeDimension(player.dimension.id)} @${player.location.x.toFixed(1)},${player.location.y.toFixed(1)},${player.location.z.toFixed(1)} sleeping=${player.isSleeping === true}`);
        } catch {
          // Ignore.
        }
      });
    } else if (event.id === "chunkdummy:debugplace") {
      enqueue(async () => {
        const pos = player.location;
        const result = await createDummy(
          player,
          normalizeDimension(player.dimension.id),
          { x: pos.x, y: pos.y, z: pos.z },
          false
        );
        if (validPlayer(player)) msg(player, `§b[debug] ${result.message}`);
      });
    } else if (event.id === "chunkdummy:debugreset") {
      enqueue(async () => {
        for (const simulated of getOwnedSimulatedPlayers()) {
          try {
            simulated.remove();
            debugSimRemovals++;
          } catch (error) {
            console.warn(`[ChunkDummy] Debug simulated-player remove failed: ${error}`);
          }
        }
        dummies.clear();
        persistDummies();
        if (validPlayer(player)) msg(player, "§b[debug] all simulated-player dummies cleared");
      });
    } else if (event.id === "chunkdummy:debugsimremove") {
      system.run(() => {
        const record = dummies.values().next().value;
        if (!record) {
          msg(player, "§b[debug] no simulated-player dummy");
          return;
        }
        const simulated = findSimulatedPlayer(record);
        if (!simulated) {
          msg(player, "§b[debug] dummy simulated player already missing");
          return;
        }
        const label = simulated.name;
        try {
          simulated.remove();
          debugSimRemovals++;
          msg(player, `§b[debug] removed simulated player ${label}; registry kept for automatic recovery`);
        } catch (error) {
          msg(player, `§b[debug] simulated player removal failed ${error}`);
        }
      });
    } else if (event.id === "chunkdummy:debugviewer") {
      system.run(() => {
        if (validPlayer(player)) openDummyViewer(player);
      });
    }
  });
}

function openViewerFromUse(player) {
  if (!validPlayer(player)) return;
  system.run(() => {
    if (validPlayer(player)) openDummyViewer(player);
  });
}

function registerViewerItemComponent() {
  try {
    system.beforeEvents.startup.subscribe((event) => {
      try {
        const registry = event.itemComponentRegistry;
        if (!registry) return;
        registry.registerCustomComponent(VIEWER_USE_COMPONENT, {
          onUse(useEvent) {
            openViewerFromUse(useEvent.source);
          },
          onUseOn(useEvent) {
            openViewerFromUse(useEvent.source);
          }
        });
      } catch (error) {
        console.warn(`[ChunkDummy] Could not register viewer item component: ${error}`);
      }
    });
  } catch (error) {
    console.warn(`[ChunkDummy] Could not subscribe to startup for the viewer item component: ${error}`);
  }
}

registerGameplayEvents();
registerViewerItemComponent();
registerDebug();
system.runTimeout(() => {
  enqueue(initializeDummies).catch((error) => {
    console.warn(`[ChunkDummy] Initialize task failed: ${error}`);
  });
}, 40);
