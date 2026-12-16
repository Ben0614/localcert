// 產生測試用 Excel 名單：node scripts/generate-samples.mjs
// 只使用虛構姓名與 example.com 的 Email
import { writeFileSync } from 'node:fs'
import * as XLSX from 'xlsx'

const header = ['姓名', '課程', '日期', 'Email']
const course = 'Excel 入門工作坊'
const date = '2026-12-12'
const excelDate = new Date(Date.UTC(2026, 11, 12)) // 正常名單用真正的 Excel 日期，才會出現日期寫法選單

const okRows = [
  ['王小明', course, excelDate, 'student01@example.com'],
  ['陳小美', course, excelDate, 'student02@example.com'],
  ['王小明', course, excelDate, 'student03@example.com'], // 同名不同人，不算錯誤
  ['林測試', course, excelDate, 'student04@example.com'],
  ['張範例', course, excelDate, 'student05@example.com'],
]

const errorRows = [
  ['王小明', course, date, 'student01@example.com'], // 正確
  ['', course, date, 'student02@example.com'], // 姓名空白
  ['陳小美', course, date, 'student03@example.com'],
  ['陳小美', course, date, 'student03@example.com'], // 整列重複
  ['這是一個超過十個字的姓名', course, date, 'student04@example.com'], // 姓名過長
  ['林測試', course, date, 'student05-at-example.com'], // Email 格式錯誤
  ['張範例', '<img src=x onerror=alert(1)>', date, 'student06@example.com'], // XSS 測試
]

function writeSample(filename, rows) {
  const sheet = XLSX.utils.aoa_to_sheet([header, ...rows], { UTC: true })
  sheet['!cols'] = [{ wch: 26 }, { wch: 30 }, { wch: 12 }, { wch: 28 }]
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, '名單')
  const url = new URL(`../public/samples/${filename}`, import.meta.url)
  writeFileSync(url, XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }))
}

writeSample('students-ok.xlsx', okRows)
writeSample('students-error.xlsx', errorRows)
