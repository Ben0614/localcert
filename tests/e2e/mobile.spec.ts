import { expect, test } from '@playwright/test'
import { expectNoPageScroll, next, sample, uploadBoth } from './helpers'

test.use({ viewport: { width: 375, height: 812 } })

test('手機寬度可以走完流程，整頁不會左右捲動', async ({ page }) => {
  await page.goto('/')
  await expectNoPageScroll(page)
  await uploadBoth(page, sample('students-ok.xlsx'))
  await expectNoPageScroll(page)

  await next(page, '資料預檢')
  await expectNoPageScroll(page)
  const tableOverflow = await page.locator('.table-wrapper').evaluate(element => element.scrollWidth - element.clientWidth)
  expect(tableOverflow).toBeGreaterThan(0) // 只有表格在自己的區塊內捲動

  await next(page, '預覽')
  await expectNoPageScroll(page)
  await next(page, '產生下載')
  await page.getByTestId('generate').click()
  await expect(page.getByTestId('mock-send')).toBeVisible()
  await expectNoPageScroll(page)
})
