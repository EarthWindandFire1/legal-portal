import { readonly, ref, watch } from 'vue'

export type Locale = 'zh' | 'en'

const STORAGE_KEY = 'legal-portal:locale'
const locale = ref<Locale>('en')
let initialized = false

function applyLocale(): void {
  if (typeof document !== 'undefined') document.documentElement.lang = locale.value === 'en' ? 'en' : 'zh-CN'
}

function initialize(): void {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved === 'zh' || saved === 'en') locale.value = saved
  } catch {
    // 存储不可用时使用默认英文界面。
  }

  applyLocale()
  watch(locale, () => {
    applyLocale()
    try { window.localStorage.setItem(STORAGE_KEY, locale.value) } catch { /* 当前会话内仍可切换 */ }
  })
}

export function t(zh: string, en: string): string {
  return locale.value === 'en' ? en : zh
}

export function useLocale() {
  initialize()

  function toggleLocale(): void {
    locale.value = locale.value === 'en' ? 'zh' : 'en'
  }

  return { locale: readonly(locale), t, toggleLocale }
}
