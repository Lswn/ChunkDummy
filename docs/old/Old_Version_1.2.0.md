# ChunkDummy Old_Version_1.2.0

> 这是历史版本说明，不是当前版本。当前3.x说明见 [README.md](../../README.md)。
> 所属大版本最终源码归档：`legacy/ChunkDummy-1.x-source.zip`。

### 1.2.0 — 删除游戏内接口，固定9×9

彻底删掉上述命令/设置状态机和相关import，只保留源码开发者常量 `const RADIUS_CHUNKS = 4;`（固定9×9）。旧 `chunkdummy:settings_v1` 不再读取。这个教训是：需求里的“接口”可能指开发维护面而非玩家UI，应先澄清；README和最终API以1.2.0后的没有玩家配置命令为准。
