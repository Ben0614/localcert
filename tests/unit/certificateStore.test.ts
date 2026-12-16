import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useCertificateStore } from '../../app/stores/certificate'
import { parseRoster } from '../../app/utils/roster'
import { parseTemplate } from '../../app/utils/template'
import { makeRoster, readSample, templateWith } from './helpers'

const sampleTemplate = parseTemplate('範本.docx', readSample('certificate-template.docx'))
const loadRoster = (name: string) => parseRoster(name, readSample(name))
const getValues = (store: ReturnType<typeof useCertificateStore>, variable: string) =>
  store.certificates.map(certificate => certificate.values[variable])

beforeEach(() => {
  setActivePinia(createPinia())
})

/** 用範例檔案走到指定步驟 */
function startAt(step: number, roster = loadRoster('students-ok.xlsx')) {
  const store = useCertificateStore()
  store.setTemplate(sampleTemplate)
  store.goNext()
  store.setRoster(roster)
  while (store.step < step && !store.blocker) store.goNext()
  return store
}

/** 模擬已經產生 ZIP 並寄送 */
function addResults(store: ReturnType<typeof useCertificateStore>) {
  store.zip = new Uint8Array([1])
  store.sendResults = []
}

describe('依序完成步驟', () => {
  it('上傳範本與名單後才能前進', () => {
    const store = useCertificateStore()
    expect(store.blocker).toContain('範本')
    store.goNext()
    expect(store.step).toBe(1)

    store.setTemplate(sampleTemplate)
    store.goNext()
    expect(store.step).toBe(2)
    expect(store.blocker).toContain('名單')

    store.setRoster(loadRoster('students-ok.xlsx'))
    expect(store.blocker).toBeNull()
    expect(store.mapping).toEqual({ 姓名: 0, 課程: 1, 日期: 2 })
    expect([store.nameColumn, store.emailColumn]).toEqual([0, 3])
  })

  it('名稱不同的變數與姓名欄要由使用者選擇', () => {
    const store = useCertificateStore()
    store.setTemplate(parseTemplate('範本.docx', templateWith('{學員}')))
    store.goNext()
    store.setRoster(parseRoster('名單.xlsx', makeRoster([['學員姓名', '課程', '日期'], ['王小明', 'Excel', '今天']])))
    expect(store.blocker).toContain('學員')
    store.setMapping('學員', 0)
    expect(store.blocker).toContain('姓名欄')
    store.setNameColumn(0)
    expect(store.blocker).toBeNull()
    expect(store.hasDates).toBe(false)
  })

  it('欄名只有大小寫不同時，優先配對完全相同的', () => {
    const store = useCertificateStore()
    store.setTemplate(parseTemplate('範本.docx', templateWith('{name}{EMAIL}')))
    store.setRoster(parseRoster('名單.xlsx', makeRoster([['Name', 'name', 'Email'], ['ENG', '中文', 'a@example.com']])))
    expect(store.mapping).toMatchObject({ name: 1, EMAIL: 2 })
  })

  it('預估檔案超過 200 MB', () => {
    const store = useCertificateStore()
    store.setTemplate({ ...sampleTemplate, bytes: new Uint8Array(2 * 1024 * 1024) })
    store.goNext()
    const people = Array.from({ length: 150 }, (_, index) => [`學員${index}`, 'Excel', '今天'])
    store.setRoster(parseRoster('名單.xlsx', makeRoster([['姓名', '課程', '日期'], ...people])))
    expect(store.blocker).toContain('300 MB')
  })

  it('處理完所有問題才能離開預檢', () => {
    const store = startAt(5, loadRoster('students-error.xlsx'))
    expect(store.step).toBe(3)
    expect(store.blocker).toContain('2 個問題')
    store.editCell(3, 0, '李示範')
    store.removeRow(5)
    expect(store.removedCount).toBe(1)
    expect(store.rows.map(row => row.rowNumber)).toEqual([2, 3, 4, 6, 7, 8])
    expect(store.blocker).toBeNull()

    for (const row of [...store.rows]) store.removeRow(row.id)
    expect(store.blocker).toContain('沒有學員')
  })

  it('可以回到做過的步驟，但不能跳過沒做過的', () => {
    const store = startAt(4)
    expect(store.canGoTo(5)).toBe(false)
    store.goTo(2)
    expect(store.step).toBe(2)
    expect(store.rows).toHaveLength(5)
    store.goTo(4)
    expect(store.step).toBe(4)

    store.goTo(2)
    store.setMapping('課程', null)
    expect(store.canGoTo(4)).toBe(false)
  })

  it('產生期間不能切換步驟', () => {
    const store = startAt(5)
    store.isGenerating = true
    store.goTo(1)
    expect(store.step).toBe(5)
  })

  it('讀取檔案期間不能切換步驟', () => {
    const store = startAt(2)
    store.isReading = true
    store.goTo(1)
    store.goNext()
    expect(store.step).toBe(2)
  })
})

describe('產生的資料', () => {
  it('使用修改後的內容，同名加上序號', () => {
    const store = startAt(3)
    store.editCell(5, 0, ' 林示範 ')
    expect(store.certificates.map(({ fileName }) => fileName))
      .toEqual(['王小明.docx', '陳小美.docx', '王小明-2.docx', '林示範.docx', '張範例.docx'])
    expect(getValues(store, '姓名')[3]).toBe('林示範')
  })

  it('日期寫法套用到所有 Excel 日期，手動修改的除外', () => {
    const store = startAt(3)
    store.editCell(2, 2, '另行通知')
    store.editCell(3, 2, '2026-12-12') // 沒有改動，仍是日期
    store.setDateStyle('roc')
    expect(getValues(store, '日期')).toEqual(['另行通知', ...Array(4).fill('115年12月12日')])
  })

  it('確認為不同人後修改內容，確認會取消', () => {
    const row = ['王小明', 'Excel', '今天']
    const store = startAt(3, parseRoster('名單.xlsx', makeRoster([['姓名', '課程', '日期'], row, row, ['陳小美', 'Excel', '今天']])))
    expect(store.check.errorCount).toBe(1)
    store.confirmDistinct(3)
    expect(store.check.errorCount).toBe(0)
    store.editCell(3, 0, '陳小美')
    expect(store.check.rows.get(4)!.duplicateOf).toBe(3)
    store.editCell(3, 0, '王小明')
    expect(store.check.rows.get(3)!.duplicateOf).toBe(2)
  })
})

describe('回頭修改', () => {
  it.each<[string, (store: ReturnType<typeof useCertificateStore>) => void]>([
    ['範本', store => store.setTemplate(sampleTemplate)],
    ['名單', store => store.setRoster(loadRoster('students-ok.xlsx'))],
    ['對應', store => store.setMapping('課程', 0)],
    ['姓名欄', store => store.setNameColumn(1)],
    ['Email 欄', store => store.setEmailColumn(null)],
    ['日期寫法', store => store.setDateStyle('en')],
    ['儲存格', store => store.editCell(2, 0, '李示範')],
    ['移除', store => store.removeRow(2)],
    ['確認保留', store => store.confirmDistinct(2)],
  ])('變更%s後清除舊的 ZIP 與寄送結果', (_, change) => {
    const store = startAt(5)
    addResults(store)
    change(store)
    expect(store.zip).toBeNull()
    expect(store.sendResults).toBeNull()
  })

  it('更換範本時保留名單並重新配對', () => {
    const store = startAt(5)
    store.goTo(1)
    store.setTemplate(parseTemplate('新範本.docx', templateWith('{姓名}{時數}')))
    expect(store.rows).toHaveLength(5)
    expect(store.mapping).toEqual({ 姓名: 0, 時數: null, 課程: 1, 日期: 2 })
    expect(store.canGoTo(3)).toBe(false)
  })

  it('更換名單時清除修改與對應', () => {
    const store = startAt(3)
    store.editCell(2, 0, '李示範')
    store.removeRow(3)
    store.goTo(2)
    store.setMapping('課程', 0)
    store.setRoster(loadRoster('students-ok.xlsx'))
    expect(store.removedCount).toBe(0)
    expect(store.mapping.課程).toBe(1)
    expect(getValues(store, '姓名')[0]).toBe('王小明')
  })

  it('離開時清空所有資料', () => {
    const store = startAt(5)
    addResults(store)
    store.reset()
    expect(store).toMatchObject({ step: 1, template: null, roster: null, zip: null, sendResults: null, mapping: {} })
  })
})
