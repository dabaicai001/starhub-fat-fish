# Changelog`n`n## [0.4.2] - 2026-12-01`n`n### 变更`n`n- 挂件摘要改为「来源声明的主窗口」：OpenCode Go 显示 **5 小时**额度，MiniMax 显示区间窗口，不再被更紧的周/月窗口顶掉。`n- 摘要颜色仍取最紧的窗口（周额度用尽也会转橙/红），避免把长窗口的风险藏起来。`n- `ProviderBalance` 新增 `primaryMeterId`。`n`n## [0.4.1] - 2026-12-01`n`n### 修复`n`n- 重启 DeepSeek Harness 后挂件提示「还没喂我 API Key」：冷启动时插件比凭据服务先激活，插件只在 apply 时读了一次 Key，读到空之后再也不重试。现在每次读取快照都会重新解析共享凭据（`sources` 总是刷新，`balances` 带 2 秒节流，显式刷新可绕过），Key 迟到时会自动失效旧缓存并立即显示余额。`n`n## [0.4.0] - 2026-11-30`n`n### 新增`n`n- **MiniMax** 余额源：`GET /v1/api/openplatform/coding_plan/remains`，显示 5 小时与每周两档百分比（订阅配额），复用 `MINIMAX_CN_API_KEY`。`n- **Kimi / Moonshot** 余额源：`GET /v1/users/me/balance`，显示钱包金额。`n- **OpenRouter** 余额源：`GET /api/v1/credits`，显示剩余 credits 金额（总额 − 已用）。`n- 设置页新增三个可选 Key，留空自动复用 DSH 凭据。`n- `BalanceSource` 新增 `keySource()`，由各来源自报 Key 是从设置还是凭据库来的。`n`n## [0.3.1] - 2026-11-30`n`n### 修复`n`n- 展开挂件时，另一家未配置的余额源会以红字「还没配置 API Key」出现。未配置属于正常状态，现在不再当错误显示；只显示当前可见来源的真实失败（401、网络等）。`n`n## [0.3.0] - 2026-11-30`n`n### 修复`n`n- 设置页点「大肥鱼」白屏、侧边栏挂件不显示：locale 服务的 `subscribe`/`getSnapshot` 是原型方法，直接交给 `useSyncExternalStore` 会丢 `this`，渲染即抛错。改为闭包调用（`listener => locale.subscribe(listener)`）。`n- 两个可见入口都套上错误边界：以后真崩了会显示错误卡片，而不是整块空白。`n`n### 变更`n`n- 按 DSH `0.2.2-rc.5`（当前最新）重新编译，`engines.dsh` 升到 `>=0.2.2-rc.5`。`n`n## [0.2.2] - 2026-11-30`n`n### 新增`n`n- 当前模型没有可查余额时，挂件回退显示其他已就绪来源（例如 OpenCode Go），并在展开区标注「当前模型没有余额，显示 X」。`n`n## [0.2.1] - 2026-11-30`n`n### 修复`n`n- OpenCode 的 Key 现在优先复用凭据库里的 `OPENCODE_GO_API_KEY`（与桌面挂件生态同名），`OPENCODE_API_KEY` 作为备选。`n- 用量端点优先 `GET /zen/go/v1/usage`（桌面挂件实测路径），404 时回退到文档里的 `/inference/go/v1/usage`。`n- 设置页说明 DeepSeek 账号登录没有余额接口，需要 sk- Key。`n`n## [0.2.0] - 2026-11-30`n`n### 变更`n`n- 形态改为**侧边栏底部常驻挂件**：头像 + 当前厂家 + 余额摘要，点开在原地展开，不再占一个主面板页面。`n- 新增 **DeepSeek 钱包**来源：`GET /user/balance`，按币种显示金额与赠送/充值备注。`n- 额度模型升级为「百分比窗口」与「金额钱包」两种 meter，扩展点同步开放。`n- Key 自动复用：插件设置 → DSH 凭据库（`DEEPSEEK_API_KEY` / `OPENCODE_API_KEY`）→ 环境变量，设置页可留空。`n- 角色换成社区「大肥鱼 / 鲸鱼娘」立绘（CC BY-NC-SA 4.0），插件图标同步为她的头像。`n- 摘要配色随余量变化，收起态退为头像 + 状态圆点。

## [0.1.1] - 2026-11-30

### 改进

- 额度环内明确显示剩余百分比，卡片再补一行「已用 N%」。
- 重置倒计时改成「3 小时后重置」，不再折行；卡片标题与状态徽章同一行。
- 额度紧张时整体配色转橙、用尽时转红，与大肥鱼的表情一致。

## [0.1.0] - 2026-11-30

### 新增

- 侧边栏「大肥鱼」入口与「大肥鱼 · 模型余额」主面板。
- OpenCode Go 三档额度（5 小时 / 本周 / 本月）环形读数、状态徽章与重置倒计时。
- 跟随当前会话模型切换：Go 模型显示额度，别的厂家显示打瞌睡的伙伴与切回提示。
- 设置页：OpenCode API Key、API 地址、缓存秒数。
- 可扩展注册点：浏览器面 `ctx.fatFishPets`，宿主面 `registerBalanceSource()`，未匹配厂家回落到水母伙伴。
