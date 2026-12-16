import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'

type Row = Record<'姓名' | '課程' | '日期' | 'Email', string>

function readSample(filename: string): Row[] {
  const book = XLSX.read(readFileSync(`public/samples/${filename}`))
  return XLSX.utils.sheet_to_json<Row>(book.Sheets[book.SheetNames[0]!]!, { defval: '' })
}

describe('範例名單', () => {
  it('正常名單有兩位同名但 Email 不同的學員', () => {
    const sameName = readSample('students-ok.xlsx').filter(row => row.姓名 === '王小明')
    expect(sameName).toHaveLength(2)
    expect(sameName[0]!.Email).not.toBe(sameName[1]!.Email)
  })

  it('正常名單使用 Excel 日期，錯誤名單使用文字日期', () => {
    const readDateCell = (filename: string) => XLSX.read(readFileSync(`public/samples/${filename}`), { cellDates: true }).Sheets['名單']!.C2
    expect(readDateCell('students-ok.xlsx').t).toBe('d')
    expect(readDateCell('students-ok.xlsx').v).toEqual(new Date(Date.UTC(2026, 11, 12)))
    expect(readDateCell('students-error.xlsx').t).toBe('s')
  })

  it('錯誤名單包含每一種要檢查的錯誤', () => {
    const rows = readSample('students-error.xlsx')
    const uniqueRows = new Set(rows.map(row => JSON.stringify(row)))

    expect(rows.some(row => row.姓名 === '')).toBe(true)
    expect(uniqueRows.size).toBe(rows.length - 1)
    expect(rows.some(row => row.姓名.length > 10)).toBe(true)
    expect(rows.some(row => !row.Email.includes('@'))).toBe(true)
    expect(rows.some(row => row.課程 === '<img src=x onerror=alert(1)>')).toBe(true)
  })
})
