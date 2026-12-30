# ChunkDummy Old_Version_1.6.0

> 这是历史版本说明，不是当前版本。当前3.x说明见 [README.md](../../README.md)。
> 所属大版本最终源码归档：`legacy/ChunkDummy-1.x-source.zip`。

### 1.6.0 — 用 ModalFormData 原生开关消除逐项闪烁

根据1.5.0的用户反馈，改用同一`@minecraft/server-ui`库的`ModalFormData`：`.label`显示操作说明，`.toggle(标签,{defaultValue:false})`为每个假人生成原生开关控件，`.submitButton("删除所选")`提交。开关的切换完全在已打开客户端表单内完成，不触发脚本重绘；点多少次都保持同一窗口，选齐后只按一次删除，才进入脚本的异步回调。`ModalFormData`是提交式表单：不能在客户端动态修改标签/按钮文字，所以移除了旧版的`（n）`实时计数和单独「取消删除」按钮；确认按钮固定文字，取消用X或Esc回普通列表。表单控件顺序与records一致，`response.formValues[index]===true`即选中；空选择只红字提示不执行，成功后同样自动`mode="view"`。

实测六项开关连续操作：Tab聚焦假人1，Enter拨到右/开启；按↓聚焦假人2时假人1仍保持开启；再按Enter假人2也开启；继续↓到绿色「删除所选」按Enter，3.5秒后自动回普通列表显示已删除2个并剩4个重编号1~4。Esc取消后数量保持4；空选提交时红字提示无删除、数量仍4。该版用于验证的六项里，原用户真实假人排在第1、临时调试假人排2~6，删除的正是1、2；测试后已回滚备份。
