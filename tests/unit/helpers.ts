import { readFileSync } from 'node:fs'
import PizZip from 'pizzip'
import * as XLSX from 'xlsx'

export const DOCUMENT = 'word/document.xml'

export function readSample(name: string): Uint8Array {
  return new Uint8Array(readFileSync(`public/samples/${name}`))
}

/** 修改檔案內部的 XML，用來組出各種測試檔 */
export function editZip(bytes: Uint8Array, edits: Record<string, (xml: string) => string>): Uint8Array {
  const zip = new PizZip(bytes)
  for (const [path, edit] of Object.entries(edits)) {
    zip.file(path, edit(zip.file(path)!.asText()))
  }
  return zip.generate({ type: 'uint8array', compression: 'DEFLATE' })
}

/** 把範例範本內文的 {姓名} 換成其他寫法 */
export function templateWith(replacement: string): Uint8Array {
  return editZip(readSample('certificate-template.docx'), {
    [DOCUMENT]: xml => xml.replace('{姓名}', replacement),
  })
}

export function toFile(bytes: Uint8Array | string, name: string): File {
  return new File([bytes as BlobPart], name)
}

export interface TestCell {
  value: unknown
  format?: string
}

const isTestCell = (cell: unknown): cell is TestCell => typeof cell === 'object' && cell !== null && 'value' in cell

/** 用陣列組出 .xlsx，需要指定 Excel 格式的儲存格寫成 { value, format } */
export function makeRoster(rows: unknown[][]): Uint8Array {
  const sheet = XLSX.utils.aoa_to_sheet(rows.map(row => row.map(cell => isTestCell(cell) ? cell.value : cell)))
  rows.forEach((row, r) => row.forEach((cell, c) => {
    if (isTestCell(cell) && cell.format) sheet[XLSX.utils.encode_cell({ r, c })].z = cell.format
  }))
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, '名單')
  return new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' }))
}
