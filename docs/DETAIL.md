# 大肥鱼

一条住在侧边栏里的大肥鱼，替你看 **OpenCode Go** 套餐还剩多少额度。

## 它显示什么

面板按 OpenCode 官方的用量端点（`GET /inference/go/v1/usage`）画出三个环：

| 环 | 含义 |
|---|---|
| 5 小时 | Go 的滚动 5 小时窗口（月额度的 20%） |
| 本周 | 每周额度（月额度的 50%），每周一 00:00 UTC 重置 |
| 本月 | 当月额度，随计费周期重置 |

每个环中间的数字是**剩余**百分比（`100 - 官方 percent`），下面跟着重置倒计时；颜色随剩余量从青绿转
橙再转红。额度用完时环与徽章变成告警色。

## 跟着模型换伙伴

面板读取当前会话的模型选择（`modelSelection` 投影的 `next`，回退到最近一次实际使用的模型）：

- 当前模型属于 OpenCode Go：大肥鱼醒着，显示三档额度。
- 当前是别的厂家：大肥鱼打瞌睡，并提示可以切回 Go，或点「仍要查看 Go 额度」。
- 还没有模型选择：显示「还没有选择模型」。

## 配置

**设置 → 大肥鱼**：

- **OpenCode API Key**：在 `opencode.ai/console` 复制的个人 Key。Go、Go Plus、Go Teams 成员都能用。
- **API 地址**：默认 `https://opencode.ai`，走代理或自建网关时再改。
- **缓存秒数**：两次真实请求之间的最小间隔，默认 120 秒。

Key 只保存在本机 profile 的插件配置里。浏览器半通过 Host 的 `connection` RPC 通道取值，读不到 Key 本身。

## 扩展：给别的厂家加伙伴

插件内置两层注册点，别的插件可以加自己的角色与余额来源：

1. **浏览器面** `ctx.fatFishPets.register({ id, name, providers, accent, accentSoft, render })`：
   当前模型命中 `providers` 时，面板换成你的角色与配色。
2. **宿主面** `registerBalanceSource({ id, providerName, providers, ready, fetch })`：
   同 `id` 的读数会交给同 `id` 的角色渲染。

没有角色认领的厂家会落到中性的水母伙伴，面板照样能显示额度。

## 限制

- 只实现 OpenCode Go；其他厂家需要按上面的扩展点接入。
- 读数来自官方端点，OpenCode 调整限额时面板会跟着变，但不会替你解释原因。
- 不写入会话记录，也不产生模型可见内容。
