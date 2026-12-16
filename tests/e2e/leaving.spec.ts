import { expect, test } from '@playwright/test'
import { makeRoster } from '../unit/helpers'
import { next, sample, uploadBoth, uploadTemplate } from './helpers'

test('產生途中可以取消，不會下載，之後可以重新開始', async ({ page }) => {
  const people = Array.from({ length: 300 }, (_, index) => [`學員${index + 1}`, 'Excel', '2026-12-12'])
  const buffer = Buffer.from(makeRoster([['姓名', '課程', '日期'], ...people]))
  await uploadBoth(page, { name: '三百人.xlsx', mimeType: '', buffer })
  await next(page, '資料預檢')
  await next(page, '預覽')
  await next(page, '產生下載')

  let downloads = 0
  page.on('download', () => downloads++)
  await page.getByTestId('generate').click()
  await expect(page.getByTestId('generate')).toBeDisabled()
  await expect(page.getByTestId('step-1')).toBeDisabled()
  await expect(page.getByTestId('previous')).toBeDisabled()
  await page.getByTestId('cancel').click()
  await expect(page.getByTestId('generate-status')).toHaveText('已取消，沒有下載任何檔案')
  expect(downloads).toBe(0)

  await page.getByTestId('generate').click()
  await expect(page.getByTestId('generate-status')).toContainText('已完成 300 份')
  await expect.poll(() => downloads).toBe(1)
})

test('離開前先確認，確認後清空資料', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('start').click()
  await uploadTemplate(page)
  await next(page, '名單與對應')
  await page.getByTestId('upload-xlsx').setInputFiles(sample('students-ok.xlsx'))
  await expect(page.getByTestId('people-count')).toBeVisible()

  const messages: string[] = []
  let accept = false
  page.on('dialog', (dialog) => {
    messages.push(dialog.type())
    return accept ? dialog.accept() : dialog.dismiss()
  })

  // 取消時留在原本的步驟。goBack 會等待沒有發生的換頁，所以改由頁面執行
  await page.evaluate(() => history.back())
  await expect.poll(() => messages).toEqual(['confirm'])
  await expect(page).toHaveURL(/\/app$/)
  await expect(page.getByTestId('people-count')).toHaveText('共 5 人')

  await page.evaluate(() => location.reload()).catch(() => {})
  await expect.poll(() => messages).toEqual(['confirm', 'beforeunload'])
  await expect(page.getByTestId('people-count')).toHaveText('共 5 人')

  accept = true
  await page.getByRole('link', { name: '回介紹頁' }).click()
  await expect(page.getByTestId('landing-page')).toBeVisible()
  await page.getByTestId('start').click()
  await expect(page.getByTestId('step-heading')).toContainText('上傳範本')
  await expect(page.getByTestId('next')).toBeDisabled()
})

test('讀取檔案期間鎖住步驟，離開後不會把名單寫回來', async ({ page }) => {
  await page.goto('/app')
  await uploadTemplate(page)
  await next(page, '名單與對應')
  // 模擬讀取很慢的檔案，例如雲端硬碟
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer
    File.prototype.arrayBuffer = async function () {
      await new Promise(resolve => setTimeout(resolve, 1000))
      Object.assign(window, { isRead: true })
      return original.call(this)
    }
  })
  await page.getByTestId('upload-xlsx').setInputFiles(sample('students-ok.xlsx'))
  await expect(page.getByTestId('upload-xlsx-status')).toHaveText('正在讀取名單…')
  await expect(page.getByTestId('previous')).toBeDisabled()
  await expect(page.getByTestId('step-1')).toBeDisabled()

  await page.getByRole('link', { name: '回介紹頁' }).click()
  await expect(page.getByTestId('landing-page')).toBeVisible()
  await page.waitForFunction(() => 'isRead' in window)
  await page.getByTestId('start').click()
  await uploadTemplate(page)
  await next(page, '名單與對應')
  await expect(page.getByTestId('people-count')).toHaveCount(0)
})

test('沒有上傳名單時，離開不會提醒', async ({ page }) => {
  let hasDialog = false
  page.on('dialog', (dialog) => {
    hasDialog = true
    return dialog.accept()
  })
  await page.goto('/app')
  await uploadTemplate(page)
  await page.getByRole('link', { name: '回介紹頁' }).click()
  await expect(page.getByTestId('landing-page')).toBeVisible()
  expect(hasDialog).toBe(false)
})
