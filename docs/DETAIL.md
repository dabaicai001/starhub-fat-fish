# 大肥鱼

侧边栏底部的一条大肥鱼，常驻显示**当前模型厂家**的余额：OpenCode Go / MiniMax 的订阅配额，或 DeepSeek / Kimi / OpenRouter 的钱包金额。
点一下在挂件内部展开细节，不跳转页面。

## 显示什么

| 当前模型 | 数据 | 形态 |
|---|---|---|
| `opencode-go` / `opencode` | `GET /zen/go/v1/usage`（404 后回退 `/inference/go/v1/usage`） | 5 小时、本周、本月三档百分比；摘要优先 5 小时窗口 |
| `deepseek` / `deepseek-account` | `GET /user/balance` | 按币种的钱包金额（`balance_infos[]`），附「赠送 / 充值」备注 |
| `minimax-cn` / `minimax` / `minimax-intl` | `GET /v1/api/openplatform/coding_plan/remains` | 5 小时与每周两档百分比 |
| `moonshot` / `moonshot-intl` / `kimi` / `kimi-coding` | `GET /v1/users/me/balance` | 钱包金额（CNY） |
| `openrouter` | `GET /api/v1/credits` | credits 剩余金额（USD，总额 − 已用） |
| 其它厂家 | — | 水母伙伴 + 「当前模型没有可查的余额」；有已就绪来源时回退显示它 |

摘要颜色随余量变化：充足为厂家主色，低于 15% 转橙，用尽转红；侧边栏收起时退成头像 + 状态圆点。

## Key 从哪来

优先级从高到低：

1. 插件设置里填的 Key；
2. DSH 凭据库（`ctx.credentials.resolve`），如 `OPENCODE_GO_API_KEY` / `OPENCODE_API_KEY`、`DEEPSEEK_API_KEY`、`MINIMAX_CN_API_KEY` / `MINIMAX_API_KEY`、`MOONSHOT_API_KEY` / `KIMI_CODING_KEY`、`OPENROUTER_API_KEY`；
3. 进程环境变量。

所以在 DSH 里已经配好 DeepSeek 模型的情况下，挂件开箱就会显示 DeepSeek 余额；
OpenCode Go 需要一把个人 Key，可在展开的挂件里或设置页填入。
已保存的插件级 Key 不回显，每个 Key 旁有「清除已存 Key」，清除后恢复复用 DSH 凭据。插件设置里的
Key 只用于查余额，不会修改 DSH 模型调用所用的凭据；模型 Key 要到 DSH 的 Models 页修改。

## 配置

**设置 → 大肥鱼**：

- **OpenCode API Key**：`opencode.ai/console` 的个人 Key（Go / Go Plus / Go Teams 成员都可用）。
- **OpenCode API 地址**：默认 `https://opencode.ai`。
- **DeepSeek API Key**：留空则复用 DSH 凭据或环境变量。
- **DeepSeek API 地址**：默认 `https://api.deepseek.com`。
- **缓存秒数**：两次真实请求之间的最小间隔，默认 120 秒。

Key 只存在本机 profile 的插件配置 / DSH 凭据库里；Key 字段按 secret 脱敏、设置快照不回显，浏览器通过
`/api/starhub-fat-fish/*` 只拿到余额数字。换 Key 或地址后缓存按输入指纹自动失效，单个来源 15 秒超时。

## 扩展

- 浏览器面 `ctx.fatFishPets.register({ id, providers, avatar | render, accent })`：为别的厂家提供头像与配色。
- 宿主面 `registerBalanceSource({ id, providers, ready, fetch })`：提供读数，`meters` 支持百分比（`kind: 'percent'`）与金额（`kind: 'amount'`）两种。

同 `id` 自动配对；没有角色的厂家落到水母伙伴。

## 限制

- 内置 OpenCode Go、DeepSeek、MiniMax、Kimi / Moonshot、OpenRouter 五家；其余厂家需按上面的扩展点接入。
- DeepSeek 等钱包类来源是金额，没有百分比进度；只有 OpenCode Go 提供三档窗口，MiniMax 提供两档窗口。
- 不写入会话记录，也不产生模型可见内容。

## 素材授权

角色图片（大肥鱼 / 鲸鱼娘）来自社区二创，按 CC BY-NC-SA 4.0 使用；出处与署名见仓库根目录的
[ASSETS-LICENSE.md](../ASSETS-LICENSE.md)。代码为 MIT。
