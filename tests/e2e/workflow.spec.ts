import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { editZip, DOCUMENT, makeRoster, readSample } from '../unit/helpers'
import { next, readCertificates, readDocument, sample, uploadBoth, uploadTemplate } from './helpers'

test('正常流程：從介紹頁走到下載 ZIP 與模擬寄送', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('start').click()
  await expect(page.getByTestId('step-heading')).toContainText('上傳範本')
  await expect(page.getByTestId('next')).toBeDisabled()
  await expect(page.getByTestId('blocker')).toContainText('請先上傳 Word 範本')

  await uploadTemplate(page)
  await expect(page.getByTestId('variables').getByRole('listitem')).toHaveText(['姓名', '課程', '日期'])
  await next(page, '名單與對應')
  await expect(page.getByTestId('step-heading')).toBeFocused()

  await page.getByTestId('upload-xlsx').setInputFiles(sample('students-ok.xlsx'))
  await expect(page.getByTestId('people-count')).toHaveText('共 5 人')
  await expect(page.getByText('自動配對')).toHaveCount(3)
  await page.getByRole('radio', { name: '115年12月12日' }).check()

  await next(page, '資料預檢')
  await expect(page.getByTestId('check-summary')).toContainText('可以產生 5 張證書')

  await next(page, '預覽')
  await expect(page.getByTestId('preview-position')).toHaveText('第 1 位，共 5 位')
  await expect(page.getByTestId('preview').locator('mark')).toHaveText(['王小明', 'Excel 入門工作坊', '115年12月12日'])
  await expect(page.getByTestId('preview-previous')).toBeDisabled()
  await page.getByTestId('preview-next').click()
  await expect(page.getByTestId('preview')).toContainText('陳小美')
  const singleDownload = page.waitForEvent('download')
  await page.getByTestId('download-one').click()
  const single = await singleDownload
  expect(single.suggestedFilename()).toBe('陳小美.docx')
  const singleText = await readDocument(await readFile(await single.path()))

  await next(page, '產生下載')
  const zipDownload = page.waitForEvent('download')
  await page.getByTestId('generate').click()
  const zip = await zipDownload
  expect(zip.suggestedFilename()).toBe('證書.zip')
  await expect(page.getByTestId('generate-status')).toContainText('已完成 5 份')
  await expect(page.getByTestId('generate-status')).toBeFocused()

  const certificates = await readCertificates(zip)
  expect(Object.keys(certificates)).toEqual(['王小明.docx', '陳小美.docx', '王小明-2.docx', '林測試.docx', '張範例.docx'])
  for (const [fileName, text] of Object.entries(certificates)) {
    expect(text).toContain(fileName.replace(/(-2)?\.docx$/, ''))
    expect(text).toContain('「Excel 入門工作坊」')
    expect(text).toContain('115年12月12日')
    expect(text).not.toMatch(/undefined|[{}]/)
  }
  expect(certificates['陳小美.docx']).toBe(singleText)

  const againDownload = page.waitForEvent('download')
  await page.getByTestId('download-again').click()
  expect(await readFile(await (await againDownload).path())).toEqual(await readFile(await zip.path()))

  const mockSend = page.getByTestId('mock-send')
  await expect(mockSend).toContainText('模擬寄送，未實際發信')
  await expect(mockSend.getByRole('row').filter({ hasText: 'student03@example.com' })).toContainText('王小明-2.docx')
  await page.getByTestId('send').click()
  await expect(page.getByTestId('mock-send-status')).toHaveText('模擬寄送中…')
  await expect(page.getByTestId('mock-send-status')).toBeFocused()
  // 切換步驟再回來，也不能重複寄送
  await page.getByTestId('step-4').click()
  await page.getByTestId('step-5').click()
  await expect(page.getByTestId('send')).toBeDisabled()
  await expect(page.getByTestId('mock-send-status')).toHaveText('已完成 5 位的模擬寄送')
  await expect(mockSend).toContainText('模擬寄送，未實際發信')
  await expect(mockSend.getByText('模擬成功')).toHaveCount(5)
})

test('異常流程：擋住有問題的名單，就地修正後繼續', async ({ page }) => {
  await uploadBoth(page, sample('students-error.xlsx'))
  await expect(page.getByTestId('date-style')).toHaveCount(0) // 日期都是文字
  await next(page, '資料預檢')

  const summary = page.getByTestId('check-summary')
  await expect(summary).toContainText('必須處理：2 個')
  await expect(summary).toContainText('提醒：2 個')
  await expect(page.getByTestId('next')).toBeDisabled()
  await expect(page.getByTestId('blocker')).toContainText('還有 2 個問題')
  await expect(page.getByTestId('row-3')).toContainText('請填寫姓名')
  await expect(page.getByTestId('row-5')).toContainText('與第 4 列相同')
  await expect(page.getByTestId('row-6')).toContainText('姓名較長')
  await expect(page.getByTestId('row-7')).toContainText('Email 格式錯誤')
  await page.screenshot({ path: 'docs/records/screenshots/預檢標示錯誤與提醒.png', fullPage: true })

  const name = page.getByLabel('第 3 列姓名')
  await name.fill('   ')
  await name.blur()
  await expect(name).toHaveValue('')
  await expect(summary).toContainText('必須處理：2 個')
  await name.fill('李示範')
  await name.blur()
  await expect(summary).toContainText('必須處理：1 個')

  await page.getByRole('button', { name: '移除第 5 列' }).click()
  await expect(page.getByTestId('row-5')).toHaveCount(0)
  await expect(page.getByLabel('第 6 列姓名')).toBeVisible()
  await expect(summary).toContainText('已移除 1 列')
  await expect(summary).toContainText('可以產生 6 張證書')
  await expect(summary).toBeFocused()

  await next(page, '預覽')
  await next(page, '產生下載')
  await page.getByTestId('generate').click()
  await expect(page.getByTestId('mock-send-skipped')).toContainText('第 7 列')
  await expect(page.getByTestId('send')).toContainText('5 位')

  // 回頭修改後，舊的 ZIP 不能再下載
  await page.getByTestId('step-3').click()
  await page.getByLabel('第 3 列姓名').fill('陳示範')
  await page.getByLabel('第 3 列姓名').blur()
  await page.getByTestId('step-5').click()
  await expect(page.getByTestId('generate')).toBeVisible()
  await expect(page.getByTestId('download-again')).toHaveCount(0)
})

test('預覽保留範本中的換行與定位點，數字與 Excel 顯示相同', async ({ page }) => {
  const template = editZip(readSample('certificate-template.docx'), {
    [DOCUMENT]: xml => xml.replace('{姓名}', '學員</w:t><w:br/><w:t>{姓</w:t><w:br/><w:t>名}</w:t><w:tab/><w:t>同學'),
  })
  const roster = makeRoster([['姓名', '課程', '日期'], ['王小明', 'Excel', { value: 12, format: '[$-404]0"小時"' }]])
  await page.goto('/app')
  await page.getByTestId('upload-docx').setInputFiles({ name: '換行.docx', mimeType: '', buffer: Buffer.from(template) })
  await next(page, '名單與對應')
  await page.getByTestId('upload-xlsx').setInputFiles({ name: '時數.xlsx', mimeType: '', buffer: Buffer.from(roster) })
  await next(page, '資料預檢')
  await expect(page.getByTestId('cell-2-2')).toHaveValue('12小時')
  await next(page, '預覽')
  const preview = page.getByTestId('preview')
  await expect(preview.locator('mark')).toHaveText(['王小明', 'Excel', '12小時'])
  expect(await preview.innerText()).toMatch(/學員\n王小明\s同學/)
})

test('重複的資料可以確認保留', async ({ page }) => {
  await uploadBoth(page, sample('students-error.xlsx'))
  await next(page, '資料預檢')
  await page.getByTestId('confirm-5').click()
  await expect(page.getByTestId('row-5')).not.toContainText('相同')
  await expect(page.getByTestId('check-summary')).toContainText('必須處理：1 個')
})

test('上傳失敗時顯示中文原因，並保留原本的檔案', async ({ page }) => {
  await page.goto('/app')
  const corrupted = { name: '損壞.docx', mimeType: '', buffer: Buffer.from('PK\u0003\u0004 broken') }
  await page.getByTestId('upload-docx').setInputFiles(corrupted)
  const error = page.getByRole('alert')
  await expect(error).toContainText('檔案無法讀取，可能已經損壞')
  await expect(page.getByTestId('next')).toBeDisabled()

  await uploadTemplate(page)
  await expect(error).toHaveCount(0)
  await page.getByTestId('upload-docx').setInputFiles({ ...corrupted, name: '文件.pdf' })
  await expect(error).toContainText('只接受 Word 文件（.docx）')
  await expect(page.getByTestId('upload-docx-status')).toHaveText('仍在使用：certificate-template.docx')
  await expect(page.getByTestId('next')).toBeEnabled()
})

test('更換名單前先確認，取消時保留修改', async ({ page }) => {
  await uploadBoth(page, sample('students-ok.xlsx'))
  await next(page, '資料預檢')
  await page.getByLabel('第 2 列姓名').fill('李示範')
  await page.getByLabel('第 2 列姓名').blur()
  await page.getByTestId('step-2').click()

  page.once('dialog', dialog => dialog.dismiss())
  await page.getByTestId('upload-xlsx').setInputFiles(sample('students-error.xlsx'))
  await expect(page.getByTestId('upload-xlsx-status')).toHaveText('仍在使用：students-ok.xlsx')
  await page.getByTestId('step-3').click()
  await expect(page.getByLabel('第 2 列姓名')).toHaveValue('李示範')

  await page.getByTestId('step-2').click()
  page.once('dialog', dialog => dialog.accept())
  await page.getByTestId('upload-xlsx').setInputFiles(sample('students-error.xlsx'))
  await expect(page.getByTestId('people-count')).toHaveText('共 7 人')
})

test('沒有選擇 Email 欄時不顯示模擬寄送', async ({ page }) => {
  await uploadBoth(page, sample('students-ok.xlsx'))
  await page.getByLabel('Email 欄（可不選）').selectOption('不使用 Email')
  await next(page, '資料預檢')
  await next(page, '預覽')
  await next(page, '產生下載')
  await page.getByTestId('generate').click()
  await expect(page.getByTestId('download-again')).toBeVisible()
  await expect(page.getByTestId('mock-send')).toHaveCount(0)
})
