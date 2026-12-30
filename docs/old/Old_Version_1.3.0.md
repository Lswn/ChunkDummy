# ChunkDummy Old_Version_1.3.0

> 这是历史版本说明，不是当前版本。当前3.x说明见 [README.md](../../README.md)。
> 所属大版本最终源码归档：`legacy/ChunkDummy-1.x-source.zip`。

### 1.3.0 — 固定保留最新6个，自动淘汰最早

用户要求放超过6个时清除最早、只留6个。选用 `Map` 插入顺序作为放置顺序（持久JSON数组也按该顺序写）。登记记录为 `[entityId,areaId,dim,x,y,z]`，新放置追加队尾；满载时从队首删除实体、ticking area、记录。旧存档若有10个，启动恢复后 `trimAnchorsToLimit()` 裁到最新6个。若区块硬上限在释放最老后仍不够，会继续向更老释放直到新区域创建成功；这可能是6个以下，不隐瞒。实测调试：10→6，再放第7个，最早id `-47244640206` 被移除，新id `-60129542124` 加入，其余5个不变，anchors=6、used=90/300，6条区域full=true。
