import { expect, test } from '@playwright/test'
import { expectNoPageScroll, next, sample, uploadBoth } from './helpers'

test.use({ viewport: { width: 375, height: 812 } })

test('手機寬度不用捲動表格，就看得到哪一列有問題', async ({ page }) => {
  await uploadBoth(page, sample('students-error.xlsx'))
  await next(page, '資料預檢')
  for (const [row, label] of [[3, '必須處理'], [5, '必須處理'], [6, '提醒'], [7, '提醒']] as const) {
    const marker = page.getByTestId(`row-${row}`).getByRole('rowheader').getByText(label)
    await marker.scrollIntoViewIfNeeded()
    await expect(marker).toBeInViewport({ ratio: 1 })
  }
  expect(await page.locator('.table-wrapper').evaluate(element => element.scrollLeft)).toBe(0)

  // 捲到最右邊處理重複時，列號仍然看得到
  await page.getByRole('button', { name: '是不同人，保留' }).scrollIntoViewIfNeeded()
  await expect(page.getByTestId('row-5').getByRole('rowheader')).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: 'docs/records/screenshots/手機寬度處理重複資料.png' })
})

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
