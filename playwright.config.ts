import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://localhost:4173'

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // 測試實際要部署的靜態輸出，而不是開發伺服器
  webServer: {
    command: 'npm run generate && npm run preview -- -l 4173',
    url: baseURL,
    timeout: 180_000,
  },
})
