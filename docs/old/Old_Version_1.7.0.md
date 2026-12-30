# ChunkDummy Old_Version_1.7.0

> 这是历史版本说明，不是当前版本。当前3.x说明见 [README.md](../../README.md)。
> 所属大版本最终源码归档：`legacy/ChunkDummy-1.x-source.zip`。

### 1.7.0 — 修复临时区域/未加载导致的误释放，并验证离场仍持续tick

用户反馈“玩家离开后假人好像没工作，怀疑区域不加载”，并提供了一份140MB的真实世界副本供只读检查。该档 `world_behavior_packs.json` 已启用ChunkDummy行为包`[1,6,0]`，`world_resource_packs.json` 已启用资源包`[1,6,0]`；其`DynamicProperties`里`chunkdummy:anchors_v1`恰好登记1个假人：实体id`-128849017352`、区域`chunkdummy__128849017352`、`overworld (-626.5,96,-357.5)`。实体存储中也有对应带铜头盔、命名「区块假人」的盔甲架。不是没开包/没放成。

**1.6的实测与真实缺陷：**

- 把该mcworld副本放进独立测试世界、用官方1.6行为包加仅测试用的`DEBUG=true`：冷启动时旧代码确实恢复`anchors=1, used=81, radius=4`，唯一区域`chunks=81, full=true`。玩家从假人旁跑到`(5000,69,5000)`（5600格外）等9秒，debuginfo仍是同一区域`full=true`、实体可用`@e[tag=chunkdummy_anchor]`找到。此时在假人区域上空生成临时TNT实体，`/testfor @e[type=tnt]`先找到、约7秒后消失（正常引爆），说明区域在玩家远离时仍实际tick实体。切到下界后Overworld的`full=true`和anchors=1也保持，跨维度临时TNT同样能倒计时消失。**所以“只要玩家离开，脚本区域立即停止加载”在副本用1.6无法复现；如果主机完全退出世界，整个服务器不再运行，任何模组都不能让离线存档继续tick。**
- 但旧代码确有会永久弄丢假人的危险设计：`restoreAnchors()`在`createTickingArea`后用一次`findAnchorEntity()`找不到就立即删记录并移区；`reconcileOne()`每20tick只要找不到实体就直接`releaseAnchor()`，不区分区块未加载/临时区域缺失/实体真被拆。临时区域是脚本级临时资源，启动/重载/瞬间未加载时可能短暂缺失，这种竞态会把有效假人误删，且因为`persistAnchors()`写入的是已删除状态，重进也回不来。1.7修改为不把“暂时看不到”当拆除。

**1.7的新生命周期：**

- `reconcileOne()`先检查该锚点的ticking area是否仍存在且`isFullyLoaded`；缺失/未满不再删假人，调用`requestAreaHeal(record)`入生命周期队列。`healAnchorArea()`会移除残留的未完成旧区并用原id按9×9重建；若引擎暂时报错只记日志，后续每20tick继续尝试，记录保留。
- 即使area报告完整，也先读锚点坐标的方块：`getBlock()`返回`undefined`（区块尚未真正可读）就跳过，不累计缺失计数。只有区块可读且连续`MISSING_ENTITY_CONFIRM_CHECKS=5`次（约5秒）找不到实体，才视为假人确实被其他原因移除，释放区域并删除记录。计数器`missingEntityChecks`按稳定areaId保存，找到实体、区域重建或主动删除时清除。
- `restoreAnchors()`遇到`!area.isFullyLoaded`或刚创建完暂时没找到实体时只告警并保留记录，不再立刻删。`afterEvents.entityHitEntity`两tick后的检查传`confirmMissingNow=true`，玩家刚刚攻击且区域可读时若实体已消失立即释放，手动拆假人仍及时。主动查看器删除/满6淘汰逻辑不变。
- 兼容性：动态属性结构仍是`chunkdummy:anchors_v1`，旧1.6记录直接沿用；新脚本不要求用户重新放牌，升级1.7后启动恢复。若有旧版已被误删的记录无法凭空恢复，重新放一个即可。

**1.7.0回归实测（均在提供mcworld的独立副本上）：**

1. 重置副本并设调试版1.7.0，冷启动`debuginfo`：`max=300 used=81 radius=4 anchors=1 restored=true healing=0`；area `chunkdummy__128849017352 chunks=81 full=true dim=minecraft:overworld`；anchor `misses=0`。
2. 用仅DEBUG诊断`chunkdummy:debugdroparea`故意只删运行中的ticking area、保留登记；约5秒后再查，`used=81`、唯一area仍为原标识`chunks=81 full=true`、`anchors=1 healing=0 misses=0`，自动重建成功且假人没丢。
3. 再传送玩家到`(5000,69,5000)`等9秒，状态仍`used=81 anchors=1 full=true misses=0`。在假人区域生成临时TNT，`testfor`先找到，7秒后无匹配（已正常tick并引爆）。
4. 从5600格外`/kill @e[tag=chunkdummy_anchor]`模拟真正被清除，约7秒后`debuginfo`为`used=0 anchors=0 restored=true healing=0`，确认不是永不清理；随后退出副本并删除该测试世界，不动原mcworld和对应用户世界。
5. 正式安装1.7.0 `DEBUG=false`；调试用`debugdroparea`只在DEBUG源分支，release无玩家可用控制命令。

**如何理解“假人有没有工作”：** 它是区块常加载锚点，不是真实玩家。主机/服务器保持运行时，它能让9×9区块在无玩家靠近（甚至玩家在其他维度）时继续加载并tick实体/方块；主机退出、手机锁到后台/系统挂起MC、服务端停服后没有任何脚本能继续推进世界。此外需要真实玩家附近参与的部分生物生成/AFK检测不等同常加载，不能承诺；若目标是离线挂机，需专用服务器或Realms持续运行，玩家本人正常留在别处即可。若升级1.7后仍观察到具体机器不走，应提供“主机是否一直开着、哪个维度/哪种机器/等多久”的信息，而不能仅用玩家数或作物一次没长就断言区域没加载；用debuginfo可区分`used/full/anchors`。
