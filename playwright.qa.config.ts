import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config'

// QA 錄影專用（npm run qa:video），不影響平常的 npm run test:e2e。
// 無介面執行，影片只有頁面內容，不會錄到桌面、其他程式或瀏覽器外框。
export default defineConfig({
  ...base,
  testDir: 'tests/qa',
  timeout: 180_000,
  workers: 1, // 一次錄一支，避免搶 CPU 造成掉格
  reporter: [['list', { printSteps: true }]],
  projects: [
    {
      name: '桌機',
      grepInvert: /04-/,
      use: {
        ...devices['Desktop Chrome'],
        headless: true,
        viewport: { width: 1280, height: 720 },
        video: { mode: 'on', fps: 15, size: { width: 1280, height: 720 } },
      },
    },
    {
      name: '手機寬度',
      grep: /04-/, // grep 也會比對專案名稱，所以用編號而不用「手機」
      use: {
        ...devices['Desktop Chrome'],
        headless: true,
        viewport: { width: 375, height: 812 },
        // 影片寬度必須是偶數，所以用 2 倍像素密度錄成 750 寬。
        // 只設定 deviceScaleFactor 時影片仍是 1 倍，其餘會補成灰色，要加上啟動參數
        deviceScaleFactor: 2,
        launchOptions: { args: ['--force-device-scale-factor=2'] },
        video: { mode: 'on', fps: 15, size: { width: 750, height: 1624 } },
      },
    },
  ],
})
