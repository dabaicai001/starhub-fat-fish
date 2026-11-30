# 大肥鱼 · Fat Fish

侧边栏里的一条大肥鱼，替你看 **OpenCode Go** 套餐的额度：5 小时滚动窗口、本周、本月三档，
换成别的模型厂家时会浮出对应的伙伴与那家的余额。

![大肥鱼面板预览](docs/preview.png)

- 插件形态：独立 DSH 插件（`@starhub/dsh-fat-fish`），与 AI 用户画像插件同一套发布方式。
- 宿主面：保存 API Key、请求官方用量端点、缓存读数。
- 浏览器面：侧边栏入口 + 中央面板 + 设置页，文案跟随 DSH 语言。
- 三档额度都用**百分比**呈现：环里是「剩余 N%」，卡片里再写「已用 M%」。

## 它做什么

| 位置 | 行为 |
|---|---|
| 侧边栏 | 一条大肥鱼图标；点击打开「大肥鱼 · 模型余额」面板 |
| 主面板 | 当前会话模型对应的伙伴 + 三档额度环 + 重置倒计时 + 刷新 |
| 设置 → 大肥鱼 | 填 OpenCode API Key（Go / Go Plus / Go Teams 成员的个人 Key 均可）、API 地址、缓存秒数 |

读数直接来自 OpenCode 官方用量端点：

```
GET https://opencode.ai/inference/go/v1/usage
Authorization: Bearer <key>
```

响应里的 `rolling`（5 小时）、`weekly`、`monthly` 三档就是面板上的三个环。`percent` 是「已用百分比」，
面板显示的是 `100 - percent`，即剩余额度。`resetsAt` 变成重置倒计时。

## 跟着模型换伙伴

面板不会一直显示 Go 额度。它读取**当前会话**的模型选择（`modelSelection` 投影的 `next`，回退到
`lastUsed`）：

- 当前是 `opencode-go` / `opencode`：大肥鱼醒着，显示 Go 三档额度。
- 当前是别的厂家：大肥鱼打瞌睡，提示「这只模型不在 Go 套餐里」，可以点「仍要查看 Go 额度」。
- 没有选模型：显示「还没有选择模型」。

## 装法

```bash
npm install          # 只装构建工具链
npm run build        # 产出 dist/host.js 与 dist/client.js
npm pack             # 打出 .tgz
```

然后在 DSH 插件页安装这个 tarball，或用 CLI：

```bash
dsh plugin add ./starhub-dsh-fat-fish-0.1.0.tgz
```

装好后在 **设置 → 大肥鱼** 里粘贴 API Key。Key 只写入本机 profile 的插件配置，浏览器拿不到；
面板通过 Host 的 `connection` RPC 通道取值。

## 给别的厂家加伙伴（可扩展点）

这个插件一开始就是按「多厂家」设计的，两层都可以加：

### 1. 浏览器面：注册角色

```ts
import type {} from '@starhub/dsh-fat-fish/client'

ctx.fatFishPets.register({
  id: 'acme',
  name: 'Acme Cloud',
  providers: ['acme'],          // 匹配模型 provider id
  accent: '#ff8a5c',
  accentSoft: '#ffd9c2',
  render: ({ mood, size }) => <AcmeMascot mood={mood} size={size} />,
})
```

注册后，只要当前会话切到 `acme` 的模型，面板就会换成你的角色与配色。

### 2. 宿主面：注册余额来源

```ts
import { registerBalanceSource } from '@starhub/dsh-fat-fish'

registerBalanceSource({
  id: 'acme',
  providerName: 'Acme Cloud',
  providers: ['acme'],
  ready: () => key !== '',
  async fetch(signal) {
    const response = await fetch('https://api.acme.dev/quota', { signal, headers })
    // 返回 { ok: true, balance: { sourceId: 'acme', providerName: 'Acme Cloud', meters: [...], fetchedAt: Date.now() } }
    // 或 { ok: false, problem: { sourceId, providerName, code, message } }
  },
})
```

角色 `id` 与来源 `id` 相同即可配对：面板从来源拿到读数，用角色画出它。

## 数据与隐私

- 只发一个请求：`/inference/go/v1/usage`，带你的 Key。
- 读数按「缓存秒数」缓存，面板每 60 秒最多刷新一次；手动刷新才会绕过缓存。
- 不在浏览器保存 Key，不写会话记录，不产生模型可见内容。

## 开发

```bash
npm run build     # tsc --noEmit && esbuild
npm test          # node --test
npm run smoke -- ./starhub-dsh-fat-fish-0.1.0.tgz   # 真官方宿主冒烟
```

## 许可

MIT
