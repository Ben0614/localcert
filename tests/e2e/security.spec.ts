import { expect, test, type Page } from '@playwright/test'
import { next, sample, uploadBoth } from './helpers'

const HTML_COURSE = '<img src=x onerror=alert(1)>'

async function generateAll(page: Page) {
  await uploadBoth(page, sample('students-ok.xlsx'))
  await next(page, '資料預檢')
  await next(page, '預覽')
  await next(page, '產生下載')
  await page.getByTestId('generate').click()
  await expect(page.getByTestId('send')).toBeVisible()
}

async function sendAll(page: Page) {
  await page.getByTestId('send').click()
  await expect(page.getByTestId('mock-send-status')).toContainText('已完成')
}

test('完整流程沒有對外請求', async ({ page, baseURL }) => {
  // 使用安全軟體時，它可能會在頁面注入請求。請排除 localhost，不要在這裡加白名單
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  page.on('websocket', socket => requests.push(socket.url()))

  await generateAll(page)
  const requestsBeforeSend = requests.length
  await sendAll(page)

  expect(requests.length).toBe(requestsBeforeSend) // 模擬寄送沒有任何請求
  const external = requests.filter(url => !url.startsWith(`${baseURL}/`) && !url.startsWith(`blob:${baseURL}/`))
  expect(external).toEqual([])
})

test('名單不留在儲存空間', async ({ page, context }) => {
  await generateAll(page)
  await sendAll(page)
  await page.screenshot({ path: 'docs/records/screenshots/模擬寄送標示與結果.png', fullPage: true })

  // 讓 vue-router 寫入捲動位置後再檢查
  page.on('dialog', dialog => dialog.accept())
  await page.getByRole('link', { name: '回介紹頁' }).click()
  await expect(page.getByTestId('landing-page')).toBeVisible()
  const session = await page.sessionStorage.items()
  const state = await context.storageState({ indexedDB: true })
  expect(session.map(({ name }) => name).filter(name => name !== 'vue-router:scroll')).toEqual([])
  expect(state).toEqual({ cookies: [], origins: [] })
  expect(JSON.stringify(session)).not.toMatch(/王小明|陳小美|student\d+|example\.com/)
})

test('名單不會交給瀏覽器的拼字檢查與整頁翻譯', async ({ page }) => {
  await uploadBoth(page, sample('students-ok.xlsx'))
  await next(page, '資料預檢')
  const name = page.getByTestId('cell-2-0')
  await expect(name).toHaveValue('王小明')
  expect(await name.evaluate((input: HTMLInputElement) => [input.spellcheck, input.translate])).toEqual([false, false])
})

test('重新整理後沒有先前的資料', async ({ page }) => {
  await uploadBoth(page, sample('students-ok.xlsx'))
  page.on('dialog', dialog => dialog.accept())
  await page.reload()
  await expect(page.getByTestId('step-heading')).toContainText('上傳範本')
  await expect(page.getByTestId('next')).toBeDisabled()
})

test('名單中的 HTML 只顯示為文字，不會執行', async ({ page }) => {
  let hasDialog = false
  page.on('dialog', (dialog) => {
    hasDialog = true
    return dialog.accept()
  })
  await uploadBoth(page, sample('students-error.xlsx'))
  await next(page, '資料預檢')
  const course = page.getByLabel('第 8 列課程')
  await expect(course).toHaveValue(HTML_COURSE)
  await course.scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'docs/records/screenshots/預檢中的HTML只顯示為文字.png', fullPage: true })

  await page.getByLabel('第 3 列姓名').fill('李示範')
  await page.getByLabel('第 3 列姓名').blur()
  await page.getByRole('button', { name: '移除第 5 列' }).click()
  await next(page, '預覽')
  for (let index = 0; index < 5; index++) await page.getByTestId('preview-next').click()
  await expect(page.getByTestId('preview-next')).toBeDisabled()
  await expect(page.getByTestId('preview')).toContainText(HTML_COURSE)
  await page.screenshot({ path: 'docs/records/screenshots/預覽中的HTML只顯示為文字.png', fullPage: true })

  await expect(page.locator('img')).toHaveCount(0)
  expect(hasDialog).toBe(false)
})
