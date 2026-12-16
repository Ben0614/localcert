export const DATE_STYLES = [
  { value: 'iso', label: '2026-12-12' },
  { value: 'zh', label: '2026年12月12日' },
  { value: 'roc', label: '115年12月12日' },
  { value: 'en', label: 'December 12, 2026' },
] as const

export type DateStyle = typeof DATE_STYLES[number]['value']

/** Excel 日期以 UTC 午夜表示，一律用 UTC 取年月日，否則在美洲時區會少一天 */
export function formatDate(date: Date, style: DateStyle): string {
  const year = date.getUTCFullYear()
  const monthAndDay = `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`
  switch (style) {
    case 'iso': return date.toISOString().slice(0, 10)
    case 'zh': return `${year}年${monthAndDay}`
    case 'roc': return `${year - 1911}年${monthAndDay}`
    case 'en': return date.toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' })
  }
}
