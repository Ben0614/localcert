import { expect, test, type Page } from '@playwright/test'
import { expectNoPageScroll, next, sample, uploadBoth, uploadTemplate } from './helpers'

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

/** 有提示文字時，「下一步」仍在「上一步」的同一行右側 */
async function expectFooterInOneRow(page: Page) {
  await expect(page.getByTestId('blocker')).toBeVisible()
  const previous = (await page.getByTestId('previous').boundingBox())!
  const nextButton = (await page.getByTestId('next').boundingBox())!
  expect(nextButton.x).toBeGreaterThan(previous.x + previous.width)
  expect(Math.abs((nextButton.y + nextButton.height / 2) - (previous.y + previous.height / 2))).toBeLessThan(1)
}

test('手機寬度出現提示時，「下一步」不會被擠到下一行', async ({ page }) => {
  await page.goto('/app')
  await expectFooterInOneRow(page)
  await uploadTemplate(page)
  await next(page, '名單與對應')
  await expectFooterInOneRow(page)
  await page.getByTestId('upload-xlsx').setInputFiles(sample('students-error.xlsx'))
  await next(page, '資料預檢')
  await expectFooterInOneRow(page)
})
