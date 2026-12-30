# ChunkDummy Old_Version_2.0.1

> 这是历史版本说明，不是当前版本。当前3.x说明见 [README.md](../../README.md)。
> 所属大版本最终源码归档：`legacy/ChunkDummy-2.x-source.zip`。

### 2.0.1 — 修复多候选时只勾一个删错/删不掉的表单错位

**用户反馈：** 查看器有多个候选假人时，只勾一个会删除失败。该问题在1.x就存在，因为2.0沿用了相同的删除表单取值；不是2.0的SimulatedPlayer改动引起。

**实机定位（2.0.0、两个候选、真实键盘操作）：**

- 删除表单先用`ModalFormData.label(...)`放说明，再给每个假人加一个`.toggle(...)`。实际返回`response.formValues`时，每个label也会占一个`null`。
- 只打开第1个假人的开关并提交，返回`[null,true,false]`。旧代码从索引0开始对应两个假人，于是把索引1的`true`错误映射给第2个假人：表面上显示“已删除1个”，实际删错对象——实机只选基地假人，留下的却是基地假人，塔旁假人被删。
- 只打开第2个的开关，返回`[null,false,true]`；旧代码只看索引0、1即`null,false`，因此`targets.length===0`，回到普通列表并红字“没有勾选任何假人，未执行删除”。这就是用户看到的“只选一个就失败”。
- 之前只覆盖“同时打开所有/多个开关”的测试：`[null,true,true]`映射到前两项恰好都为真，掩盖了整体右移一位的错误。

**2.0.1修复：**

- label占用的槽位数由`values.length - records.length`得到；只把最后的`records.length`个值当开关：`toggleOffset = values.length - records.length; toggles = values.slice(toggleOffset); targets = records.filter((_,i)=>toggles[i]===true)`。
- 若返回值数量比开关还少，安全返回普通列表、红字提示并保留全部假人，不猜测、不删除。`DEBUG=true`时会额外输出原始`values`、`offset`和截取后的`toggles`，便于回归；发行包`DEBUG=false`无此消息。

**2.0.1真实键盘回归（均在独立实验副本，2个候选）：**

1. 只勾第1个：原始`[null,true,false]`→`offset=1`→`[true,false]`；显示已删除1个，剩下的是原第2个（女巫塔`373.5,100,2150.5`）。修复前同一操作留下的却是原第1个。
2. 临时新增一个假人凑成两项，只勾第2个：原始`[null,false,true]`→`offset=1`→`[false,true]`；显示已删除1个，剩下的是原第1个。修复前此项会报“没有勾选任何假人”。
3. 一个都不勾：`[null,false,false]`→`[false,false]`；红字提示，不删除，剩余仍2个。
4. 两个都勾：`[null,true,true]`→`[true,true]`；显示已删除2个，当前0个。随后`debuginfo`为`max=300 used=0 anchors=0 sims=0 simRemovals=4 simFailures=0`，两个假人、两个区域和两个配套模拟玩家全部正确释放。

原档只把BP/RP引用从`[2,0,0]`升到`[2,0,1]`，其余79个世界/数据库条目逐一哈希比对未变；最终`140,001,827`字节，SHA-256 `077f541d67d74a274d756507f08a0b3f6aefd2479e8678d859b6fd11289126a8`。本地安装为2.0.1`DEBUG=false`。
