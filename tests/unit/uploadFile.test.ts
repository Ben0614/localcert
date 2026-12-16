import PizZip from 'pizzip'
import { describe, expect, it } from 'vitest'
import { parseTemplate, renderCertificate } from '../../app/utils/template'
import { readOfficeFile, toUserMessage, UserError } from '../../app/utils/uploadFile'
import { editZip, readSample, toFile } from './helpers'

const template = readSample('certificate-template.docx')
const roster = readSample('students-ok.xlsx')

describe('檔案檢查', () => {
  it('接受有效的檔案，不看瀏覽器回報的檔案類型', async () => {
    const file = toFile(template, '範本.DOCX')
    expect(file.type).toBe('')
    expect(await readOfficeFile(file, 'docx')).toEqual(template)
    expect(await readOfficeFile(toFile(roster, '名單.xlsx'), 'xlsx')).toEqual(roster)
  })

  it('副檔名不符', async () => {
    await expect(readOfficeFile(toFile(template, '範本.pdf'), 'docx')).rejects.toThrow('只接受 Word 文件（.docx）')
  })

  it('改過副檔名的文字檔', async () => {
    await expect(readOfficeFile(toFile('a,b\n1,2', '名單.xlsx'), 'xlsx')).rejects.toThrow('不是有效的 Excel 名單')
  })

  it('Excel 改名成 Word', async () => {
    await expect(readOfficeFile(toFile(roster, '範本.docx'), 'docx')).rejects.toThrow('不是有效的 Word 文件')
  })

  it('超過 5 MB', async () => {
    const large = new Uint8Array(6 * 1024 * 1024)
    await expect(readOfficeFile(toFile(large, '範本.docx'), 'docx')).rejects.toThrow('5 MB')
  })

  it('解壓縮後超過 50 MB', async () => {
    const zip = new PizZip(template)
    zip.file('word/media/big.xml', '0'.repeat(60_000_000))
    const bomb = zip.generate({ type: 'uint8array', compression: 'DEFLATE' })
    expect(bomb.length).toBeLessThan(200_000)
    const start = performance.now()
    await expect(readOfficeFile(toFile(bomb, '範本.docx'), 'docx')).rejects.toThrow('50 MB')
    expect(performance.now() - start).toBeLessThan(1000) // 沒有真的解壓縮
  }, 60_000) // 製作測試檔很慢，開啟覆蓋率時約 15 秒

  it('開頭正確但內容損壞', async () => {
    const broken = template.slice(0, 2000)
    await expect(readOfficeFile(toFile(broken, '範本.docx'), 'docx')).rejects.toThrow('可能已經損壞')
  })

  it('主文件不叫 document.xml 也能使用', async () => {
    const zip = new PizZip(template)
    zip.file('word/document2.xml', zip.file('word/document.xml')!.asText())
    zip.remove('word/document.xml')
    zip.file('word/_rels/document2.xml.rels', zip.file('word/_rels/document.xml.rels')!.asText())
    zip.remove('word/_rels/document.xml.rels')
    const renamed = editZip(zip.generate({ type: 'uint8array' }), {
      '[Content_Types].xml': xml => xml.replace('/word/document.xml', '/word/document2.xml'),
      '_rels/.rels': xml => xml.replace('word/document.xml', 'word/document2.xml'),
    })

    const bytes = await readOfficeFile(toFile(renamed, '範本.docx'), 'docx')
    const parsed = parseTemplate('範本.docx', bytes)
    expect(parsed.variables).toEqual(['姓名', '課程', '日期'])
    const output = new PizZip(renderCertificate(parsed, { 姓名: '王小明', 課程: '課程', 日期: '日期' }))
    expect(output.file('word/document2.xml')!.asText()).toContain('王小明')
  })

  it('只顯示可預期的錯誤訊息', () => {
    expect(toUserMessage(new UserError('檔案超過 5 MB'))).toBe('檔案超過 5 MB')
    expect(toUserMessage(new TypeError('x is not a function'))).not.toContain('function')
  })
})
