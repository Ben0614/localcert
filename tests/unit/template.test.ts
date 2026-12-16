import Docxtemplater from 'docxtemplater'
import PizZip from 'pizzip'
import { describe, expect, it, vi } from 'vitest'
import { parseTemplate, renderCertificate } from '../../app/utils/template'
import { DOCUMENT, editZip, readSample, templateWith } from './helpers'

const sample = readSample('certificate-template.docx')
const values = { 姓名: '王小明', 課程: 'Excel 入門工作坊', 日期: '2026-12-12' }
const parse = (bytes: Uint8Array) => parseTemplate('範本.docx', bytes)
const readText = (bytes: Uint8Array) => new Docxtemplater(new PizZip(bytes), {
  delimiters: { start: '', end: '' },
}).getFullText()

describe('偵測範本變數', () => {
  it('範例範本有三個變數', () => {
    expect(parse(sample).variables).toEqual(['姓名', '課程', '日期'])
  })

  it('自訂變數與重複的變數', () => {
    expect(parse(templateWith('{學員}{時數}{學員}')).variables).toEqual(['學員', '時數', '課程', '日期'])
  })

  it('包含頁首的變數', () => {
    const zip = new PizZip(sample)
    zip.file('word/header1.xml', '<?xml version="1.0"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>{證書編號}</w:t></w:r></w:p></w:hdr>')
    const bytes = editZip(zip.generate({ type: 'uint8array' }), {
      '[Content_Types].xml': xml => xml.replace('</Types>', '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/></Types>'),
    })
    const template = parse(bytes)
    expect(template.variables).toContain('證書編號')
    const output = new PizZip(renderCertificate(template, { ...values, 證書編號: 'A001' }))
    expect(output.file('word/header1.xml')!.asText()).toContain('A001')
  })

  it('Word 把變數拆成多段', () => {
    const template = parse(templateWith('{姓</w:t></w:r><w:r><w:t>名}'))
    expect(template.variables).toContain('姓名')
    expect(readText(renderCertificate(template, values))).toContain('茲證明王小明已完成')
  })

  it('變數名稱中間可以有符號', () => {
    const template = parse(templateWith('{姓名/單位}'))
    expect(template.variables).toContain('姓名/單位')
    expect(readText(renderCertificate(template, { ...values, '姓名/單位': '王小明／示範社' }))).toContain('王小明／示範社')
  })
})

describe('拒絕不能使用的範本', () => {
  it.each([
    ['沒有變數', editZip(sample, { [DOCUMENT]: xml => xml.replace(/\{[^{}]*\}/g, '文字') }), '找不到變數'],
    ['全形括號', templateWith('｛姓名｝'), '全形括號'],
    ['混用括號', templateWith('｛姓名}'), '全形括號'],
    ['原始 XML', templateWith('{@姓名}'), '{@姓名}'],
    ['迴圈', templateWith('{#姓名}'), '{#姓名}'],
    ['空白後的特殊標記', templateWith('{ @姓名}'), '不支援'],
    ['點', templateWith('{.}'), '{.}'],
    ['變更分隔符號', templateWith('{=[[ ]]=}'), '不支援'],
    ['空的括號', templateWith('{}'), '空的大括號'],
    ['沒有關閉', templateWith('{姓名'), '沒有成對'],
    ['雙層括號', templateWith('{{姓名}}'), '沒有成對'],
  ])('%s', (_, bytes, message) => {
    expect(() => parse(bytes)).toThrow(message)
  })

  it('章節附註中的變數', () => {
    const bytes = editZip(sample, {
      'word/endnotes.xml': xml => xml.replace('</w:endnotes>', '<w:endnote w:id="9"><w:p><w:r><w:t>{姓</w:t></w:r><w:r><w:t>名}</w:t></w:r></w:p></w:endnote></w:endnotes>'),
    })
    expect(() => parse(bytes)).toThrow('不支援的位置')
  })
})

describe('文字中有未跳脫的 > 時，仍會檢查標記', () => {
  it.each([
    ['全形括號', '｛姓名｝ >', '全形括號'],
    ['原始 XML', '{@姓名} >', '{@姓名}'],
    ['迴圈', '{#姓名}x{/姓名} >', '{#姓名}'],
    ['沒有關閉', '{姓名 >', '沒有成對'],
  ])('%s', (_, text, message) => {
    expect(() => parse(templateWith(text))).toThrow(message)
  })

  it('一般變數可以使用', () => {
    const template = parse(templateWith('{學號} > {姓名}'))
    expect(template.variables).toEqual(['學號', '姓名', '課程', '日期'])
    expect(readText(renderCertificate(template, { ...values, 學號: 'A01' }))).toContain('A01 > 王小明')
  })
})

describe('拒絕會產生錯誤證書的檔案', () => {
  it('變數放在文件屬性欄位', () => {
    const field = '<w:sdt><w:sdtPr><w:dataBinding w:xpath="/ns1:coreProperties[1]/ns0:title[1]" w:storeItemID="{6C3C8BC8-F283-45AE-878A-BAB7291924A1}"/><w:text/></w:sdtPr><w:sdtContent><w:r><w:t>$1</w:t></w:r></w:sdtContent></w:sdt>'
    const withField = (text: string) => editZip(sample, {
      [DOCUMENT]: xml => xml.replace('<w:body>', `<w:body><w:p>${field.replace('$1', text)}</w:p>`),
    })
    expect(() => parse(withField('{課程}'))).toThrow('「{課程}」放在 Word 的文件屬性欄位')
    expect(parse(withField('一般文字')).variables).toEqual(['姓名', '課程', '日期'])
  })

  it('有大量沒有結尾的屬性欄位標記時不會卡住', () => {
    const bytes = editZip(sample, {
      [DOCUMENT]: xml => xml.replace('</w:body>', `${'<w:dataBinding/>'.repeat(150_000)}</w:body>`),
    })
    const start = performance.now()
    parse(bytes)
    expect(performance.now() - start).toBeLessThan(2000)
  })

  it.each([
    ['半形', '{姓名}'],
    ['全形', '｛姓名｝'],
  ])('舊版文字藝術師中的變數（%s）', (_, text) => {
    const withWordArt = (content: string) => editZip(sample, {
      [DOCUMENT]: xml => xml.replace('<w:body>', `<w:body><w:p><w:r><w:pict><v:shape xmlns:v="urn:schemas-microsoft-com:vml"><v:textpath style="font-size:1pt" string="${content}"/></v:shape></w:pict></w:r></w:p>`),
    })
    expect(() => parse(withWordArt(text))).toThrow('文字藝術師')
    expect(parse(withWordArt('結業證書')).variables).toEqual(['姓名', '課程', '日期'])
  })

  it.each([
    ['docProps/app.xml', '處理文字'],
    ['word/styles.xml', '檢查不支援的位置'],
  ])('%s 有大量不完整的文字標記時不會卡住（%s）', (path) => {
    const bytes = editZip(sample, { [path]: xml => xml + '<w:t '.repeat(50_000) })
    const start = performance.now()
    // 不論接受或拒絕，都不能讓頁面卡住
    try { parse(bytes) }
    catch { /* 檔案不完整，可能會被擋下 */ }
    expect(performance.now() - start).toBeLessThan(2000)
  })

  it('內文不完整', () => {
    const bytes = editZip(sample, { [DOCUMENT]: xml => xml.slice(0, 3000) })
    expect(() => parse(bytes)).toThrow('可能已經損壞')
  })
})

describe('忽略文件屬性的括號', () => {
  it('內文改名後不要求屬性中的舊變數', () => {
    expect(parse(templateWith('{學員}')).variables).toEqual(['學員', '課程', '日期'])
  })

  it.each(['茲證明{姓名', '｛姓名｝ 結業證書'])('屬性是「%s」也能產生', (title) => {
    const template = parse(editZip(sample, {
      'docProps/core.xml': xml => xml.replace('結業證書範本', title),
    }))
    expect(readText(renderCertificate(template, values))).toContain('王小明')
  })

  it('屬性有大量特殊字元時不會卡住', () => {
    const bytes = editZip(sample, { 'docProps/core.xml': xml => xml + '>'.repeat(100_000) })
    const start = performance.now()
    parse(bytes)
    expect(performance.now() - start).toBeLessThan(2000)
  })
})

describe('產生一份證書', () => {
  it('填入所有變數，檔案有壓縮', () => {
    const output = renderCertificate(parse(sample), values)
    const text = readText(output)
    expect(text).toContain('茲證明王小明已完成「Excel 入門工作坊」課程')
    expect(text).toContain('頒發日期：2026-12-12')
    expect(text).not.toMatch(/[{}]|undefined/)
    expect(output.length).toBeLessThan(sample.length * 1.5)
  })

  it('大括號內有前後空白', () => {
    const template = parse(templateWith('{ 姓名 }'))
    expect(template.variables).toEqual(['姓名', '課程', '日期'])
    expect(readText(renderCertificate(template, values))).toContain('茲證明王小明已完成')
  })

  it('大括號內有不斷行空格', () => {
    const template = parse(templateWith('{姓名\u00A0}{學員\u00A0編號}'))
    expect(template.variables).toEqual(['姓名', '學員 編號', '課程', '日期'])
    expect(readText(renderCertificate(template, { ...values, '學員 編號': 'A01' }))).toContain('茲證明王小明A01已完成')
  })

  it('特殊字元以純文字保存', () => {
    const output = renderCertificate(parse(sample), { ...values, 姓名: '王&小明', 課程: '<img src=x onerror=alert(1)>' })
    const xml = new PizZip(output).file(DOCUMENT)!.asText()
    expect(xml).toContain('王&amp;小明')
    expect(xml).toContain('&lt;img src=x onerror=alert(1)&gt;')
  })

  it('缺少內容時失敗，錯誤堆疊不會印到 console', () => {
    const log = vi.spyOn(console, 'log')
    const error = vi.spyOn(console, 'error')
    expect(() => renderCertificate(parse(sample), { 姓名: '王小明', 課程: '課程' })).toThrow()
    expect(() => parse(templateWith('{姓名'))).toThrow()
    expect(log).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  })
})
