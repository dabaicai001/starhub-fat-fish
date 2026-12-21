# 大肥鱼 · Fat Fish

[![CI](https://github.com/dabaicai001/starhub-fat-fish/actions/workflows/ci.yml/badge.svg)](https://github.com/dabaicai001/starhub-fat-fish/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/dabaicai001/starhub-fat-fish)](https://github.com/dabaicai001/starhub-fat-fish/releases)

侧边栏底部的一条大肥鱼，替你看当前模型厂家的余额：**OpenCode Go / MiniMax** 的订阅配额、
**DeepSeek / Kimi / OpenRouter** 的钱包金额，换模型就自动换数据源。点一下在侧边栏里展开，不跳页面。

![大肥鱼侧边栏挂件](docs/preview.png)

## 它做什么

| 位置 | 行为 |
|---|---|
| 侧边栏底部 | 头像 + 当前厂家 + 余额摘要（Go 是剩余百分比，DeepSeek 是金额）+ 三档细条 |
| 点一下 | 在挂件内部展开：每档进度、重置倒计时、刷新；未配置时直接填 Key |
| 侧边栏收起 | 退成头像 + 状态小圆点（绿 / 橙 / 红） |
| 设置 → 大肥鱼 | OpenCode / DeepSeek 两个 Key、API 地址、缓存秒数 |

## 支持哪些厂家

| 厂家 | 端点 | 展示形态 |
|---|---|---|
| **OpenCode Go** | `GET /zen/go/v1/usage` | 5 小时 / 本周 / 本月 三档**百分比** |
| **DeepSeek** | `GET /user/balance` | 钱包**金额**（`balance_infos[]` 按币种） |
| **MiniMax**（含国内 / 国际） | `GET /v1/api/openplatform/coding_plan/remains` | 5 小时 / 每周 两档**百分比**（订阅配额） |
| **Kimi / Moonshot** | `GET /v1/users/me/balance` | 钱包**金额**（CNY） |
| **OpenRouter** | `GET /api/v1/credits` | credits 剩余**金额**（USD，总额 − 已用） |

新增一家的成本很低：一个 `BalanceSource`（怎么取数）+ 一个 `PetCharacter`（怎么画），见下面的扩展点。

暂时没有余额接口、因此**不打算适配**的：OpenAI、Anthropic、Gemini、xAI、Groq、Mistral、Together、Fireworks、
硅基流动（官方已下线余额接口）、火山方舟（余额属 AK/SK 签名的 OpenAPI）。这些只能探活或本地估算。

## Key 不用再粘一遍

插件按这个顺序找 Key，前一个为空才看下一个：

1. 插件设置里填的（优先级最高，可覆盖）；
2. DSH 自己的凭据库（`ctx.credentials.resolve`）：
   `OPENCODE_GO_API_KEY` / `OPENCODE_API_KEY`、`DEEPSEEK_API_KEY`、`MINIMAX_CN_API_KEY` / `MINIMAX_API_KEY`、
   `MOONSHOT_API_KEY` / `KIMI_CODING_KEY`、`OPENROUTER_API_KEY`；
3. 进程环境变量。

已保存的插件级 Key 不会回显，旁边有「清除已存 Key」：清除后就恢复复用 DSH 凭据 / 环境变量。
插件设置里的 Key 只用于查余额，**不会修改 DSH 模型调用所用的凭据**；换模型 Key 要到 DSH 的 Models 页。

所以只要你在 DSH 里配过某家的模型，挂件就直接复用那把 Key 开始显示余额，设置页一个字都不用填。
OpenCode Go、MiniMax 这类订阅还要求 Key 本身属于对应套餐，否则端点会返回 403。

## 装法

插件是**纯 JavaScript**：Host 半只依赖 DSH 提供的 `@deepseek-ai/*`，浏览器半只依赖宿主给的 React，
角色图以 data URL 内联进 bundle，没有原生依赖、没有平台二进制。所以**一个 tarball 三端通用**
（Windows / macOS / Linux，桌面与 Web 宿主均可）。

```bash
# 从 Release 下载最新的 starhub-dsh-fat-fish-<版本>.tgz
dsh plugin add ./starhub-dsh-fat-fish-0.2.2.tgz
```

或者在 DSH 插件页安装这个 tarball。装好后刷新页面，侧边栏底部就会出现头像。

自己构建：

```bash
npm install
npm run build     # dist/host.js + dist/client.js
npm pack          # 出 .tgz
```

## 扩展：给别的厂家加伙伴

两层注册点，`id` 相同的来源与角色自动配对：

```ts
// 浏览器面：换头像与配色
ctx.fatFishPets.register({
  id: 'acme', name: 'Acme Cloud', providers: ['acme'],
  accent: '#ff8a5c', accentSoft: '#ffd9c2',
  avatar: 'data:image/png;base64,…',        // 或用 render: ({ mood, size }) => <AcmeMascot … />
})

// 宿主面：提供读数
registerBalanceSource({
  id: 'acme',
  providerName: 'Acme Cloud',
  providers: ['acme'],
  ready: () => key !== '',
  async fetch(signal) {
    // { ok: true, balance: { sourceId: 'acme', providerName: 'Acme Cloud', meters: […], fetchedAt } }
    // meters 里可以是 { kind: 'percent', usedPercent } 或 { kind: 'amount', remaining, currency }
    // 或 { ok: false, problem: { code, message } }
  },
})
```

没有角色认领的厂家会落到中性的水母伙伴，照样显示余额。

## 数据与隐私

- 只向对应厂家的官方余额端点各发一个请求，带你的 Key。
- 读数按「缓存秒数」缓存；换 Key 或地址后按输入指纹自动失效。挂件每分钟最多刷新一次，手动刷新会立即重查；单个来源 15 秒超时。
- Key 留在 Host，并按设置 secret 脱敏、不回显；浏览器只通过 `/api/starhub-fat-fish/*` 拿到余额数字。不写会话记录，不产生模型可见内容。

## 开发

```bash
npm run build   # tsc --noEmit + esbuild（图片内联成 data URL）
npm test        # node --test：用量解析、钱包解析、缓存、并发
npm run smoke -- ./starhub-dsh-fat-fish-0.2.0.tgz   # 装进一次性 profile，用官方宿主验证
node scripts/preview.mjs --out preview.png          # 用无头浏览器截图检查挂件
```

## 许可

- **代码**：MIT。
- **角色图片**（大肥鱼 / 鲸鱼娘）：CC BY-NC-SA 4.0，非商用，署名与出处见 [ASSETS-LICENSE.md](ASSETS-LICENSE.md)。
  该形象是社区二创，并非 DeepSeek 官方看板娘。
