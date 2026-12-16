import { describe, expect, it } from 'vitest'
import { cleanText, getCellText, parseRoster } from '../../app/utils/roster'
import { editZip, makeRoster, readSample } from './helpers'

const SHEET = 'xl/worksheets/sheet1.xml'
const DATE = 46368 // Excel 序號，等於 2026-12-12
const parse = (bytes: Uint8Array) => parseRoster('名單.xlsx', bytes)
const people = (count: number) => Array.from({ length: count }, (_, index) => [`學員${index + 1}`])

/** 讀取單一儲存格 */
function parseCell(value: unknown, format?: string) {
  return parse(makeRoster([['姓名', '資料'], ['王小明', { value, format }]])).rows[0]!.cells[1]!
}

describe('讀取名單', () => {
  it('範例名單', () => {
    const roster = parse(readSample('students-ok.xlsx'))
    expect(roster.headers).toEqual(['姓名', '課程', '日期', 'Email'])
    expect(roster.rows).toHaveLength(5)
    expect(roster.rows[0]).toMatchObject({ rowNumber: 2, confirmedDistinct: false })
    expect(roster.rows[0]!.cells.map(cell => getCellText(cell, 'roc')))
      .toEqual(['王小明', 'Excel 入門工作坊', '115年12月12日', 'student01@example.com'])
  })

  it('夾雜空白列時不遺漏學員，列號與 Excel 相同', () => {
    const rows: string[][] = people(494)
    for (let index = 19; index < 520; index += 20) rows.splice(index, 0, index % 40 === 19 ? [] : ['  '])
    const roster = parse(makeRoster([['姓名'], ...rows]))
    expect(roster.rows).toHaveLength(494)
    expect(roster.rows.at(-1)!.cells).toEqual([{ text: '學員494' }])
    expect(roster.rows.at(-1)!.rowNumber).toBe(520) // 最後一個空白列在第 521 列
  })

  it.each([
    ['只有欄名', [['姓名', '課程']], '沒有資料'],
    ['空的工作表', [[]], '沒有資料'],
    ['欄名重複', [['姓名', '姓名'], ['王小明', '陳小美']], '「姓名」重複'],
    ['缺少欄名', [['姓名', ''], ['王小明', 'A001']], '第 B 欄'],
    ['超過 500 人', [['姓名'], ...people(501)], '501 人'],
    ['超過 100 欄', [Array.from({ length: 101 }, (_, index) => `欄${index}`), ['王小明']], '範圍超過'],
  ])('拒絕：%s', (_, rows, message) => {
    expect(() => parse(makeRoster(rows))).toThrow(message)
  })

  it('剛好 500 人可以使用', () => {
    expect(parse(makeRoster([['姓名'], ...people(500)])).rows).toHaveLength(500)
  })

  it('忽略沒有欄名也沒有資料的欄', () => {
    const roster = parse(makeRoster([['姓名', '', '課程'], ['王小明', '', 'Excel']]))
    expect(roster.headers).toEqual(['姓名', '課程'])
    expect(roster.rows[0]!.cells).toEqual([{ text: '王小明' }, { text: 'Excel' }])
  })

  it('檔案沒有記錄範圍時，不會默默漏掉後面的列', () => {
    const bytes = editZip(makeRoster([['姓名'], ['王小明']]), {
      [SHEET]: xml => xml.replace(/<dimension[^>]*\/>/, '')
        .replace('</sheetData>', '<row r="6000"><c r="A6000" t="str"><v>最後一位</v></c></row></sheetData>'),
    })
    expect(() => parse(bytes)).toThrow('範圍超過 5000 列')
  })
})

describe('讀取儲存格', () => {
  it.each([
    ['日期', 'yyyy/m/d'],
    ['民國年', '[$-404]e/m/d'],
    ['民國年全名', '[$-404]ggge"年"m"月"d"日"'],
    ['日期加時間', 'm/d/yy h:mm'],
    ['長日期', '[$-F800]dddd, mmmm dd, yyyy'],
    ['年月', 'yyyy"年"m"月"'],
  ])('%s 視為日期', (_, format) => {
    expect(getCellText(parseCell(DATE, format), 'zh')).toBe('2026年12月12日')
  })

  it('讀不到格式代碼的東亞日期仍視為日期', () => {
    const bytes = editZip(makeRoster([['日期'], [{ value: DATE, format: 'm/d/yy' }]]), {
      'xl/styles.xml': xml => xml.replace(/<xf numFmtId="[1-9]\d*"/g, '<xf numFmtId="57"'),
    })
    expect(getCellText(parse(bytes).rows[0]!.cells[0]!, 'roc')).toBe('115年12月12日')
  })

  it.each([
    ['開頭為零的編號', 7, '000', '007'],
    ['一般數字', DATE, undefined, '46368'],
    ['小數', 1.5, '0.00', '1.50'],
    ['時間', 0.75, 'h:mm', '18:00'],
    ['時數', 1.25, '[h]:mm', '30:00'],
    ['直接輸入的民國年', '115年12月12日', undefined, '115年12月12日'],
    ['空白、換行與控制字元', ' 王\r\n小\u0007明　', undefined, '王 小明'],
    ['HTML', '<img src=x onerror=alert(1)>', undefined, '<img src=x onerror=alert(1)>'],
  ])('%s 使用顯示的文字', (_, value, format, expected) => {
    expect(parseCell(value, format)).toEqual({ text: expected })
  })

  it.each([
    ['3小時', 3, 'General"小時"'],
    ['共3小時', 3, '"共"General"小時"'],
    ['1.5 hr', 1.5, 'General\\ "hr"'],
    ['-2小時', -2, 'General"小時"'],
    ['0小時', 0, 'General"小時"'],
    ['負2', -2, 'General"小時";"負"General'],
    ['3少', 3, '[>=10]General"多";General"少"'],
    ['General 3', 3, '"General "General""'],
  ])('通用格式加上文字：%s', (expected, value, format) => {
    expect(parseCell(value, format)).toEqual({ text: expected })
  })

  it('中文時間不會變成 1899 年', () => {
    for (const id of [14, 32, 33, 55, 56]) {
      const bytes = editZip(makeRoster([['時間'], [{ value: 18.5 / 24, format: 'h:mm' }]]), {
        'xl/styles.xml': xml => xml.replace(/<xf numFmtId="[1-9]\d*"/g, `<xf numFmtId="${id}"`),
      })
      expect(parse(bytes).rows[0]!.cells[0], `格式 ${id}`).toEqual({ problem: 'time-only' })
    }
  })

  it.each([
    ['12小時', '[$-404]0"小時"'],
    ['12小時', '[$-404]General"小時"'],
    ['1,200', '[$-zh-TW]#,##0'],
    ['NT$12', '[$NT$-404]#,##0'],
  ])('地區代碼不會變成 $：%s（%s）', (expected, format) => {
    expect(parseCell(expected === '1,200' ? 1200 : 12, format)).toEqual({ text: expected })
  })

  it.each([
    ['王老師', '王', '[$-404]@"老師"'],
    ['無', '無', '[DBNum1][$-404]General'],
    ['請假', '請假', 'General"小時"'],
    ['王小明', '王小明', '[$-404]0;[$-404]-0'],
  ])('文字儲存格套用地區代碼時，不會變成 #NUM!：%s', (expected, value, format) => {
    expect(parseCell(value, format)).toEqual({ text: expected })
  })

  it.each([
    ['中文數字', 12, '[DBNum1][$-404]General'],
    ['中文數字加單位', 12, '[DBNum1]0"小時"'],
    ['中文數字的時間', 0.5, '[DBNum1][$-404]h"時"mm"分"'],
  ])('%s 標記為無法讀取', (_, value, format) => {
    expect(parseCell(value, format)).toEqual({ problem: 'chinese-number' })
  })

  it('上午/下午的時間擋下，同時有日期時只保留日期', () => {
    expect(parseCell(0.75, '上午/下午h"時"mm"分"')).toEqual({ problem: 'time-only' })
    expect(getCellText(parseCell(DATE + 0.75, 'yyyy/m/d 上午/下午 hh:mm'), 'iso')).toBe('2026-12-12')
  })

  it('引號中的 aaa 不是星期格式', () => {
    expect(parseCell(12, '"aaa"0')).toEqual({ text: 'aaa12' })
  })

  it('方括號中的內容不會影響日期與星期的判斷', () => {
    expect(getCellText(parseCell(DATE, '[$-404]yyyy/m/d'), 'iso')).toBe('2026-12-12')
    expect(parseCell(DATE, '[$-404]aaaa')).toEqual({ problem: 'weekday-only' })
  })

  it.each([
    ['[', DATE],
    ['[$-', 12],
  ])('格式代碼有大量未成對的「%s」時不會卡住', (text, value) => {
    const bytes = makeRoster([['姓名'], [{ value, format: text.repeat(100_000) }]])
    const start = performance.now()
    // 不論接受或拒絕，都不能讓頁面卡住
    try { parse(bytes) }
    catch { /* 格式代碼不完整，可能會被擋下 */ }
    expect(performance.now() - start).toBeLessThan(2000)
  })

  it('移除不完整的 Unicode 字元，保留完整的罕用字', () => {
    expect(cleanText('王\uD83D小\uDE00明')).toBe('王小明')
    expect(cleanText('𠮷野👩\u200D🎓')).toBe('𠮷野👩\u200D🎓')
  })

  it('只有看不見的字元視為空白', () => {
    expect(parseCell('\u200B\u200D')).toEqual({ text: '' })
    expect(parseCell('👩\u200D🎓')).toEqual({ text: '👩\u200D🎓' })
  })

  it.each([['中文星期', '[$-404]aaaa'], ['英文星期', 'dddd']])('%s 標記為無法讀取', (_, format) => {
    expect(parseCell(DATE, format)).toEqual({ problem: 'weekday-only' })
  })

  it('公式錯誤標記為無法讀取', () => {
    const bytes = editZip(makeRoster([['姓名', '課程'], ['王小明', 1]]), {
      [SHEET]: xml => xml.replace(/<c r="B2"[^>]*>.*?<\/c>/, '<c r="B2" t="e"><v>#N/A</v></c>'),
    })
    expect(parse(bytes).rows[0]!.cells[1]).toEqual({ problem: 'formula-error' })
  })
})
