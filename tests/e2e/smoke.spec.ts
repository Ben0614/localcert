import { expect, test } from '@playwright/test'

test('介紹頁有預先渲染的內容', async ({ request }) => {
  const html = await (await request.get('/')).text()
  expect(html).toContain('data-testid="landing-page"')
})

test('工具頁只在瀏覽器渲染', async ({ page, request }) => {
  const html = await (await request.get('/app')).text()
  expect(html).not.toContain('data-testid="app-page"')

  await page.goto('/app')
  await expect(page.getByTestId('app-page')).toBeVisible()
})
