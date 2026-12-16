import * as XLSX from 'xlsx'
import { formatDate, type DateStyle } from './formatDate'
import { UserError } from './uploadFile'

export type CellProblem = 'formula-error' | 'weekday-only' | 'time-only' | 'chinese-number'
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

/** 清理儲存格文字：換行改成空格、移除控制字元、不完整的 Unicode 字元與前後空白 */
export function cleanText(text: string): string {
  const cleaned = text.replace(/[\r\n\t]+/g, ' ').replace(/[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu, '').trim()
  // 只有零寬字元等看不見的內容，視為空白
  return cleaned.replace(/\p{Cf}/gu, '').trim() ? cleaned : ''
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
  const code = format.replace(/"[^"]*"|\\.|\[[^[\]]*\]/g, '').toLowerCase()
  if (/[ye]/.test(code) || /(?<!d)d{1,2}(?!d)/.test(code)) return 'date'
  return /d{3}|a{3}/.test(code) ? 'weekday' : 'other'
}

/**
 * 修正 SheetJS 與 Excel 顯示不同的格式：
 * - 「General」後面的文字會被丟掉，例如把 3小時 讀成 3，所以先把 General 換成數字本身
 * - [$-404] 這類地區代碼會被當成貨幣符號，數字會多印一個 $，文字會變成 #NUM!，所以先移除
 */
function formatValue(value: number | string, format: string): string {
  // 有專門給負數的段落時，Excel 不會自動加負號
  const general = XLSX.SSF.format('General', typeof value === 'number' && format.includes(';') ? Math.abs(value) : value)
  const literal = format.replace(/"[^"]*"|\\.|\[\$-[^[\]]*\]|General/gi, (match) => {
    if (match.startsWith('[')) return ''
    return typeof value === 'number' && /^general$/i.test(match) ? `"${general}"` : match
  })
  return XLSX.SSF.format(literal, value)
}

function readCell(cell: XLSX.CellObject | undefined): Cell {
  if (!cell) return { text: '' }
  if (cell.t === 'e') return { problem: 'formula-error' }

  const format = typeof cell.z === 'string' ? cell.z : undefined
  if (cell.t === 'd' && cell.v instanceof Date) {
    // 東亞語系的內建格式讀不到代碼，日期與時間（如 18時30分）都會回報為日期
    const kind = format ? classifyFormat(format) : 'date'
    // 純時間的日期部分是 Excel 的起始日（1899 或 1904 年），用來分辨兩者
    if (kind === 'date') return cell.v.getTime() < Date.UTC(1904, 0, 2) ? { problem: 'time-only' } : { date: cell.v }
    if (kind === 'weekday') return { problem: 'weekday-only' }
    // SheetJS 不會判斷上下午，會直接顯示「上午/下午」
    if (format?.includes('上午/下午')) return { problem: 'time-only' }
  }
  // 中文的星期格式（aaaa）會被 SheetJS 當成數字，顯示文字是 $aaaa
  if (cell.t === 'n' && format && classifyFormat(format) === 'weekday') return { problem: 'weekday-only' }
  // SheetJS 不會轉成中文數字，Excel 顯示「一十二」時只會讀到 12
  if ((cell.t === 'n' || cell.t === 'd') && format && /\[DBNum/i.test(format)) return { problem: 'chinese-number' }

  if (format && (typeof cell.v === 'number' || typeof cell.v === 'string') && /General.|\[\$-/i.test(format)) {
    return { text: cleanText(formatValue(cell.v, format)) }
  }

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
