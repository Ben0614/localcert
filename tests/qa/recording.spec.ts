import { expect, test, type Locator, type Page } from '@playwright/test'
import { expectNoPageScroll, next, readCertificates, sample, uploadTemplate } from '../e2e/helpers'
import { readSample, templateWith } from '../unit/helpers'

const HTML_COURSE = '<img src=x onerror=alert(1)>'

let startedAt = 0
test.beforeEach(({ page: _page }) => {
  startedAt = Date.now()
})

// 測試名稱就是影片檔名。失敗時也會存檔，照實保留當時的畫面
test.afterEach(async ({ page }, testInfo) => {
  await page.close()
  await page.video()!.saveAs(`docs/qa/${testInfo.title}.webm`)
})

/** 步驟名稱加上影片中的時間，對應 docs/qa/test-plan.md 的案例編號 */
function step(title: string, body: () => Promise<void>) {
  const seconds = Math.floor((Date.now() - startedAt) / 1000)
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return test.step(`[${time}] ${title}`, body)
}

/** 平順捲到畫面中央，並停留一下讓人看清楚 */
async function show(target: Locator, milliseconds = 2000) {
  await target.evaluate(element => element.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  await target.page().waitForTimeout(milliseconds)
}

async function type(target: Locator, text: string) {
  await show(target, 800)
  await target.click()
  await target.pressSequentially(text, { delay: 350 })
  await target.blur()
}

async function generate(page: Page) {
  const download = page.waitForEvent('download')
  await page.getByTestId('generate').click()
  const zip = await download
  expect(zip.suggestedFilename()).toBe('證書.zip')
  return readCertificates(zip)
}

async function sendAll(page: Page, count: number) {
  const panel = page.getByTestId('mock-send')
  await expect(panel).toContainText('模擬寄送，未實際發信')
  await show(panel.getByText('模擬寄送，未實際發信'), 3000)
  await show(page.getByTestId('send'), 1500)
  await page.getByTestId('send').click()
  await expect(page.getByTestId('mock-send-status')).toHaveText('模擬寄送中…')
  await expect(page.getByTestId('mock-send-status')).toHaveText(`已完成 ${count} 位的模擬寄送`)
  await expect(panel.getByText('模擬成功')).toHaveCount(count)
  await expect(panel).toContainText('模擬寄送，未實際發信')
  await show(panel.getByText('模擬寄送，未實際發信'), 3000)
}

test('01-正常流程-從介紹頁到模擬寄送', async ({ page }) => {
  await step('N1 介紹頁進入工具', async () => {
    await page.goto('/')
    await expect(page.getByTestId('landing-page')).toContainText('名單不會上傳')
    await page.waitForTimeout(2500)
    await show(page.getByRole('heading', { name: '五個步驟完成' }), 2500)
    await show(page.getByTestId('start'), 1000)
    await page.getByTestId('start').click()
    await expect(page.getByTestId('step-heading')).toContainText('上傳範本')
    await expect(page.getByTestId('next')).toBeDisabled()
    await page.waitForTimeout(2000)
  })

  await step('N2 上傳範本並偵測變數', async () => {
    await uploadTemplate(page)
    await expect(page.getByTestId('variables').getByRole('listitem')).toHaveText(['姓名', '課程', '日期'])
    await show(page.getByTestId('variables'), 2500)
    await next(page, '名單與對應')
  })

  await step('N3 上傳名單、自動配對、選民國年', async () => {
    await page.waitForTimeout(1000)
    await page.getByTestId('upload-xlsx').setInputFiles(sample('students-ok.xlsx'))
    await expect(page.getByTestId('people-count')).toHaveText('共 5 人')
    await expect(page.getByText('自動配對')).toHaveCount(3)
    await page.waitForTimeout(2500)
    await show(page.getByTestId('date-style'), 1500)
    await page.getByTestId('date-style-roc').check()
    await page.waitForTimeout(2000)
    await next(page, '資料預檢')
  })

  await step('N4 預檢通過，同名不同人不算重複', async () => {
    await expect(page.getByTestId('check-summary')).toContainText('可以產生 5 張證書')
    await expect(page.getByTestId('cell-2-0')).toHaveValue('王小明')
    await expect(page.getByTestId('cell-4-0')).toHaveValue('王小明')
    await page.waitForTimeout(2000)
    await show(page.getByTestId('row-4'), 2500)
    await next(page, '預覽')
  })

  await step('N5 預覽並切換學員', async () => {
    const marks = page.getByTestId('preview').locator('mark')
    await expect(marks).toHaveText(['王小明', 'Excel 入門工作坊', '115年12月12日'])
    await show(page.getByTestId('preview'), 2500)
    await page.getByTestId('preview-next').click()
    await expect(marks).toHaveText(['陳小美', 'Excel 入門工作坊', '115年12月12日'])
    await page.waitForTimeout(2000)
    await page.getByTestId('preview-previous').click()
    await expect(page.getByTestId('preview-position')).toHaveText('第 1 位，共 5 位')
    await page.waitForTimeout(1500)
    await next(page, '產生下載')
  })

  await step('N6 產生並下載 ZIP', async () => {
    await page.waitForTimeout(1500)
    const certificates = await generate(page)
    expect(Object.keys(certificates)).toEqual(['王小明.docx', '陳小美.docx', '王小明-2.docx', '林測試.docx', '張範例.docx'])
    for (const text of Object.values(certificates)) {
      expect(text).toContain('115年12月12日')
      expect(text).not.toMatch(/undefined|[{}]/)
    }
    await expect(page.getByTestId('generate-status')).toContainText('已完成 5 份')
    await show(page.getByTestId('generate-status'), 2500)
  })

  await step('N7 模擬寄送', () => sendAll(page, 5))
})

test('02-異常流程-名單錯誤與就地修正', async ({ page }) => {
  let hasDialog = false
  page.on('dialog', (dialog) => {
    hasDialog = true
    return dialog.accept()
  })
  const summary = page.getByTestId('check-summary')

  await step('E1 擋住有問題的名單', async () => {
    await page.goto('/app')
    await uploadTemplate(page)
    await page.waitForTimeout(1500)
    await next(page, '名單與對應')
    await page.getByTestId('upload-xlsx').setInputFiles(sample('students-error.xlsx'))
    await expect(page.getByTestId('people-count')).toHaveText('共 7 人')
    await page.waitForTimeout(2000)
    await next(page, '資料預檢')
    await expect(summary).toContainText('必須處理：2 個')
    await expect(summary).toContainText('提醒：2 個')
    await page.waitForTimeout(2500)
    await expect(page.getByTestId('row-3')).toContainText('請填寫姓名')
    await expect(page.getByTestId('row-5')).toContainText('與第 4 列相同')
    await show(page.getByTestId('row-4'), 3000)
    await expect(page.getByTestId('row-6')).toContainText('姓名較長')
    await expect(page.getByTestId('row-7')).toContainText('Email 格式錯誤')
    await show(page.getByTestId('row-7'), 3000)
    await expect(page.getByTestId('next')).toBeDisabled()
    await expect(page.getByTestId('blocker')).toContainText('還有 2 個問題')
    await show(page.getByTestId('blocker'), 2500)
  })

  await step('E2 HTML 只顯示為文字', async () => {
    const course = page.getByLabel('第 8 列課程')
    await expect(course).toHaveValue(HTML_COURSE)
    await show(course, 3000)
  })

  await step('E3 就地修正空白姓名', async () => {
    await type(page.getByLabel('第 3 列姓名'), '李示範')
    await expect(page.getByTestId('row-3')).not.toContainText('必須處理')
    await expect(summary).toContainText('必須處理：1 個')
    await page.waitForTimeout(1500)
    await show(summary)
  })

  await step('E4 重複列確認為不同人', async () => {
    await show(page.getByTestId('confirm-5'))
    await page.getByTestId('confirm-5').click()
    await expect(page.getByTestId('row-5')).not.toContainText('相同')
    await expect(summary).toContainText('可以產生 7 張證書')
    await show(summary)
    await show(page.getByTestId('row-5'))
  })

  await step('E5 改為移除重複列', async () => {
    await page.getByTestId('remove-5').click()
    await expect(page.getByTestId('row-5')).toHaveCount(0)
    await expect(summary).toContainText('已移除 1 列')
    await expect(summary).toContainText('可以產生 6 張證書')
    await show(summary, 2500)
    await next(page, '預覽')
  })

  await step('E6 預覽中的 HTML 也只顯示為文字', async () => {
    for (let index = 0; index < 5; index++) {
      await page.getByTestId('preview-next').click()
      await page.waitForTimeout(500)
    }
    await expect(page.getByTestId('preview')).toContainText(HTML_COURSE)
    await show(page.getByTestId('preview'), 3000)
    await expect(page.locator('img')).toHaveCount(0)
    expect(hasDialog).toBe(false)
    await next(page, '產生下載')
  })

  await step('E7 產生證書，Email 錯誤的學員不列入寄送', async () => {
    await page.waitForTimeout(1000)
    const certificates = await generate(page)
    expect(Object.keys(certificates)).toEqual(['王小明.docx', '李示範.docx', '陳小美.docx', '這是一個超過十個字的姓名.docx', '林測試.docx', '張範例.docx'])
    await expect(page.getByTestId('mock-send-skipped')).toContainText('第 7 列')
    await page.waitForTimeout(1500)
    await show(page.getByTestId('mock-send-skipped'), 3000)
    await sendAll(page, 5)
  })
})

test('03-異常流程-檔案損壞或格式不符', async ({ page }) => {
  const upload = async (kind: 'docx' | 'xlsx', name: string, content: Uint8Array | string, message: string) => {
    await page.getByTestId(`upload-${kind}`).setInputFiles({ name, mimeType: '', buffer: Buffer.from(content) })
    await expect(page.getByTestId(`upload-${kind}-error`)).toContainText(message)
    await page.waitForTimeout(3500)
  }
  const corrupted = 'PK\u0003\u0004 broken'

  await step('F1 損壞的 Word 範本', async () => {
    await page.goto('/app')
    await page.waitForTimeout(1500)
    await upload('docx', '損壞.docx', corrupted, '檔案無法讀取，可能已經損壞')
    await expect(page.getByTestId('next')).toBeDisabled()
  })

  await step('F2 副檔名不符（PDF）', () =>
    upload('docx', '文件.pdf', '%PDF-1.7', '只接受 Word 文件（.docx）'))

  await step('F3 Excel 改名成 .docx', () =>
    upload('docx', '名單.docx', readSample('students-ok.xlsx'), '這不是有效的 Word 文件（.docx），請確認選對檔案'))

  await step('F4 範本使用全形括號', () =>
    upload('docx', '全形括號.docx', templateWith('｛姓名｝'), '全形括號'))

  await step('F5 上傳正確範本後錯誤消失，再失敗時保留原檔', async () => {
    await uploadTemplate(page)
    await expect(page.getByTestId('upload-docx-error')).toHaveCount(0)
    await page.waitForTimeout(2000)
    await upload('docx', '損壞.docx', corrupted, '檔案無法讀取，可能已經損壞')
    await expect(page.getByTestId('upload-docx-status')).toHaveText('仍在使用：certificate-template.docx')
    await expect(page.getByTestId('next')).toBeEnabled()
    await next(page, '名單與對應')
  })

  await step('F6 文字檔改名成 .xlsx', async () => {
    await page.waitForTimeout(1000)
    await upload('xlsx', '名單.xlsx', '姓名,課程,日期', '這不是有效的 Excel 名單（.xlsx）')
    await expect(page.getByTestId('next')).toBeDisabled()
    await show(page.getByTestId('blocker'), 2500)
  })
})

test('04-手機寬度-完整流程', async ({ page }) => {
  await step('M1 介紹頁進入工具', async () => {
    await page.goto('/')
    await expectNoPageScroll(page)
    await page.waitForTimeout(2500)
    await page.getByTestId('start').click()
    await expect(page.getByTestId('step-heading')).toContainText('上傳範本')
    await page.waitForTimeout(1500)
  })

  await step('M2 上傳範本與名單、選民國年', async () => {
    await uploadTemplate(page)
    await show(page.getByTestId('variables'))
    await next(page, '名單與對應')
    await page.getByTestId('upload-xlsx').setInputFiles(sample('students-ok.xlsx'))
    await expect(page.getByTestId('people-count')).toHaveText('共 5 人')
    await expectNoPageScroll(page)
    await page.waitForTimeout(2000)
    await show(page.getByTestId('date-style'), 1000)
    await page.getByTestId('date-style-roc').check()
    await page.waitForTimeout(2000)
    await next(page, '資料預檢')
  })

  await step('M3 預檢表格只在自己的區塊內捲動', async () => {
    await expect(page.getByTestId('check-summary')).toContainText('可以產生 5 張證書')
    await expectNoPageScroll(page)
    await page.waitForTimeout(2000)
    const table = page.locator('.table-wrapper')
    await table.evaluate(element => element.scrollTo({ left: element.scrollWidth, behavior: 'smooth' }))
    await page.waitForTimeout(2000)
    expect(await table.evaluate(element => element.scrollLeft)).toBeGreaterThan(0)
    await expect(page.getByTestId('row-2').getByRole('rowheader')).toBeInViewport({ ratio: 1 })
    await table.evaluate(element => element.scrollTo({ left: 0, behavior: 'smooth' }))
    await page.waitForTimeout(1500)
    await next(page, '預覽')
  })

  await step('M4 預覽並切換學員', async () => {
    await expectNoPageScroll(page)
    await page.waitForTimeout(2000)
    await page.getByTestId('preview-next').click()
    await expect(page.getByTestId('preview')).toContainText('陳小美')
    await page.waitForTimeout(2000)
    await next(page, '產生下載')
  })

  await step('M5 產生 ZIP 與模擬寄送', async () => {
    await page.waitForTimeout(1000)
    expect(Object.keys(await generate(page))).toHaveLength(5)
    await expect(page.getByTestId('generate-status')).toContainText('已完成 5 份')
    await page.waitForTimeout(1500)
    await sendAll(page, 5)
    await expectNoPageScroll(page)
  })
})
