# 資安紀錄

「實際結果」只填實際執行過的結果，沒有執行過的一律寫「尚未驗證」。

| 風險 | 防護措施 | 驗證方式 | 實際結果 | 證據檔案 |
|---|---|---|---|---|
| 裝到有漏洞的 SheetJS（npm 的 xlsx 0.18.5，CVE-2023-30533） | hook `check-xlsx.mjs` 阻擋從 npm 安裝；套件改從官方 CDN 安裝 | 用 PowerShell 和 Bash 工具各執行一次 `npm i xlsx --dry-run`；查詢實際安裝的版本與來源 | **修正前**：PowerShell 沒有被阻擋，Bash 被阻擋，因為 matcher 只寫了 `"Bash"`。**改為 `"Bash\|PowerShell"` 後**：兩者都被阻擋。實際安裝的是 0.20.3，來自 cdn.sheetjs.com。限制：hook 只管 Claude Code 的工具呼叫，人在終端機手動安裝不會被擋 | `chat/hook-powershell-before.jpg`、`chat/hook-powershell-after.jpg`、`logs/20261216-1542-hook-powershell.txt`、`logs/20261216-1542-hook-bash.txt`、`logs/20261216-1543-xlsx-source.txt` |
| 相依套件有已知漏洞 | `overrides` 指定 `tar`、`minimatch` 的修補版 | `npm audit` | 修補前 10 個（1 高、9 中），修補後 0 個 | `logs/20261216-1543-npm-audit-before.txt`、`logs/20261216-1543-npm-audit-after.txt` |
| XSS：Excel 內容被當成 HTML 執行 | 一律用 `{{ }}` 顯示；ESLint 禁止 `v-html` | ESLint 檢查故意違規的程式碼；E2E 上傳含 `<img src=x onerror=alert(1)>` 的名單 | ESLint 有報錯。畫面上的實際顯示尚未驗證（功能未實作） | `logs/20261216-1543-eslint-security-rules.txt` |
| 名單被存進瀏覽器 | 資料只放記憶體；ESLint 禁止 localStorage、sessionStorage、indexedDB | ESLint 檢查故意違規的程式碼；E2E 檢查瀏覽器儲存空間 | ESLint 三種都有報錯。E2E 尚未驗證 | `logs/20261216-1543-eslint-security-rules.txt` |
| 執行動態程式碼 | ESLint 禁止 `eval`、`new Function`；docxtemplater 只用預設的變數替換 | ESLint 檢查故意違規的程式碼；檢視 docxtemplater 的設定 | ESLint 對 `eval`、`new Function` 有報錯。docxtemplater 尚未驗證（功能未實作） | `logs/20261216-1543-eslint-security-rules.txt` |
| 名單被送出瀏覽器 | 不呼叫外部 API，資源全部打包在專案內 | E2E 檢查沒有任何對外請求 | 尚未驗證 | 無 |
| 惡意或異常的上傳檔案 | 檢查副檔名、`PK` 檔頭、檔案大小、解壓縮後大小 | 單元測試與 E2E | 尚未驗證（功能未實作） | 無 |
| 錯誤訊息洩漏內部資訊 | 只顯示友善訊息，不顯示錯誤堆疊 | E2E 上傳損壞的檔案 | 尚未驗證（功能未實作） | 無 |
| 下載檔名含特殊字元 | 移除 `/ \ : * ? " < > \|` 等字元 | 單元測試 | 尚未驗證（功能未實作） | 無 |
| 金鑰或密碼寫進程式碼 | 本專案不使用金鑰；`.env` 已列入 `.gitignore` | `/security-review` | 尚未驗證 | 無 |
