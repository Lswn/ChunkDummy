# ChunkDummy Old_Version_1.4.0

> 这是历史版本说明，不是当前版本。当前3.x说明见 [README.md](../../README.md)。
> 所属大版本最终源码归档：`legacy/ChunkDummy-1.x-source.zip`。

### 1.4.0 — 假人查看器（任意木板）与界面纠偏

用户要新增查看器：任意木板合成，右键查看假人数与坐标，模型是展示框内放戴铜头盔的假人，仅借模型不做展示框功能。实现为新物品 `chunkdummy:dummy_viewer`，资源包程序生成64×64像素木框假人图标（`make_chunkdummy_icon.py`），无序单格配方使用 `tag: minecraft:planks` 接受各木板。它复用与假人完全相同的右键触发组件但**不消耗**。

第一轮将列表发到聊天，用户纠正“像木牌传送一样单独开列表展示”。改用 `@minecraft/server-ui` 的 `ActionFormData`，单独窗口标题「区块假人查看器」，正文总数+逐行`序号.假人序号（x,y,z）`；编号顺序=淘汰顺序，坐标取实时实体位置，最多一位小数。最终普通模式加「删除假人」「关闭」按钮。

另修本地化：资源包最初只写 `item.chunkdummy:chunk_dummy.name`，游戏实际请求无`.name`的`item.chunkdummy:chunk_dummy`，于是显示原始键。后来同时写无后缀和`.name`两个键，把中文名固定为「区块假人」；查看器同名加两键「区块假人查看器」。材质/名称改动需要彻底重启客户端刷新缓存。
