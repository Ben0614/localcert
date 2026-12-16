import { afterEach, describe, expect, it } from 'vitest'
import { formatDate, type DateStyle } from '../../app/utils/formatDate'

const originalTimeZone = process.env.TZ
afterEach(() => {
  process.env.TZ = originalTimeZone
})

describe('日期寫法', () => {
  it.each<[DateStyle, string, string]>([
    ['iso', '2023-05-06', '2026-12-12'],
    ['zh', '2023年5月6日', '2026年12月12日'],
    ['roc', '112年5月6日', '115年12月12日'],
    ['en', 'May 6, 2023', 'December 12, 2026'],
  ])('%s', (style, first, second) => {
    for (const timeZone of ['Asia/Taipei', 'America/Los_Angeles']) {
      process.env.TZ = timeZone
      expect(new Date(Date.UTC(2023, 4, 6)).getDate()).toBe(timeZone === 'Asia/Taipei' ? 6 : 5)
      expect(formatDate(new Date(Date.UTC(2023, 4, 6)), style)).toBe(first)
      expect(formatDate(new Date(Date.UTC(2026, 11, 12)), style)).toBe(second)
    }
  })
})
