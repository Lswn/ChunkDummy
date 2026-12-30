# ChunkDummy Old_Version_2.0.0

> 这是历史版本说明，不是当前版本。当前3.x说明见 [README.md](../../README.md)。
> 所属大版本最终源码归档：`legacy/ChunkDummy-2.x-source.zip`。

### 2.0.0 — 用官方SimulatedPlayer提供真实玩家，不再假造女巫生成

**为什么废弃1.8的补生：** 1.8用脚本定时执行`spawnEntity("minecraft:witch",...)`，虽然能让塔里有女巫，但这是绕过原版规则的补偿，用户明确认为“补生是非常差的做法”。1.8的所有补生函数、女巫生成点学习、定时器、`chunkdummy:witch_spots_v1`数据在2.0源码中**全部删除**；2.0不再直接生成任何女巫，掉落/击杀/自然生成条件仍由原版女巫塔自身机制决定。

**参考的现有实现和官方接口（2026-12-31查阅）：**

- 官方`@minecraft/server-gametest`的[`SimulatedPlayer`](https://learn.microsoft.com/minecraft/creator/scriptapi/minecraft/server-gametest/simulatedplayer)与`spawnSimulatedPlayer(location, name, gameMode)`。它是官方模拟玩家，继承/表现为真实`Player`；它并非自定义怪物，也不是给盔甲架加tag。普通世界中必须让世界开启**Beta APIs**并使用Beta依赖，不能用稳定版模块直接得到。
- [ForestOfLight/Canopy](https://github.com/ForestOfLight/Canopy) v1.6.4（MIT，适用于MC26.70，实测所用基岩版为1.26.71）。重点查看其`Canopy[BP]/manifest.json`、`scripts/src/classes/simplayer/Understudy.js`和`Understudies.js`：它导入`spawnSimulatedPlayer`、使用`2.13.0-beta`server、`2.5.0-beta`server-ui、`1.0.0-beta`gametest，以`instanceof SimulatedPlayer`识别模拟玩家，并在移除前保存名字。Canopy README明确要求打开Beta APIs实验玩法。
- [ForestOfLight/Understudy](https://github.com/ForestOfLight/Understudy)是Canopy的模拟玩家扩展，旧README记录`/simplayer:join/leave/rejoin`等命令与`simplayerRejoining/noSimplayerSaving`规则；README说明自MC26.40起已并入Canopy。它证明“生成后保持在线接近玩家/控制其位置”的路线可行，但2.0只采用官方API和独立的最小生命周期实现，没有把几百KB的Canopy整体装进ChunkDummy，也没有依赖它的命令/规则。
- 先做了独立最小探针：在临时实验档里让真实主玩家留在家，`spawnSimulatedPlayer`放在女巫塔，关闭全部ChunkDummy补生后再测。引擎自然生成女巫的累计事件3→5（约30秒），位置仍是塔底固定点；`world.getAllPlayers()`列出真实玩家和模拟玩家两者，`typeId`都为`minecraft:player`。移除模拟玩家后它从玩家列表消失。由此确认路线成立后才把它整合进2.0。

**2.0的实现：**

- BP manifest升级到`[2,0,0]`，声明`@minecraft/server 2.13.0-beta`、`@minecraft/server-ui 2.5.0-beta`、`@minecraft/server-gametest 1.0.0-beta`；RP及双边依赖也统一`[2,0,0]`。创建前必须开启世界Beta APIs。
- `createAnchor()`仍先创建原版盔甲架、装备铜头盔、创建9×9 ticking area；提交登记后调用`ensureSimulatedPlayer(record)`。后者用`spawnSimulatedPlayer({x,y,z,dimension}, "CD_<实体数字>", GameMode.Survival)`在同维度同位置生成真实玩家，给它`chunkdummy_simplayer`内部标签，显示名「区块假人·模拟玩家」，把稳定名字保存为anchor记录的第7个可选字段`simName`。旧1.x的6字段记录完全兼容。
- `restoreAnchors()`恢复旧假人后逐个`refreshSimulatedPlayers()`；启动重进时若配套模拟玩家没有被引擎保留，就重新生成一个。每20tick对账时，只要盔甲架锚点仍有效而配套模拟玩家缺失，就自动重建；这不是补生女巫，重建的是`minecraft:player`模拟玩家。`removeSimulatedPlayer()`仅在拆假人/查看器删除/满员淘汰时释放对应模拟玩家；启动时还会清理带本包标签但没有anchor对应的孤儿模拟玩家。
- 修了一个实际生命周期细节：`SimulatedPlayer.remove()`之后原句柄的`.name`不可再读，因此移除日志/提示必须先捕获名字。自动恢复测试中第一次曾出现“已移除但日志报错”，修正后实机显示正常移除、重新加入、`simRemovals`与`simSpawns`正确增加。
- 主机/服务器仍须保持运行；模拟玩家是游戏内实体，不是网络客户端，不会让彻底退出的存档离线推进。它会进入玩家列表，可能影响玩家数量、怪物上限、睡觉比例等“真实玩家在场”规则；这些副作用正是它被视为真玩家的原因，目前重点验收自然刷怪/生命周期/重载，没有把睡觉百分比等所有玩家规则列为保证。生存模式模拟玩家可被攻击/死亡，锚点仍在时会自动重建；如目标环境不喜欢可见的第二玩家，请自行评估，不能关闭API后又期待相同效果。

**1.x备份与升级：**

- 在改2.0前已完整备份整个旧源码、双语说明和最终`ChunkDummy-1.8.0.mcaddon`。1.x最终源码（1.8.0，包含1.5/1.6的UI多选、1.7的区域自愈和1.8已被废弃的脚本补生）现归档于[ChunkDummy-1.x-source.zip](../../legacy/ChunkDummy-1.x-source.zip)，供回退与审计；**2.0不包含任何1.8补生代码或女巫生成点数据**。
- 2.0与1.x同UUID，不能在同一世界同时启用两版；安装新版会替代旧包。既存2.0之前的原档需要先把ChunkDummy BP/RP引用改为当前版本`[2,0,1]`并开启Beta APIs；本次交付的原档已代做。仍在用旧版的世界若没有开启Beta APIs，不能直接切到2.0的Beta依赖。

**2.0实机验证（只在临时实验副本用`DEBUG=true`读数；交付包与本地安装最终为`DEBUG=false`）：**

1. 原档最终1.8工作状态中保留基地`(-626.5,96,-357.5)`和女巫塔`(373.5,100,2150.5)`两个假人。加载2.0后自动出现两个模拟玩家`CD_128849017352`、`CD_133143986155`，游戏聊天显示它们加入；debuginfo：`max=300 used=162 anchors=2 restored=true healing=0 sims=2 simSpawns=2 simFailures=0 simRemovals=0`，两区各`chunks=81 full=true`，两个模拟玩家均为`type=minecraft:player`，真实玩家仍在基地`(-637.5,64,-349.5)`。约30秒后引擎自然生成事件从3增至8，最近位置`(370.7,66.0,2148.0)`；期间没有任何`offline/spots`或脚本女巫生成逻辑。
2. 运行中仅移除基地假人的配套模拟玩家：5秒内同名的`minecraft:player`自动重新加入，`sims=2`、`simSpawns`3、`simRemovals=1`。该测试证明模拟玩家生命周期跟随anchor，而非一次性摆拍。
3. 仅敲掉基地盔甲架：约7秒后`used=81 anchors=1 sims=1 simRemovals=2`，基地模拟玩家和区域一起移除；塔旁区域、塔旁模拟玩家仍在，引擎自然生成计数继续从4增至5。这是删除/淘汰路径释放配套模拟玩家的实证。
4. 在基地新放一个2.0假人（DEBUG放置入口走与物品放置相同的`createAnchor`）：聊天出现新`CD_141783920709`加入及“已放置…与官方模拟玩家”，状态`anchors=2 used=162 sims=2 simSpawns=4`，新区域`chunks=81 full=true`，新模拟玩家类型`minecraft:player`。退出重开同一测试档，仍恰好2个模拟玩家，无重复累积；聊天再次出现对应名字加入。
5. 最终把当前原档的1.8基线做成干净2.0候选：保留基地＋塔两个anchor、保留原UI包声明，把BP/RP引用改`[2,0,0]`，`level.dat.experiments.gametest=1`，并从LevelDB动态属性删除旧`chunkdummy:witch_spots_v1`。候选在基岩版1.26.71成功启动，聊天显示两个`CD_...`模拟玩家加入；`anchors=2 used=162`、两区均`full=true`、`sims=2 simSpawns=2 simFailures=0 simRemovals=0`、真实玩家在基地时`witchSpawns=4`且最近生成仍在塔底；30秒后`witchSpawns=8`、模拟玩家仍为2。之后正式安装`DEBUG=false`并清理测试世界。

**本次最终原档：** `140,001,837`字节，SHA-256 `dc36e0b3f96a51e597a4b5a3946e7e2f838d5070c87566608e8917239680ceba`，世界显示「实验」是Beta APIs所需。最后写的仍是原路径，原始未改存档仍在`Minecraft-Backups/Original-我的世界2-pre-witch-fix-2026-12-31_002346.mcworld`（哈希`0532921e...019975`）。
