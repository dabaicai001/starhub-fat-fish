/**
 * Panel copy. Kept as one plain object per language so the browser half can
 * switch dictionaries without a locale registration round-trip.
 *
 * @module @starhub/dsh-fat-fish/client/locale
 */

const zh = {
  panel: '大肥鱼',
  title: '大肥鱼 · 模型余额',
  tagline: '游到哪家模型，就替你看哪家的余额。',
  meters: {
    rolling: '5 小时',
    weekly: '本周',
    monthly: '本月',
  } as Record<string, string>,
  meterHint: {
    rolling: '滚动的 5 小时窗口',
    weekly: '每周一 00:00 UTC 清零',
    monthly: '当前计费周期',
  } as Record<string, string>,
  remaining: '剩余',
  used: '已用',
  status: { ok: '额度充足', limited: '已达上限' },
  resetIn: '重置',
  resetAfter: '后重置',
  resetSoon: '即将重置',
  resetsAt: '重置于',
  refresh: '刷新',
  refreshing: '正在问 OpenCode…',
  updatedJustNow: '刚刚更新',
  updatedMinutes: (minutes: number) => `${minutes} 分钟前更新`,
  updatedHours: (hours: number) => `${hours} 小时前更新`,
  plan: '套餐',
  currentModel: '当前模型',
  noModel: '还没有选择模型',
  goModel: 'OpenCode Go',
  wrongModel: {
    title: '这只模型不在 Go 套餐里',
    body: (provider: string) => `当前用的是 ${provider}，大肥鱼先把腮鼓起来歇会儿。切回 OpenCode Go 就能继续看额度。`,
    action: '仍要查看 Go 额度',
  },
  notConfigured: {
    title: '还没喂我 API Key',
    body: '在插件设置里填入 OpenCode 的个人 API Key，就能显示 Go 套餐的三档用量。',
    action: '去设置',
  },
  failed: {
    unauthorized: 'API Key 被 OpenCode 拒绝了，请重新粘贴。',
    forbidden: '这把 Key 没有 Go 套餐权限。',
    network: '网络不通，稍后我再试一次。',
    'invalid-response': 'OpenCode 返回的内容看不懂。',
    unsupported: '配置的地址无效。',
    'not-configured': '还没配置 API Key。',
  } as Record<string, string>,
  empty: {
    title: '还没有可显示的余额',
    body: '当前模型没有对应的额度来源。以后有新的厂家插件，会在这里长出新伙伴。',
  },
  moods: {
    happy: '余额充裕，随便游！',
    idle: '还有余量，慢慢来。',
    worried: '快见底了，省着点用。',
    panic: '额度用光了，等一会儿再游。',
    sleepy: 'Zzz… 换个 Go 模型叫我。',
  },
  settings: {
    title: '大肥鱼',
    intro: '配置 OpenCode Go 的额度来源。API Key 只保存在本机 Host，不会发到浏览器。',
    apiKey: 'OpenCode API Key',
    apiKeyHint: '在 opencode.ai/console 复制个人 API Key（Go、Go Plus 或 Go Teams 成员都可以）。',
    baseUrl: 'API 地址',
    baseUrlHint: '默认 https://opencode.ai，使用代理或自建网关时再改。',
    cacheSeconds: '缓存秒数',
    cacheSecondsHint: '面板两次真实请求之间至少间隔这么久。',
    save: '保存',
    saved: '已保存',
    cancel: '取消',
    conflict: '设置刚刚被改过，请重新打开再试。',
    failed: '保存失败，请重试。',
    loading: '正在读取设置…',
    unavailable: '此 DSH 配置没有提供插件设置。',
    readOnly: '此 DSH 配置为只读。',
  },
}

const en: typeof zh = {
  panel: 'Fat Fish',
  title: 'Fat Fish · Model quota',
  tagline: 'Swims to whichever model you use, and reads that provider’s quota.',
  meters: {
    rolling: '5 hours',
    weekly: 'This week',
    monthly: 'This month',
  },
  meterHint: {
    rolling: 'Rolling five-hour window',
    weekly: 'Clears Monday 00:00 UTC',
    monthly: 'Current billing period',
  },
  remaining: 'Remaining',
  used: 'Used',
  status: { ok: 'Plenty left', limited: 'Limit reached' },
  resetIn: 'Resets',
  resetAfter: ' to reset',
  resetSoon: 'Resetting now',
  resetsAt: 'Resets at',
  refresh: 'Refresh',
  refreshing: 'Asking OpenCode…',
  updatedJustNow: 'Updated just now',
  updatedMinutes: (minutes: number) => `Updated ${minutes} min ago`,
  updatedHours: (hours: number) => `Updated ${hours} h ago`,
  plan: 'Plan',
  currentModel: 'Current model',
  noModel: 'No model selected yet',
  goModel: 'OpenCode Go',
  wrongModel: {
    title: 'This model is not on Go',
    body: (provider: string) => `You are on ${provider} right now, so the fish is having a nap. Switch back to OpenCode Go to see the quota again.`,
    action: 'Show Go quota anyway',
  },
  notConfigured: {
    title: 'No API key yet',
    body: 'Paste an OpenCode personal API key in the plugin settings to read the three Go windows.',
    action: 'Open settings',
  },
  failed: {
    unauthorized: 'OpenCode rejected the API key. Paste it again.',
    forbidden: 'This key has no Go subscription.',
    network: 'The network failed; I will retry later.',
    'invalid-response': 'OpenCode answered something unreadable.',
    unsupported: 'The configured address is invalid.',
    'not-configured': 'No API key is configured yet.',
  },
  empty: {
    title: 'Nothing to read yet',
    body: 'The current model has no quota source. New provider plugins will grow their own companion here.',
  },
  moods: {
    happy: 'Plenty of quota — swim freely!',
    idle: 'Some left. Take it easy.',
    worried: 'Running low. Be gentle.',
    panic: 'Quota is gone. Wait for the reset.',
    sleepy: 'Zzz… wake me with a Go model.',
  },
  settings: {
    title: 'Fat Fish',
    intro: 'Configure the OpenCode Go quota source. The API key stays on the local Host and is never sent to the browser.',
    apiKey: 'OpenCode API key',
    apiKeyHint: 'Copy a personal API key from opencode.ai/console (Go, Go Plus, and Go Teams members all work).',
    baseUrl: 'API address',
    baseUrlHint: 'Defaults to https://opencode.ai; change it for a proxy or a self-hosted gateway.',
    cacheSeconds: 'Cache seconds',
    cacheSecondsHint: 'Minimum delay between two real requests from the panel.',
    save: 'Save',
    saved: 'Saved',
    cancel: 'Cancel',
    conflict: 'The settings just changed. Open the page again and retry.',
    failed: 'Could not save. Try again.',
    loading: 'Loading settings…',
    unavailable: 'Plugin settings are unavailable in this DSH configuration.',
    readOnly: 'This DSH configuration is read-only.',
  },
}

/** Copy bundle for one language tag. */
export type Messages = typeof zh

/**
 * Pick the dictionary for a language tag.
 * @param language - active locale, such as `zh-CN`.
 * @returns the matching bundle.
 */
export function messages(language: string): Messages {
  return language.toLowerCase().startsWith('zh') ? zh : en
}
