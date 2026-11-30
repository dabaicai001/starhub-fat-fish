# 大肥鱼

侧边栏底部的一条大肥鱼，常驻显示**当前模型厂家**的余额：OpenCode Go 的三档百分比，或 DeepSeek 的钱包金额。
点一下在挂件内部展开细节，不跳转页面。

## 显示什么

| 当前模型 | 数据 | 形态 |
|---|---|---|
| `opencode-go` / `opencode` | `GET /inference/go/v1/usage` | 5 小时、本周、本月三档百分比；环内与摘要都是「剩余」，展开行里另写已用与重置倒计时 |
| `deepseek` / `deepseek-account` | `GET /user/balance` | 按币种的钱包金额（`balance_infos[]`），附「赠送 / 充值」备注 |
| 其它厂家 | — | 水母伙伴 + 「当前模型没有可查的余额」 |

摘要颜色随余量变化：充足为厂家主色，低于 15% 转橙，用尽转红；侧边栏收起时退成头像 + 状态圆点。

## Key 从哪来

优先级从高到低：

1. 插件设置里填的 Key；
2. DSH 凭据库里的 `DEEPSEEK_API_KEY` / `OPENCODE_API_KEY`（`ctx.credentials.resolve`）；
3. 进程环境变量。

所以在 DSH 里已经配好 DeepSeek 模型的情况下，挂件开箱就会显示 DeepSeek 余额；
OpenCode Go 需要一把个人 Key，可在展开的挂件里或设置页填入。

## 配置

**设置 → 大肥鱼**：

- **OpenCode API Key**：`opencode.ai/console` 的个人 Key（Go / Go Plus / Go Teams 成员都可用）。
- **OpenCode API 地址**：默认 `https://opencode.ai`。
- **DeepSeek API Key**：留空则复用 DSH 凭据或环境变量。
- **DeepSeek API 地址**：默认 `https://api.deepseek.com`。
- **缓存秒数**：两次真实请求之间的最小间隔，默认 120 秒。

Key 只存在本机 profile 的插件配置 / DSH 凭据库里；浏览器通过 `/api/starhub-fat-fish/*` 只拿到余额数字。

## 扩展

- 浏览器面 `ctx.fatFishPets.register({ id, providers, avatar | render, accent })`：为别的厂家提供头像与配色。
- 宿主面 `registerBalanceSource({ id, providers, ready, fetch })`：提供读数，`meters` 支持百分比（`kind: 'percent'`）与金额（`kind: 'amount'`）两种。

同 `id` 自动配对；没有角色的厂家落到水母伙伴。

## 限制

- 只内置 OpenCode Go 与 DeepSeek 两家；其余厂家需按上面的扩展点接入。
- DeepSeek 余额是金额，没有百分比进度；只有 OpenCode Go 提供三档窗口。
- 不写入会话记录，也不产生模型可见内容。

## 素材授权

角色图片（大肥鱼 / 鲸鱼娘）来自社区二创，按 CC BY-NC-SA 4.0 使用；出处与署名见仓库根目录的
[ASSETS-LICENSE.md](../ASSETS-LICENSE.md)。代码为 MIT。
