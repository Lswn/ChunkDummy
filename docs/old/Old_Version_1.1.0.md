# ChunkDummy Old_Version_1.1.0

> 这是历史版本说明，不是当前版本。当前3.x说明见 [README.md](../../README.md)。
> 所属大版本最终源码归档：`legacy/ChunkDummy-1.x-source.zip`。

### 1.1.0 — 可调接口的一次尝试

用户问7×7够不够，希望留接口方便以后改。于是尝试加 `/chunkdummy:status` 与OP用 `/chunkdummy:setradius 0~8`，设置存 `chunkdummy:settings_v1`，改半径时移除并按新尺寸重建所有区域，放不下则拒绝/回滚；状态命令显示半径、tile占用等。这是**中间版本**，最终被用户明确否决：接口本意是方便开发者改，不是给玩家增加管理菜单。
