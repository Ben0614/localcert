import type { DateStyle } from './formatDate'
import { getCellText, type Cell, type CellProblem, type RosterRow } from './roster'

export interface CellIssue {
  level: 'error' | 'warning'
  message: string
}

export interface RowCheck {
  /** 以欄位位置為鍵 */
  cells: Record<number, CellIssue>
  /** 與哪一列完全相同，沒有重複或已確認保留時為 null */
  duplicateOf: number | null
}

export interface CheckOptions {
  /** 範本用到的欄位 */
  usedColumns: number[]
  nameColumn: number | null
  emailColumn: number | null
  dateStyle: DateStyle
}

export interface RosterCheck {
  rows: Map<number, RowCheck>
  errorCount: number
  warningCount: number
}

const MAX_NAME_LENGTH = 10
const PROBLEM_MESSAGES: Record<CellProblem, string> = {
  'formula-error': 'Excel 公式錯誤，請直接填寫正確內容',
  'weekday-only': '無法讀取這個星期格式，請直接填寫',
  'time-only': '無法讀取這個時間格式，請直接填寫',
  'chinese-number': '無法讀取這個中文數字格式，請直接填寫',
}

export function getEmailProblem(email: string): string | null {
  if (!email) return 'Email 空白'
  return /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email) ? null : 'Email 格式錯誤'
}

/** 以看得到的字元計算字數，罕用字與組合字都算一個字 */
function countCharacters(text: string): number {
  return [...new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' }).segment(text)].length
}

/** 證書只顯示日期，但同一天不同時間的兩列不算重複 */
function getCompareText(cell: Cell, dateStyle: DateStyle): string {
  const hasTime = 'date' in cell && cell.date.getTime() % 86_400_000 !== 0
  return hasTime ? cell.date.toISOString() : getCellText(cell, dateStyle)
}

function checkCell(row: RosterRow, column: number, options: CheckOptions): CellIssue | null {
  const cell = row.cells[column]!
  const text = getCellText(cell, options.dateStyle)
  const isName = column === options.nameColumn

  if (!text && (isName || options.usedColumns.includes(column))) {
    if ('problem' in cell) return { level: 'error', message: PROBLEM_MESSAGES[cell.problem] }
    return { level: 'error', message: isName ? '請填寫姓名' : '此欄不可留白，沒有內容可填「無」或「—」' }
  }
  if (isName && countCharacters(text) > MAX_NAME_LENGTH) {
    return { level: 'warning', message: '姓名較長，證書上可能換行' }
  }
  if (column === options.emailColumn) {
    const problem = getEmailProblem(text)
    if (problem) return { level: 'warning', message: `${problem}，不會列入模擬寄送` }
  }
  return null
}

export function checkRoster(rows: RosterRow[], options: CheckOptions): RosterCheck {
  const columns = new Set([...options.usedColumns, options.nameColumn, options.emailColumn].filter(column => column !== null))
  const firstSeen = new Map<string, number>()
  const result: RosterCheck = { rows: new Map(), errorCount: 0, warningCount: 0 }

  for (const row of rows) {
    const check: RowCheck = { cells: {}, duplicateOf: null }
    for (const column of columns) {
      const issue = checkCell(row, column, options)
      if (!issue) continue
      check.cells[column] = issue
      if (issue.level === 'error') result.errorCount++
      else result.warningCount++
    }

    // 比對所有欄位，包含範本沒有使用的。只有姓名相同不算重複
    const key = JSON.stringify(row.cells.map(cell => getCompareText(cell, options.dateStyle)))
    const duplicateOf = firstSeen.get(key)
    if (duplicateOf === undefined) {
      firstSeen.set(key, row.rowNumber)
    }
    else if (!row.confirmedDistinct) {
      check.duplicateOf = duplicateOf
      result.errorCount++
    }
    result.rows.set(row.id, check)
  }
  return result
}
