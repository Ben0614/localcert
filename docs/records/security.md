# 資安紀錄

「實際結果」只填實際執行過的結果，沒有執行過的一律寫「尚未驗證」。

| 風險 | 防護措施 | 驗證方式 | 實際結果 | 證據檔案 |
|---|---|---|---|---|
| 裝到有漏洞的 SheetJS（npm 的 xlsx 0.18.5，CVE-2023-30533） | hook `check-xlsx.mjs` 阻擋從 npm 安裝；套件改從官方 CDN 安裝 | 用 PowerShell 和 Bash 工具各執行一次 `npm i xlsx --dry-run`；查詢實際安裝的版本與來源 | **修正前**：PowerShell 沒有被阻擋，Bash 被阻擋，因為 matcher 只寫了 `"Bash"`。**改為 `"Bash\|PowerShell"` 後**：兩者都被阻擋。實際安裝的是 0.20.3，來自 cdn.sheetjs.com。限制：hook 只管 Claude Code 的工具呼叫，人在終端機手動安裝不會被擋 | `chat/hook-powershell-before.jpg`、`chat/hook-powershell-after.jpg`、`logs/20261216-1542-hook-powershell.txt`、`logs/20261216-1542-hook-bash.txt`、`logs/20261216-1543-xlsx-source.txt` |
| 相依套件有已知漏洞 | `overrides` 指定 `tar`、`minimatch` 的修補版 | `npm audit` | 修補前 10 個（1 高、9 中），修補後 0 個。實作完成後重跑仍是 0 個 | `logs/20261216-1543-npm-audit-before.txt`、`logs/20261216-1543-npm-audit-after.txt`、`logs/20261216-1722-npm-audit.txt` |
| XSS：Excel 內容被當成 HTML 執行 | 一律用 `{{ }}` 顯示；ESLint 禁止 `v-html` | ESLint 檢查故意違規的程式碼；E2E 上傳含 `<img src=x onerror=alert(1)>` 的名單 | ESLint 有報錯。E2E 通過：預檢與預覽都顯示原文，頁面沒有產生圖片，也沒有跳出對話框。另外用 Word 開啟姓名為 `<b>張&範例</b>` 的證書，顯示為原文 | `logs/20261216-1543-eslint-security-rules.txt`、`logs/20261216-1723-test-e2e.txt`、`logs/20261216-1721-word-open.txt`、`screenshots/預檢中的HTML只顯示為文字.png`、`screenshots/預覽中的HTML只顯示為文字.png` |
| 名單被存進瀏覽器 | 資料只放記憶體；ESLint 禁止 localStorage、sessionStorage、indexedDB | ESLint 檢查故意違規的程式碼；E2E 檢查瀏覽器儲存空間 | ESLint 三種都有報錯。E2E 通過：完成整個流程後，localStorage、cookie、IndexedDB 是空的；sessionStorage 只有 vue-router 自動寫入的 `vue-router:scroll`（捲動位置），不含姓名與 Email。重新整理後資料消失。**獨立審查發現**：檔案讀取很慢時離開工具頁，名單會寫回記憶體，再進入時重新出現；修正後加入 E2E，測試通過 | `logs/20261216-1543-eslint-security-rules.txt`、`logs/20261216-1723-test-e2e.txt`、`logs/20261216-1756-test-e2e.txt` |
| 執行動態程式碼 | ESLint 禁止 `eval`、`new Function`；docxtemplater 只用預設的變數替換 | ESLint 檢查故意違規的程式碼；檢視 docxtemplater 的設定 | ESLint 對 `eval`、`new Function` 有報錯。檢視 `app/utils/template.ts`：沒有設定 `parser`，使用預設的變數替換，也沒有安裝 angular-expressions；單元測試確認 `{#姓名}`、`{@姓名}` 等標記會被拒絕 | `logs/20261216-1543-eslint-security-rules.txt`、`logs/20261216-1725-test.txt` |
| 名單被送出瀏覽器 | 不呼叫外部 API，資源全部打包在專案內 | E2E 檢查沒有任何對外請求 | E2E 通過：從上傳到模擬寄送，瀏覽器只向本站發出請求，模擬寄送期間沒有任何請求。**先前失敗兩次**：抓到的都是作者電腦的 AdGuard 注入的 `local.adguard.org`，只關閉視窗無效，停用防護後才通過。測試沒有放寬，也沒有加白名單 | `logs/20261216-1723-test-e2e.txt`（失敗）、`logs/20261216-1730-test-e2e.txt`（失敗）、`logs/20261216-1732-test-e2e.txt`（通過） |
| 惡意或異常的上傳檔案 | 檢查副檔名、`PK` 檔頭、檔案大小、解壓縮後大小 | 單元測試與 E2E；另外手動測試造假大小的 ZIP | 單元測試通過：副檔名、檔頭、5 MB、解壓縮 50 MB、內容類型與損壞檔案。**限制**：解壓縮大小看的是 ZIP 宣告的數字，可以造假繞過；實測三種造假檔（實際 100～300 MB）都在 2 秒內結束，分頁沒有當掉 | `logs/20261216-1725-test.txt`、`logs/20261216-1721-forged-zip.txt` |
| 錯誤訊息洩漏內部資訊 | 只顯示友善訊息，不顯示錯誤堆疊 | E2E 上傳損壞的檔案 | 通過：損壞的 `.docx` 只顯示中文說明；非預期的錯誤只顯示固定的中文說明（讀檔時為「檔案無法讀取，可能已經損壞」，其他為「處理時發生問題，請再試一次」） | `logs/20261216-1725-test.txt`、`logs/20261216-1723-test-e2e.txt` |
| 下載檔名含特殊字元 | 移除 `/ \ : * ? " < > \|` 等字元 | 單元測試 | 通過：移除特殊與控制字元、結尾句點，空白時使用「證書」，重複時加序號 | `logs/20261216-1725-test.txt` |
| 金鑰或密碼寫進程式碼 | 本專案不使用金鑰；`.env` 已列入 `.gitignore` | `/security-review` | 尚未驗證 | 無 |
| 範本用 `{@姓名}` 把 Excel 內容當成原始 XML 插入 | 上傳範本時拒絕 `@` 等特殊標記 | 單元測試 | 規劃時實測確認風險存在：docxtemplater 會插入未跳脫的 XML。防護已通過單元測試，上傳時就拒絕 | `logs/20261216-1607-design-probe.txt`、`logs/20261216-1725-test.txt` |
| 假造超大範圍的工作表 | 完整讀取後檢查實際範圍，超過 5000 列或 100 欄就擋住 | 單元測試 | 規劃時實測 `sheetRows` 會漏掉超出的列，改用 `nodim` 完整讀取。單元測試通過：移除範圍標籤、第 6000 列有資料時會拒絕，不會默默漏掉 | `logs/20261216-1626-design-probe-review2.txt`、`logs/20261216-1725-test.txt` |
