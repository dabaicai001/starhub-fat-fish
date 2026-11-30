/**
 * Widget copy. One plain object per language so the browser half can switch
 * dictionaries without a locale registration round-trip.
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
    balance: '余额',
  } as Record<string, string>,
  meterHint: {
    rolling: '滚动的 5 小时窗口',
    weekly: '每周一 00:00 UTC 清零',
    monthly: '当前计费周期',
  } as Record<string, string>,
  remaining: '剩余',
  used: '已用',
  status: { ok: '额度充足', limited: '已达上限' },
  resetAfter: '后重置',
  resetSoon: '即将重置',
  refresh: '刷新',
  refreshing: '正在查询…',
  updatedJustNow: '刚刚更新',
  updatedMinutes: (minutes: number) => `${minutes} 分钟前更新`,
  updatedHours: (hours: number) => `${hours} 小时前更新`,
  plan: '套餐',
  currentModel: '当前模型',
  noModel: '还没有选择模型',
  goModel: 'OpenCode Go',
  moods: {
    happy: '余额充裕，随便游！',
    idle: '还有余量，慢慢来。',
    worried: '快见底了，省着点用。',
    panic: '余额用光了，等一会儿再游。',
    sleepy: 'Zzz… 换个有余额的模型叫我。',
  },
  widget: {
    needKey: '还没喂我 API Key',
    wrongModel: '当前模型没有可查的余额',
    showGo: '查看 Go 额度',
    fallback: (name: string) => `当前模型没有余额，显示 ${name}`,
    hint: '点我展开三档额度',
    keyFromDsh: 'Key 复用了 DSH 里已配置的模型凭据',
  },
  failed: {
    unauthorized: 'API Key 被拒绝了，请重新粘贴。',
    forbidden: '这把 Key 没有查询权限。',
    network: '网络不通，稍后我再试一次。',
    'invalid-response': '返回的内容看不懂。',
    unsupported: '配置的地址无效。',
    'not-configured': '还没配置 API Key。',
  } as Record<string, string>,
  settings: {
    title: '大肥鱼',
    intro: '配置 OpenCode Go 与 DeepSeek 的余额来源。Key 只保存在本机 Host，不写进会话记录。',
    apiKey: 'OpenCode API Key',
    apiKeyHint: '在 opencode.ai/console 复制个人 API Key（Go、Go Plus 或 Go Teams 成员都可以）。',
    baseUrl: 'OpenCode API 地址',
    baseUrlHint: '默认 https://opencode.ai，使用代理或自建网关时再改。',
    deepseekApiKey: 'DeepSeek API Key',
    deepseekApiKeyHint: '留空则读取 DSH 凭据或 DEEPSEEK_API_KEY。账号登录（网页版）没有余额接口，需要一把 sk- Key。',
    deepseekBaseUrl: 'DeepSeek API 地址',
    deepseekBaseUrlHint: '默认 https://api.deepseek.com。',
    cacheSeconds: '缓存秒数',
    cacheSecondsHint: '两次真实请求之间至少间隔这么久。',
    save: '保存',
    saved: '已保存',
    apiKeyEmpty: '请先粘贴一个 API Key。',
    keyReuseHint: 'DSH 里已配置的 Key 会自动复用',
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
  title: 'Fat Fish · Model balance',
  tagline: 'Swims to whichever model you use, and reads that provider’s balance.',
  meters: {
    rolling: '5 hours',
    weekly: 'This week',
    monthly: 'This month',
    balance: 'Balance',
  },
  meterHint: {
    rolling: 'Rolling five-hour window',
    weekly: 'Clears Monday 00:00 UTC',
    monthly: 'Current billing period',
  },
  remaining: 'Remaining',
  used: 'Used',
  status: { ok: 'Plenty left', limited: 'Limit reached' },
  resetAfter: ' to reset',
  resetSoon: 'Resetting now',
  refresh: 'Refresh',
  refreshing: 'Checking…',
  updatedJustNow: 'Updated just now',
  updatedMinutes: (minutes: number) => `Updated ${minutes} min ago`,
  updatedHours: (hours: number) => `Updated ${hours} h ago`,
  plan: 'Plan',
  currentModel: 'Current model',
  noModel: 'No model selected yet',
  goModel: 'OpenCode Go',
  moods: {
    happy: 'Plenty of balance — swim freely!',
    idle: 'Some left. Take it easy.',
    worried: 'Running low. Be gentle.',
    panic: 'Balance is gone. Wait for the reset.',
    sleepy: 'Zzz… wake me with a model that has a balance.',
  },
  widget: {
    needKey: 'No API key yet',
    wrongModel: 'No balance source for this model',
    showGo: 'Show Go quota',
    fallback: (name: string) => `No balance for this model — showing ${name}`,
    hint: 'Click to expand the three windows',
    keyFromDsh: 'Key reused from DSH model credentials',
  },
  failed: {
    unauthorized: 'The API key was rejected. Paste it again.',
    forbidden: 'This key may not read the balance.',
    network: 'The network failed; I will retry later.',
    'invalid-response': 'The endpoint answered something unreadable.',
    unsupported: 'The configured address is invalid.',
    'not-configured': 'No API key is configured yet.',
  },
  settings: {
    title: 'Fat Fish',
    intro: 'Configure the OpenCode Go and DeepSeek balance sources. Keys stay on the local Host and never enter the session log.',
    apiKey: 'OpenCode API key',
    apiKeyHint: 'Copy a personal API key from opencode.ai/console (Go, Go Plus, and Go Teams members all work).',
    baseUrl: 'OpenCode API address',
    baseUrlHint: 'Defaults to https://opencode.ai; change it for a proxy or a self-hosted gateway.',
    deepseekApiKey: 'DeepSeek API key',
    deepseekApiKeyHint: 'Empty falls back to the DSH credential store or DEEPSEEK_API_KEY. Account sign-in has no balance API; paste an sk- key instead.',
    deepseekBaseUrl: 'DeepSeek API address',
    deepseekBaseUrlHint: 'Defaults to https://api.deepseek.com.',
    cacheSeconds: 'Cache seconds',
    cacheSecondsHint: 'Minimum delay between two real requests.',
    save: 'Save',
    saved: 'Saved',
    apiKeyEmpty: 'Paste an API key first.',
    keyReuseHint: 'Keys already configured in DSH are reused',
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
