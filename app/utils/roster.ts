import * as XLSX from 'xlsx'
import { formatDate, type DateStyle } from './formatDate'
import { UserError } from './uploadFile'

export type CellProblem = 'formula-error' | 'weekday-only'
export type Cell = { text: string } | { date: Date } | { problem: CellProblem }

export interface RosterRow {
  /** 固定不變的識別碼，移除其他列後仍能對到同一位學員 */
  id: number
  /** Excel 的實際列號 */
  rowNumber: number
  /** 順序與 Roster.headers 相同 */
  cells: Cell[]
  /** 使用者已確認「是不同人，保留」 */
  confirmedDistinct: boolean
}

export interface Roster {
  fileName: string
  headers: string[]
  rows: RosterRow[]
}

const MAX_PEOPLE = 500
const MAX_ROWS = 5000
const MAX_COLUMNS = 100

/** 清理儲存格文字：換行改成空格、移除控制字元與前後空白 */
export function cleanText(text: string): string {
  return text.replace(/[\r\n\t]+/g, ' ').replace(/[\p{Cc}￾￿]/gu, '').trim()
}

export function getCellText(cell: Cell, dateStyle: DateStyle): string {
  if ('date' in cell) return formatDate(cell.date, dateStyle)
  return 'text' in cell ? cell.text : ''
}

function isBlank(cell: Cell): boolean {
  return 'text' in cell && cell.text === ''
}

/** 依 Excel 格式代碼判斷儲存格顯示的是日期、星期，還是其他內容 */
function classifyFormat(format: string): 'date' | 'weekday' | 'other' {
  // 移除引號、跳脫字元與方括號的內容，只留下真正的格式代碼
  const code = format.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, '').toLowerCase()
  if (/[ye]/.test(code) || /(?<!d)d{1,2}(?!d)/.test(code)) return 'date'
  return /d{3}|a{3}/.test(code) ? 'weekday' : 'other'
}

function readCell(cell: XLSX.CellObject | undefined): Cell {
  if (!cell) return { text: '' }
  if (cell.t === 'e') return { problem: 'formula-error' }

  const format = typeof cell.z === 'string' ? cell.z : undefined
  if (cell.t === 'd' && cell.v instanceof Date) {
    // 東亞語系的內建日期格式讀不到代碼，但 SheetJS 仍會回報為日期
    const kind = format ? classifyFormat(format) : 'date'
    if (kind === 'date') return { date: cell.v }
    if (kind === 'weekday') return { problem: 'weekday-only' }
  }
  // 中文的星期格式（aaaa）會被 SheetJS 當成數字，顯示文字是 $aaaa
  if (cell.t === 'n' && format && /a{3}/i.test(format)) return { problem: 'weekday-only' }

  return { text: cleanText(cell.w ?? String(cell.v ?? '')) }
}

export function parseRoster(fileName: string, bytes: Uint8Array): Roster {
  const book = XLSX.read(bytes, {
    type: 'array',
    sheets: 0,
    cellDates: true,
    cellNF: true,
    // 不相信檔案記錄的範圍。範圍缺漏時，用 sheetRows 限制會默默漏掉超出的列
    nodim: true,
  })
  const sheet = book.Sheets[book.SheetNames[0] ?? '']
  if (!sheet?.['!ref']) throw new UserError('名單沒有資料，請確認資料放在第一個工作表')

  const { e: end } = XLSX.utils.decode_range(sheet['!ref'])
  if (end.r >= MAX_ROWS || end.c >= MAX_COLUMNS) {
    throw new UserError(`名單範圍超過 ${MAX_ROWS} 列或 ${MAX_COLUMNS} 欄，請刪除多餘的內容後重新上傳`)
  }

  const readRow = (row: number) => Array.from({ length: end.c + 1 }, (_, column) =>
    readCell(sheet[XLSX.utils.encode_cell({ r: row, c: column })]))

  const allHeaders = readRow(0).map(cell => getCellText(cell, 'iso'))
  const allRows = Array.from({ length: end.r }, (_, index) => ({ rowNumber: index + 2, cells: readRow(index + 1) }))
    .filter(row => !row.cells.every(isBlank))

  const unnamed = allHeaders.findIndex((header, column) => !header && allRows.some(row => !isBlank(row.cells[column]!)))
  if (unnamed >= 0) {
    throw new UserError(`第 ${XLSX.utils.encode_col(unnamed)} 欄有資料但沒有欄名，請在第一列填上欄名後重新上傳`)
  }
  const headers = allHeaders.filter(Boolean)
  const duplicate = headers.find((header, index) => headers.indexOf(header) !== index)
  if (duplicate) {
    throw new UserError(`欄名「${duplicate}」重複，請改成不同的名稱後重新上傳`)
  }
  if (allRows.length === 0) throw new UserError('名單沒有資料，請在欄名下方填入學員資料')
  if (allRows.length > MAX_PEOPLE) {
    throw new UserError(`名單有 ${allRows.length} 人，超過 ${MAX_PEOPLE} 人上限，請分批處理`)
  }

  const rows = allRows.map(({ rowNumber, cells }) => ({
    id: rowNumber,
    rowNumber,
    cells: cells.filter((_, column) => allHeaders[column]),
    confirmedDistinct: false,
  }))
  return { fileName, headers, rows }
}
