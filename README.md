# ChunkDummy 区块假人

[简体中文](README.md) | [English](README.en.md)

一个 **Minecraft 基岩版** 行为包 + 资源包：在制作台加入「区块假人」和「区块假人查看器」。3.x 的假人**就是官方 `SimulatedPlayer` 本人**：右键物品直接生成一个实体类型为 `minecraft:player` 的模拟玩家，不再放盔甲架。脚本为它维护一个不可见的 9×9 常加载区，让真人离开后区块仍持续 tick；模拟玩家提供真实玩家在场，原版引擎按自己的规则自然刷怪。查看器支持传送到选定假人、以及连续开关多选删除。3.0.4 起，真实玩家在夜晚/雷雨看向床准备睡觉或已经入睡时，假人会自动切换为旁观者，使原版睡眠检测自然忽略假人并自行完成跳夜；不再准备睡觉或醒来后恢复生存模式，不修改游戏规则、时间或天气。3.0.5 在不改变上述睡觉行为的前提下优化检测性能：空闲时看向床的短射线每 2 tick 检测一次、发现看向床后逐 tick 跟踪；雷雨天气每 20 tick 缓存一次；每 tick 只取一次玩家列表并建立索引，避免按假人重复遍历。3.0.3 起，假人查看器改用非食物的自定义物品组件触发，右键打开查看器时不再播放吃东西的动作。

- 当前发布版：**3.0.5**
- 开发/实测客户端：Minecraft for Windows 基岩版 **1.26.71**
- 最低引擎：`min_engine_version = [1,26,70]`
- 依赖：`@minecraft/server 2.13.0-beta`、`@minecraft/server-ui 2.5.0-beta`、`@minecraft/server-gametest 1.0.0-beta`
- **必须在世界中开启 Beta APIs 实验玩法**；世界会显示「实验」标记
- 发布文件：[dist/ChunkDummy-3.0.5.mcaddon](dist/ChunkDummy-3.0.5.mcaddon)，26,007 字节，SHA-256 `ceb44f749a7c50394a41d74bab562b54cfbd36feb836675de5f82d7c27186bbd`
- 迭代记录：[dist/ChunkDummy-3.0.1.mcaddon](dist/ChunkDummy-3.0.1.mcaddon) 是已被 3.0.2 取代的第一次脚本补偿尝试，仅保留用于追溯设计讨论，不建议安装
- 发布包 `DEBUG=false`；调试诊断只在测试副本开启

> 实测说明：在这台 Windows 客户端上，**单独一个 `SimulatedPlayer` 没有可靠保持远距区块加载**。直接原地生成成功，但远处塔旁 `isChunkLoaded=false`、自然女巫生成停止；加回不可见的后台 ticking area 后才 `chunkLoaded=true` 并恢复自然生成。因此 3.x 去掉的是盔甲架，不是必要的区块加载。

## 玩家快速下载与安装

**[下载 ChunkDummy 3.0.5（.mcaddon）](https://github.com/Lswn/ChunkDummy/releases/download/v3.0.5/ChunkDummy-3.0.5.mcaddon)** · [查看 Releases](https://github.com/Lswn/ChunkDummy/releases)

1. 下载 `.mcaddon`，用 Minecraft 打开并导入；这个文件同时包含行为包和资源包。
2. 进入世界设置 → 实验，开启 **Beta APIs**（世界会显示“实验”标记）。已有世界建议先备份；旧 1.x/2.x 世界安装 3.0.5 后首次进入会自动迁移。
3. 同一设置页启用 ChunkDummy 行为包和资源包（资源包要在“活跃”栏），完全退出游戏再重开。
4. 需要 Minecraft 基岩版 1.26.70 或更高；已在 Windows 1.26.71 测试。详细步骤见[安装](#安装)。

## 目录

- [玩家快速下载与安装](#玩家快速下载与安装)
- [功能与配方](#功能与配方)
- [玩家操作](#玩家操作)
- [安装](#安装)
- [3.x 版本说明与实测](#3x-版本说明与实测)
- [历史版本与旧源码归档](#历史版本与旧源码归档)
- [实现结构](#实现结构)
- [已知限制](#已知限制)
- [许可证](#许可证)
- [常见问题](#常见问题)

## 功能与配方

| 物品 | 配方 | 作用 |
|---|---|---|
| **区块假人** `chunkdummy:chunk_dummy` | 工作台有序：上排 3 木棍、中排中间 1 木棍、下排「木棍＋平滑石台阶＋木棍」；合计 6 木棍＋1 平滑石台阶 | 右键地面顶面，直接生成 `SimulatedPlayer` 假人本体和它的后台常加载区 |
| **区块假人查看器** `chunkdummy:dummy_viewer` | 工作台里单独放任意 1 个木板（无序单格） | 右键打开独立窗口，列出假人；可进入「传送」或「删除假人」模式 |

```text
木棍     木棍     木棍
         木棍
木棍   平滑石台阶  木棍
```

物品图标/手持外观仍是原来的木框假人美术；实际放置出来的不再是盔甲架。两个物品均可堆叠至 64。

## 玩家操作

### 放置假人

把「区块假人」拿在手上，对着方块的**上表面**右键/使用。消耗 1 个物品，直接在目标位置生成名为 `CD_<序号>`、头顶显示「区块假人·模拟玩家」的官方 `SimulatedPlayer`。它进入玩家列表，类型为 `minecraft:player`，可在生存模式待命。

脚本同时创建以它为中心的不可见 9×9＝81 区块常加载区（水平左右各 4 区块、垂直覆盖世界高度）。没有盔甲架、铜头盔实体或第二个物品。侧面或空中会提示对准顶面。

### 最多保留最新 6 个

全服/整个存档共享一个按放置顺序的登记表。已有 6 个再放第 7 个时，自动移除最早放置的模拟玩家、释放它的后台常加载区和登记，其余 5 个加新假人共 6 个。查看器编号越小越早，也就越先淘汰。

`world.tickingAreaManager.maxChunkCount` 实测为 300；每个互不重叠的 9×9 区占 81 区块，相距很远的假人通常最多约 3 个。靠近的假人区域可重叠，因此最多可保留 6 个，但不能理解为任意远距离都装得下 6 个。

### 打开查看器

查看器右键对空气或地面均可，不消耗。普通窗口 `ActionFormData` 显示总数、编号、实时坐标，按钮顺序：

1. **传送**
2. **删除假人**
3. **关闭**

### 传送到指定假人

点「传送」进入 `区块假人查看器 · 传送` 列表。每个假人是一枚按钮，显示编号和实时坐标；点哪一个就把发送者传送到哪一个假人附近。底部「返回」或 X/Esc 回普通列表，不移动玩家。

优先选择假人所在楼层旁边的可站立格，避免与模拟玩家重叠；被墙体/机器包围时继续寻找落点，最后才回退到假人本格。允许跨维度传送到记录中的主世界、下界或末地假人。传送不会移动、消耗或删除假人。

### 删除模式：连续开关多选

点「删除假人」进入 `ModalFormData`。每个假人前有独立原生开关，默认关闭；可连续打开多个，窗口不会每点一次关闭重开。点底部「删除所选」一次提交：脚本从 `response.formValues` 末尾取出与假人数等长的开关值（说明 `.label` 也会占用 `null`），只处理值为 `true` 的记录。

删除一个假人会同时移除：该 `SimulatedPlayer`、它的后台 ticking area、登记记录。剩下来的按原顺序重新编号。空选只红字提示、不删除；X/Esc 取消回普通列表。普通游玩不要用 `/kill` 移除模拟玩家：登记还在时，每 20 tick 的对账会把它同名重建。

## 安装

### 两个包都需要

| 包 | 类型 | Header UUID | 版本 | 作用 |
|---|---|---|---|---|
| ChunkDummy_BP | 行为包 | `a36ced4d-6e7b-45b6-a870-7439b80911bb` | `[3,0,5]` | 物品、配方、假人/区域生命周期、迁移、查看器及其非食物自定义组件、睡前预切换旁观者、睡眠检测性能优化 |
| ChunkDummy_RP | 资源包 | `30336922-2bb2-40f4-949e-8456000ddbca` | `[3,0,5]` | 物品图标、名称与外观资源 |

其他 UUID：BP data 模块 `b81ae40d-5bd1-48a3-83ab-a0f794386f94`，BP script 模块 `685dfb5b-7074-40c0-ab86-5052fd402caa`，RP resources 模块 `0a650c01-35db-46a2-83c9-5ea426943521`。BP manifest 依赖 `@minecraft/server 2.13.0-beta`、`@minecraft/server-ui 2.5.0-beta`、`@minecraft/server-gametest 1.0.0-beta` 和 RP `[3,0,5]`。

### Windows 本地/局域网

备份并完全退出游戏，导入 [dist/ChunkDummy-3.0.5.mcaddon](dist/ChunkDummy-3.0.5.mcaddon)；在世界设置同时启用行为包和资源包，并在「实验」开启 **Beta APIs**。完全重启再打开世界。若资源包只在「我的包」没在「活跃」栏，物品会显示缺失图标或原名。

旧 1.x/2.x 世界可以安装 3.0.5 后升级：首次加载会迁移旧登记、移除旧假人盔甲架，并为同一位置建立新的模拟玩家和后台区域。旧包与新包同 UUID，不能同时启用；建议先备份世界。

### BDS/面板服务器

停服备份后，将 `BP` 内容放到 `behavior_packs/chunkdummy_bp/`，`RP` 内容放到 `resource_packs/chunkdummy_rp/`。保留其他包，世界清单相应包含：

```json
{"pack_id":"a36ced4d-6e7b-45b6-a870-7439b80911bb","version":[3,0,5]}
{"pack_id":"30336922-2bb2-40f4-949e-8456000ddbca","version":[3,0,5]}
```

服务端还需支持并开启对应的 Beta APIs 实验；若版本/服务端不提供 GameTest 的 `SimulatedPlayer`，3.x 不能工作。只装世界/服务端即可多人共用，普通成员有正常合成和交互权限即可，不需要 OP 或额外命令。

## 3.x 版本说明与实测

### 3.0.5 — 睡眠检测性能优化（行为不变，实机复测通过）

**优化目标：** 保持 3.0.4 已验证的睡觉预切换行为不变，只减少每 tick 的无效检测和重复遍历。当前最多 6 个假人，且只有真实玩家处于夜晚/雷雨或已入睡时才需要检查睡眠，正常白天待命几乎无额外开销。

**3.0.5 实际实现：**

- 真实玩家 `isSleeping === true` 仍然每 tick 检查；一旦任意真实玩家已入睡，直接排除假人，不再依赖床射线结果。
- 夜晚/雷雨时“准星是否看向床”的 5 格短射线，在没有玩家看向床时每 2 tick 检测一次（10Hz）；一旦检测到有真实玩家看向床，改为逐 tick 跟踪，玩家移开视线后下一 tick 即恢复 `Survival`。最坏情况下预切换最多多等 1 tick（约 50ms）。
- 雷雨天气每 20 tick 检查并缓存一次；夜晚直接按时间判定，白天才使用缓存的雷雨状态判断是否处于可睡窗口。
- 假人存在时每 tick 只调用一次 `world.getAllPlayers()`，并在判断睡眠和同步假人模式之间复用；同步时一次遍历建立“名字 → 已登记模拟玩家”的 Map，替代对每个假人重复调用 `findSimulatedPlayer()` 遍历全部玩家，复杂度从 O(假人数 × 玩家数) 降为 O(玩家数 + 假人数)。
- 只有假人当前模式与目标模式不同时才调用 `setGameMode`；正常待命或看别处时不会重复写入模式。
- 仍然不调用 `setTimeOfDay`、不调用 `setWeather`、不读写 `playersSleepingPercentage` 或任何游戏规则；发布包保持 `DEBUG=false`。

**模拟测试：** 新增并全部通过以下断言：夜晚空闲 5 tick 内床射线只调用 2–3 次（降频生效）；每 tick `getAllPlayers` 只调用 1 次；看向床在 2 tick 内触发 `Spectator`，已进入跟踪后移开视线下一 tick 恢复 `Survival`。原有夜晚/白天/雷雨看向床、已入睡/醒来恢复、多人、异常容错、无假人、查看器自定义组件和物品 JSON 测试全部通过；本次还用最终发布包内的 `main.js` 重跑了全部测试。

**实机复测（Windows 1.26.71，真实命令/按键操作，最终发布包代码）：**

- 夜晚放置白床并看向床：真实玩家 `realSleeping=false`，三个假人已提前切换，记录为 `Survival:22639 -> Spectator:13214`（`tick:value:time`）。
- 移开视线，仍为夜晚且真实玩家清醒：三个假人从 `Spectator:13214 -> Survival:13553` 恢复，且不再看向床后下一 tick 即可恢复。
- 再次看向床并按使用键上床：界面显示“整夜睡觉”，约 5 秒后天亮醒来，游玩天数 **174→175**。
- 醒来后报告：真实玩家已不再睡觉，三个假人最终均恢复为 `Survival:0`。
- 与 3.0.4 相同，没有修改时间、天气、游戏规则或替玩家完成睡眠判定；优化只降低检测与遍历频率。

**验证说明：** 截图与完整记录见 `ChunkDummy-verification/sleep-live/LIVE_TEST_REPORT.md` 的 3.0.5 章节，截图位于 `ChunkDummy-verification/sleep-live/screenshots-3.0.5/`。

### 3.0.4 — 修复睡眠旁观者切换时机（实机发现并验证）

**问题（Windows 1.26.71 实机发现）：** 3.0.2/3.0.3 在检测到真实玩家 `isSleeping === true` 后才把假人切换为 Spectator。实机验证表明这太晚：Bedrock 在玩家上床的那一刻就固定了睡眠参与人数，之后假人即使变成旁观者也不会重新计算，游戏仍提示“如果再有 3 名玩家入睡，夜晚将跳过”，夜晚不会跳过。实测中三个假人确实在入睡同一 tick 变为 Spectator，但 time 仍为 13941（夜晚）。

**进一步定位：** 用测试开关先让假人在玩家清醒时保持 Spectator，再上床睡觉，游戏显示“整夜睡觉”，约 5 秒后成功跳夜并醒来，天数 +1。证明原版确实不把 Spectator 计入睡眠比例，但必须**在上床前**就排除假人。

**3.0.4 实现（不修改玩家睡眠判定）：**

- 每 tick 检查真实玩家：若 `isSleeping === true`，或处于睡眠窗口（`getTimeOfDay()` 在 12541–23459 的夜晚，或主世界天气为雷雨）且真实玩家的准星在 5 格内指向床方块（`getBlockFromViewDirection` 命中 `minecraft:bed` / 各色 `*_bed`），就把所有已登记假人切换为 `GameMode.Spectator`。
- 一旦没有真实玩家在睡、也没有人在可睡时段看向床，立即把所有已登记假人恢复为 `GameMode.Survival`。
- 仍然不调用 `setTimeOfDay`、`setWeather`，不读写 `playersSleepingPercentage`；跳夜、清雷雨和唤醒全部由原版完成。
- 取舍：真实玩家在夜晚/雷雨看向床准备睡觉期间（以及已经入睡期间），假人处于旁观状态，暂停附近自然刷怪和阻止生物消失；移开视线或醒来后立即恢复 Survival。

**实机验证（Windows 1.26.71，测试世界，真实命令/按键操作）：**

- 夜晚未看向床：`time=13106`、`realSleeping=false`、CD_1/CD_2/CD_3 全部 `Survival`，未误切换。
- 传送并看向床：`realSleeping=false`，三个假人已提前从 `Survival:2053 -> Spectator:13290`。
- 按使用键上床：界面显示“整夜睡觉”，约 5 秒后天亮醒来，天数 176→177。
- 醒来后记录：真实玩家 `false:2026 -> true:13606 -> false:0`；三个假人均 `Survival:2053 -> Spectator:13290 -> Survival:0`。
- 对照诊断：等入睡后才切 Spectator 时不跳夜；提前保持 Spectator 时正常跳夜。

**验证说明：** 3.0.4 的模拟测试覆盖夜晚/白天/雷雨看向床、已入睡、醒来恢复等状态；实测截图与记录见 `ChunkDummy-verification/sleep-live/`。

### 3.0.3 — 假人查看器改用非食物自定义物品组件，不再出现吃东西动作

**问题：** 3.0.2 及以前，假人查看器物品使用 `minecraft:food`（`can_always_eat`）来产生 `itemUse` 事件；即使脚本取消原版食用，客户端仍会根据 `minecraft:use_animation: "eat"` 播放吃东西的动作和音效。

**3.0.3 实际实现：**

- `BP/items/dummy_viewer.json` 移除 `minecraft:food` 与 `minecraft:use_animation`，查看器不再是食物。
- 保留 `minecraft:use_modifiers`（`use_duration: 0.1`），开启 `minecraft:interact_button`，并在物品组件中绑定 `chunkdummy:viewer_use`。
- 脚本在 `system.beforeEvents.startup` 中通过 `itemComponentRegistry.registerCustomComponent` 注册该组件：`onUse` 处理对空气右键，`onUseOn` 处理对方块右键。
- 方块与实体的原版右键事件同时作为兜底：手持查看器右键门、箱子或生物时取消原版交互并打开同一个查看器，不会误触发方块或实体功能。
- 重复触发由现有 `viewerBusy` 保护；查看器的列表、传送、删除逻辑不变。
- 本次只调整查看器物品；`chunkdummy:chunk_dummy` 放置物品仍沿用原来的食物触发方式，右键时仍可能有原版使用动作。

**验证：** Node 模拟测试覆盖 startup 注册、`onUse`/`onUseOn` 打开查看器、方块/实体交互取消与按住重复点击抑制、物品 JSON 不含 `food` 与 `use_animation`；发布包逐文件校验通过。**Windows 1.26.71 实机已确认**：按使用键后 120ms 内直接弹出查看器，没有吃东西姿势/粒子，物品未被消耗；对准空气和方块都能打开（详细记录见 `ChunkDummy-verification/viewer-3.0.3-live/`）。

### 3.0.2 — 真实玩家入睡时假人自动旁观，原版睡眠判定不变

> **迭代记录：** 3.0.1 是第一次修复尝试，采用脚本统计真实主世界玩家、按 `playersSleepingPercentage` 判定后手动 `setTimeOfDay`/`setWeather` 的方案。该方案虽然没有修改游戏规则，但实质接管了玩家的睡眠完成流程，不符合“玩家的睡眠检测不要动”的要求，因此已被 3.0.2 的旁观者排除方案取代。3.0.1 的源码、说明和构建包保留在 Git 历史、`v3.0.1` 标签及 [dist/ChunkDummy-3.0.1.mcaddon](dist/ChunkDummy-3.0.1.mcaddon)（24,988 字节，SHA-256 `50335eec4c5f13fe151f51466ebfd382fb0129898f30e510d5747c630938ecb4`）中，仅用于追溯设计讨论，不建议安装。

**问题：** 3.x 的假人是 `SimulatedPlayer`，本质是 `minecraft:player` 且从不睡觉。原版跳过夜晚要求足够比例的非旁观玩家处于睡眠状态，清醒的假人会一直留在分母里，导致真人满足条件也无法跳夜。

**为什么用旁观者：** 当前 API 没有 Java 版那种“单人级忽略睡眠”开关（`Entity.isSleeping` 只读，`SimulatedPlayer` 也没有 `sleep`/`startSleeping`）。但原版 `playersSleepingPercentage` 明确只按**非旁观模式玩家**计算：旁观者不计入睡眠比例，也不会自己睡觉。因此把假人临时设为旁观者，就能让原版检测直接忽略它，而不需要脚本代替玩家判断或跳过夜晚。

**3.0.2 实际实现：**

- 每 tick 检查所有玩家的 `isSleeping`；只认真实玩家，排除 `SimulatedPlayer` 与带 `chunkdummy_simplayer` 标签的假人。
- 只要**任意一名真实玩家正在睡觉**，就把所有已登记的假人切换为旁观者模式（`GameMode.Spectator`）。随后引擎按原版规则自行计算真实玩家的睡眠比例、自行跳过夜晚、清除雷雨并唤醒玩家。
- 当检测不到任何真实玩家在睡觉（正常天亮醒来或主动下床）时，把所有已登记假人恢复为生存模式（`GameMode.Survival`）。
- 脚本**不调用** `setTimeOfDay`、**不调用** `setWeather`、**不修改** `playersSleepingPercentage` 或任何游戏规则，也不判断“真实玩家是否睡够比例”。玩家侧的睡眠检测完全交给原版。
- 假人死亡重建、查看器删除或满员淘汰、睡眠期间新放置假人、世界重载后，都会按当前是否有人在睡重新同步：有人睡则旁观，无人睡则恢复生存。
- 取舍：假人处于旁观者期间不触发附近自然刷怪，也不阻止生物消失；依赖“假人在场”的农场在这段时间会暂停。单人生存正常入睡时，旁观窗口只有入睡到原版跳夜的极短时间；多人游戏中若一人长时间躺在床上而其他真实玩家不睡，假人会在这整段时间保持旁观。所有真实玩家醒来后立即恢复生存模式。

**验证：** 3.0.2 初版仅完成 Node 模拟测试；3.0.4 实机验收发现“入睡后才切旁观者”对 Bedrock 太晚，已改为睡前预切换并通过实机验证，详见上方 3.0.4 说明。

### 3.0.0 — 模拟玩家就是假人本人；后台常加载区仍必要

**官方、GitHub、自研的顺序：**

- 官方 [`SimulatedPlayer`](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-gametest/simulatedplayer?view=minecraft-bedrock-experimental) 继承 `Player`；[`spawnSimulatedPlayer`](https://learn.microsoft.com/es-mx/minecraft/creator/scriptapi/minecraft/server-gametest/minecraft-server-gametest?view=minecraft-bedrock-experimental) 不绑定具体 Test，`remove()` 可移除。官方没有现成的物品放置/持久重连/查看器方案，也没有保证它能独立加载远距区块。
- [Canopy v1.6.4](https://github.com/ForestOfLight/Canopy) 的 `Understudy.js`、`Understudies.js`、`simplayerRejoining.js`、`PlayerInfoSaver.js` 在目标位置直接生成模拟玩家，用动态属性保存名字/位置/维度，退出前保存、启动时重连，并用 `dimension.isChunkLoaded(sim.location)` 检查。旧 [Understudy](https://github.com/ForestOfLight/Understudy) 已并入 Canopy，README 描述“AFK farms, load areas”，并提醒非主世界先主世界生成再传送。它们没有给每个模拟玩家配盔甲架。
- 因此自研只补官方未提供的物品入口、持久登记/重建、6 个上限、查看器传送/删除、旧档迁移。**区块加载能力不照抄描述，而是实机对照验证。**

**本机对照测试（Windows 1.26.71，Beta APIs 开，真实玩家在基地）：**

1. 先做完全无 ticking area 的草稿：远处塔旁直接生成成功（`direct=2、fallback=0、simFailures=0`），但 `chunkLoaded=false`，约 40 秒 `witchSpawns=0`。先在家生成再传送到塔也仍为 false。故“模拟玩家自带所需远距加载”在本机不成立。
2. 为模拟玩家保留无实体后台 ticking area 后：只剩两个 `SimulatedPlayer` 可见实体，均 `type=minecraft:player`；`chunkLoaded=true`、`areaFull=true`。真人仍在基地时，内容日志记录 `witch spawned at 370.7,66.0,2148.0`，累计事件继续增长到 8。结论：去掉盔甲架，保留后台区块加载。

**3.0 实际实现：**

- `createDummy` 直接在点击处 `spawnSimulatedPlayer`，同时创建不可见 9×9 ticking area；失败时清理本次模拟玩家/区域。无任何 `spawnEntity` 生成盔甲架代码，只有迁移时识别并删除旧盔甲架。
- 新登记为 `chunkdummy:simdummies_v3`：`[name,area,dim,x,y,z]`；另有 `chunkdummy:next_sim_id_v1`。每 20 tick：区域缺失/未满只重建区域；模拟玩家缺失只同名重建。删除/淘汰同时释放两者。
- 旧档迁移读取 `chunkdummy:anchors_v1`：临时载入旧区→移除旧盔甲架→同位置创建新模拟玩家/区域→写新登记→删除旧登记和旧补生点。最终测试原档数据库只剩 `CD_1`（基地）与 `CD_2`（女巫塔），`chunkdummy_anchor` 标签出现 0 次，旧 `anchors_v1`/`witch_spots_v1` 均不存在。
- 查看器作用于模拟玩家本人。普通页顺序：传送 / 删除假人 / 关闭。传送列表每个假人一个按钮并有返回；删除保留多选并修正 `.label` 导致的索引偏移。

**真实键盘验收：**

- 2.0.1 旧档升级后只有两个模拟玩家，无盔甲架；基地/塔旁 `chunkLoaded=true`、区域 `areaFull=true`，真人离开塔后自然生成事件到 8。
- 从基地打开查看器，传送目标列表选第 2 个 → 到达塔旁 `(374.5,100,2150.5)`；从塔旁再选第 1 个 → 回基地假人位置。传送均不移动/删除假人。
- 两个假人中只勾第二个删除：显示已删除 1 个，只剩基地 `CD_1`，其模拟玩家/区域仍正常；新放一个假人生成 `CD_3`，类型 `minecraft:player`、区域 `full=true`，周围无盔甲架。
- 正式验收原档经游戏菜单「保存并退出」落盘后打包，`DEBUG=false` 安装。发布包校验见上。

## 历史版本与旧源码归档

主 README 只保留当前 3.x。旧版本说明已分别移到 `docs/old/`，每个版本都有中文和英文文档：

| 旧版本 | 中文 | English |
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

旧源代码分别封装，不混入当前 3.x 的 BP/RP：

- [legacy/ChunkDummy-1.x-source.zip](legacy/ChunkDummy-1.x-source.zip)：1.x 最终版 1.8.0 完整源码、配方/资源、双语历史 README。
- [legacy/ChunkDummy-2.x-source.zip](legacy/ChunkDummy-2.x-source.zip)：2.x 最终版 2.0.1 完整源码、配方/资源、双语历史 README。
- 校验值见 [legacy/SHA256SUMS.txt](legacy/SHA256SUMS.txt)。这些归档只供回退和审计，旧版的已知问题不会回填进 3.x。

## 实现结构

```text
ChunkDummy/
├── README.md / README.en.md
├── dist/ChunkDummy-3.0.0.mcaddon
├── dist/ChunkDummy-3.0.1.mcaddon（已被 3.0.2 取代的第一次尝试）
├── dist/ChunkDummy-3.0.2.mcaddon
├── dist/ChunkDummy-3.0.4.mcaddon
├── dist/ChunkDummy-3.0.5.mcaddon
├── docs/old/Old_Version_<版本>.md / .en.md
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

**核心数据/流程：**

- `dummies: Map<name,{name,id,area,dim,x,y,z}>`，顺序即放置顺序；持久化 `chunkdummy:simdummies_v3` 与序号。
- `createDummy`：校验→满 6 淘汰最老→分配 `CD_序号`/唯一 area id→`ensureArea` 创建 81 区块后台区→直接 `spawnSimulatedPlayer`→扣物品→登记。失败清理本次新建项。
- `initializeDummies`：读新登记；不存在时迁移旧 `anchors_v1`。为每条恢复区域和模拟玩家，清理带本包标签但无登记的孤儿。
- `reconcileDummies` 每 20 tick：区域缺失/未满入队重建；模拟玩家缺失同名重建，不因暂时找不到而删记录。
- `syncDummySleepExclusion` 每 tick：真实玩家已入睡，或在夜晚/雷雨时准星指向床（准备睡觉）时，把所有已登记假人设为 `GameMode.Spectator`；无人睡且无人准备睡时恢复 `GameMode.Survival`；不改时间、天气或游戏规则。3.0.5 中每 tick 只取一次玩家列表并复用：`isSleeping` 每 tick 检查；床射线空闲时每 2 tick 一次、发现看向床后逐 tick 跟踪；雷雨缓存 20 tick；假人同步用一次遍历建立的名字索引查找，只对模式不一致的假人调用 `setGameMode`。
- `registerViewerItemComponent`：在 startup 注册 `chunkdummy:viewer_use` 自定义物品组件，`onUse`/`onUseOn` 打开查看器；查看器 JSON 不再使用食物与食用动画。
- `deleteDummy`：移除模拟玩家、ticking area、登记；查看器/满员淘汰共用。
- 查看器：`ActionFormData` 普通/传送列表，`ModalFormData` 删除开关。传送优先相邻可站立格，再回退同格。所有玩家可用，无需 OP。
- 诊断 scriptevent 仅 `DEBUG=true` 测试副本存在；发布 `DEBUG=false`。

## 已知限制

- `SimulatedPlayer`、相关模块和 GameTest API 是 **Beta**；世界显示实验标记，游戏更新可能改变行为。需要 `1.26.71`/所列 Beta 版本的实测基线；其他版本须重新验证。
- 模拟玩家是真实游戏内玩家实体，会进入玩家列表，可能影响玩家数量、怪物上限、目标选择等其他真实玩家规则；它没有独立网络客户端/账号，不能让已停止的世界离线运行。排行榜、所有生物 AI 等副作用未逐项验收。
- 3.0.5（沿用 3.0.4 的预切换逻辑）的睡眠排除依赖原版“旁观者不计入睡眠比例”：真实玩家在夜晚/雷雨看向床准备睡觉以及入睡期间，所有假人会切为旁观者，因此该时段假人不再触发附近自然刷怪，也不阻止生物消失；移开视线或所有真实玩家醒来后立即恢复生存模式。单人会很快跳夜，多人若有人长时间躺床而其他人不睡，旁观状态会持续。床交互需要玩家在夜晚/雷雨时把准星指向床方块，且看向床的检测每 2 tick 一次，预切换最坏可能晚约 1 tick；若通过特殊输入方式在完全不看向床的情况下入睡，可能来不及预切换。
- 模拟玩家在生存模式待命，可能被攻击或死亡；其登记/区域仍存在时会对账重建。拆假人请用查看器删除，不要 `/kill`。
- 本机实测单靠模拟玩家不能可靠保持远距区块加载，故仍有不可见后台 ticking area。区域与模拟玩家必须配合；缺区域只加载不刷怪，缺模拟玩家只加载没有真实玩家在场。
- 房主完全退出、客户端被挂起、服务端停服后，任何脚本/模拟玩家/区域都不会继续推进。多人需服务端持续运行。
- 每个区域固定 9×9 且管理器上限 300，远距互不重叠最多约 3 个；近处重叠最多保留 6 个。
- 缺少 RP 时名称/图标异常；只安装旧包或版本引用不匹配会显示 `item.chunkdummy:chunk_dummy` 红色缺失图标。安装完整 3.0.5 并在活跃栏启用 RP，完全重启。
- 升级迁移会删除旧假人盔甲架并替换为模拟玩家；建议保留世界备份。旧版含已废弃的脚本女巫补生逻辑，不应继续使用。
- 物品的美术图标沿用旧像素图，不代表实际放置盔甲架。

## 许可证

本项目采用 [MIT License](LICENSE) 许可发布。可以自由使用、修改和再分发（包括商业用途），再分发时请保留版权声明和许可证声明。软件按“原样”提供，不附带担保。

## 常见问题

**右键没反应/物品红色缺失图标？** 确认 BP/RP 都 3.0.5、RP 在活跃栏、Beta APIs 开启并完全重启。旧 `[1,6,0]/[1,8,0]/[2,0,*]` 引用与新包版本不匹配会缺 RP/脚本。

**为什么假人查看器右键不再有吃东西动作？** 3.0.3 起查看器不再使用 `minecraft:food` 和 `use_animation: "eat"`，而是通过 `chunkdummy:viewer_use` 自定义物品组件的 `onUse`/`onUseOn` 触发，因此不会再播放吃东西动画。详见上方 3.0.3 说明。

**假人不会睡觉，为什么现在玩家能正常跳过夜晚？** 3.0.4 起在真实玩家夜晚/雷雨看向床准备睡觉以及入睡期间，把假人临时切换为旁观者，原版按非旁观玩家计算睡眠比例时自然忽略假人，随后由原版完成跳夜、清天气和唤醒。移开视线或所有真实玩家醒来后假人恢复生存模式。3.0.5 只优化检测频率：夜晚/雷雨且玩家准星看向床才会预切换，空闲时床射线每 2 tick 检测一次、发现后逐 tick 跟踪。注意假人旁观期间不提供附近刷怪所需的玩家在场；若仍出现“如果再有 N 名玩家入睡”的提示，请确认使用的是 3.0.5、玩家在夜晚/雷雨时准星正对床，并留出至少 1 tick 的预切换时间。

**为什么模拟玩家出现了但远处农场不动？** 检查 `DEBUG` 测试读数中的 `chunkLoaded/areaFull`；真实玩家附近需要自己验证。正式包不提供诊断命令。确认世界/服务端运行、版本支持 Beta APIs；若模拟玩家 API 不可用则无稳定替代。

**为什么玩家离开女巫塔仍出怪？** 塔旁模拟玩家仍是真实 `minecraft:player`，且后台区域保持区块 tick；引擎按原版规则生成女巫，脚本没有直接生成女巫。其他农场/需要玩家附近的机制可能因此工作，但本版本只把女巫塔自然生成与生命周期列为验收项。

**为什么删除了还是找不到人/传送错？** 查看器编号是放置顺序；传送列表每个按钮标明实时坐标。只选一个删除时返回索引已按 `.label` 的 `null` 偏移修正；若仍有问题请记录界面值/坐标和版本。

**模拟玩家自己不是能加载区块吗？** 在本次实测的 Windows 1.26.71 客户端上不行：完全无后台区时 `isChunkLoaded=false` 且自然生成停止。3.x 因此保留不可见 ticking area；若未来官方/某服务端行为不同，应以实际 `chunkLoaded` 与机器 tick 结果为准。
