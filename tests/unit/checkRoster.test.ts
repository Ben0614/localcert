import { describe, expect, it } from 'vitest'
import { checkRoster, getEmailProblem, type CheckOptions } from '../../app/utils/checkRoster'
import { parseRoster, type Cell, type RosterRow } from '../../app/utils/roster'
import { readSample } from './helpers'

const options: CheckOptions = { usedColumns: [0, 1], nameColumn: 0, emailColumn: 2, dateStyle: 'iso' }

function makeRows(...rows: (string | Cell)[][]): RosterRow[] {
  return rows.map((cells, index) => ({
    id: index + 2,
    rowNumber: index + 2,
    cells: cells.map(cell => typeof cell === 'string' ? { text: cell } : cell),
    confirmedDistinct: false,
  }))
}

describe('預檢', () => {
  it('錯誤範例名單有 2 個擋住與 2 個提醒', () => {
    const { rows } = parseRoster('名單.xlsx', readSample('students-error.xlsx'))
    const check = checkRoster(rows, { usedColumns: [0, 1, 2], nameColumn: 0, emailColumn: 3, dateStyle: 'iso' })
    expect(check).toMatchObject({ errorCount: 2, warningCount: 2 })
    expect(check.rows.get(3)!.cells[0]).toEqual({ level: 'error', message: '請填寫姓名' })
    expect(check.rows.get(5)!.duplicateOf).toBe(4)
    expect(check.rows.get(6)!.cells[0]!.message).toContain('姓名較長')
    expect(check.rows.get(7)!.cells[3]!.message).toContain('Email 格式錯誤')
    expect(check.rows.get(8)).toEqual({ cells: {}, duplicateOf: null })
  })

  it('範本沒有使用的欄位可以空白', () => {
    const rows = makeRows(['王小明', '', 'a@example.com', ''])
    expect(checkRoster(rows, options).rows.get(2)!.cells[1]!.message).toContain('可填「無」或「—」')
    expect(checkRoster(rows, { ...options, usedColumns: [0] }).errorCount).toBe(0)
  })

  it('姓名欄不在範本中也不能空白', () => {
    expect(checkRoster(makeRows(['', 'Excel', 'a@example.com']), { ...options, usedColumns: [1] }).errorCount).toBe(1)
  })

  it('讀不到的內容註明原因', () => {
    const rows = makeRows(['王小明', { problem: 'formula-error' }, 'a@example.com'], ['陳小美', { problem: 'weekday-only' }, 'b@example.com'])
    const check = checkRoster(rows, options)
    expect(check.rows.get(2)!.cells[1]!.message).toContain('Excel 公式錯誤')
    expect(check.rows.get(3)!.cells[1]!.message).toContain('星期')
  })

  it('同名不同人不算重複，差異在沒有使用的欄位也一樣', () => {
    const rows = makeRows(
      ['王小明', 'Excel', 'a@example.com', '001'],
      ['王小明', 'Excel', 'b@example.com', '001'],
      ['王小明', 'Excel', 'a@example.com', '002'],
    )
    expect(checkRoster(rows, options).errorCount).toBe(0)
  })

  it('同一天但時間不同，不算重複', () => {
    const at = (hour: number) => ({ date: new Date(Date.UTC(2026, 11, 12, hour)) })
    const countErrors = (first: string | Cell, second: string | Cell) =>
      checkRoster(makeRows(['王小明', first, 'a@example.com'], ['王小明', second, 'a@example.com']), options).errorCount
    expect(countErrors(at(9), at(14))).toBe(0)
    expect(countErrors(at(9), at(9))).toBe(1)
    expect(countErrors(at(0), '2026-12-12')).toBe(1)
  })

  it('確認為不同人後只放行該列', () => {
    const row = ['王小明', 'Excel', 'a@example.com']
    const rows = makeRows(row, row, row)
    expect(checkRoster(rows, options).errorCount).toBe(2)
    rows[1]!.confirmedDistinct = true
    const check = checkRoster(rows, options)
    expect(check.errorCount).toBe(1)
    expect(check.rows.get(3)!.duplicateOf).toBeNull()
    expect(check.rows.get(4)!.duplicateOf).toBe(2)
  })

  it('姓名超過 10 個字只提醒，罕用字算一個字', () => {
    const names = ['一二三四五六七八九十', '𠮷𠮷𠮷𠮷𠮷𠮷𠮷𠮷𠮷𠮷', '一二三四五六七八九十一', 'Christopher Lee']
    const check = checkRoster(makeRows(...names.map(name => [name, 'Excel', 'a@example.com'])), options)
    expect(check).toMatchObject({ errorCount: 0, warningCount: 2 })
    expect(check.rows.get(3)!.cells).toEqual({})
  })

  it('沒有選擇 Email 欄時不檢查', () => {
    expect(checkRoster(makeRows(['王小明', 'Excel', '錯誤']), { ...options, emailColumn: null }).warningCount).toBe(0)
  })

  it('Email 格式', () => {
    expect(getEmailProblem('student01@example.com')).toBeNull()
    expect(getEmailProblem('')).toBe('Email 空白')
    for (const email of ['student05-at-example.com', 'a@example', 'a b@example.com', 'a@@example.com', 'a@example..com']) {
      expect(getEmailProblem(email)).toBe('Email 格式錯誤')
    }
  })
})
