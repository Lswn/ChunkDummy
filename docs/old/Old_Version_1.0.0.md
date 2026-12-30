# ChunkDummy Old_Version_1.0.0

> 这是历史版本说明，不是当前版本。当前3.x说明见 [README.md](../../README.md)。
> 所属大版本最终源码归档：`legacy/ChunkDummy-1.x-source.zip`。

### 1.0.0 — 从“假人挂机”需求到官方 ticking area

用户想要一个基岩版假人式常加载物品：合成需求像盔甲架，模型是盔甲架戴铜头盔。基岩 Add-on 不能创建一个真实联网玩家；但 `world.tickingAreaManager`（`@minecraft/server` 2.8.0 已提供）允许行为包创建**真实持续加载并tick的区块区域**。因此定位为“假人外观的区块锚点”，而不是伪造玩家账号；明确不承诺玩家计数、玩家专属AFK检测。

最初采用真实原版盔甲架，方便直接拥有展示框式的假人外观。用 `@minecraft/server` 脚本装备时发现本机版本 `entity.getComponent('minecraft:equippable')` 对生成的盔甲架返回空；保留组件优先路径，并加 `entity.runCommand('replaceitem entity @s slot.armor.head 0 minecraft:copper_helmet 1')` 回退。实测回退把铜头盔正确戴在盔甲架上。用户后来说明不一定要真盔甲架、可扒展示框/模型；实际保留原版盔甲架配铜盔更原生，也不存在资源包模型 UV 兼容风险。

物品没有原生“被使用时只触发脚本”的简单通用入口。尝试过 `minecraft:entity_placer` 企图让物品可右键，但该组件在此自定义物品上令物品取用/定义异常；回退为稳定可用的“食物触发、脚本取消”。物品有短暂 `food`（营养1、饱和度0.1、`can_always_eat:true`）、`use_duration:0.1`、`use_animation:eat`，`world.beforeEvents.itemUse` 取消原版进食并执行我们自己的放置/查看逻辑。因此发布版不能随手删食物/使用组件，否则右键触发会失效；玩家不会真的恢复饥饿值或被消耗查看器。

首版每假人半径3（7×7=49区块），最多看似6个，在用户实存有10个集中假人时管理器unique统计仅49/90，说明重叠ticking areas不按朴素相加；文档提及重叠计数与实测有差异，实现以运行时 `hasCapacity` 和实际 `chunkCount` 为准，并在文案中记录。
