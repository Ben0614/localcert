# LocalCert 本機發證：證書批次產生器（前端 MVP）

給小型主辦單位（講師、工作坊、社團、補習班）使用的證書批次產生工具。
上傳 Word 範本與 Excel 名單，一次產生所有學員的證書，**名單資料全程留在瀏覽器，不上傳任何伺服器**。

這是應徵前端工程師的初試作品，建議實作時間 3～4 小時。重點是流程完整、可重現、資安有實測，而不是功能多。

## 技術棧

- Nuxt（最新穩定版）+ TypeScript
- 狀態管理：Pinia（或 composable，擇一並保持一致）
- Word 套版：docxtemplater + pizzip
- 讀取 Excel：SheetJS（`xlsx`）
- 打包下載：jszip + file-saver（或原生 Blob 下載）
- 單元測試：Vitest（資料預檢、檔名清理等純函式），覆蓋率輸出 lcov 供 SonarQube 讀取
- 程式碼品質：SonarQube（設定檔 `sonar-project.properties`，token 一律用環境變數 `SONAR_TOKEN`，不得寫進任何檔案）
- E2E 測試與 QA 錄影：Playwright
- 樣式：自選，需支援手機與桌機（RWD）

## 渲染策略（重要的技術取捨）

```ts
// nuxt.config.ts
routeRules: {
  '/': { prerender: true },   // 產品介紹頁：預先渲染，利於 SEO
  '/app': { ssr: false },     // 工具頁：純前端，只在瀏覽器執行
  '/app/**': { ssr: false },  // 工具頁的子路徑（若有）
}
```

- `/app` 和 `/app/**` 都要寫：`/app/**` 不一定涵蓋 `/app` 本身，兩條都寫最保險
- 頁面檔名與 routeRules 一律用小寫（Nuxt 比對 routeRules 時區分大小寫）
- 工具頁用到的 docxtemplater、SheetJS、File API 只能在瀏覽器執行
- 用 `nuxi generate` 輸出靜態網站，不需要伺服器

## 核心流程（/app）

1. 上傳 Word 範本（.docx）→ 自動偵測 `{姓名}`、`{課程}`、`{日期}` 等變數
   - 範本變數用中文（目標使用者是非技術人員），程式內部的變數與函式名稱用英文
   - 若範本中出現全形括號 `｛姓名｝`（中文輸入法常見），要提示使用者改成半形 `{姓名}`
2. 上傳 Excel 名單（.xlsx）→ 用下拉選單將每個變數對應到 Excel 欄位（同名欄位自動配對）
3. 資料預檢 → 標出空白、重複、超過長度的資料，可直接在表格中修改後重新檢查
   - 「重複」指所有欄位都相同的整列資料；只有姓名相同視為同名不同人，不算錯誤
   - 姓名長度上限 10 個字（範例範本實測：10 個字剛好單行顯示，再長會換行）
4. 預覽單張證書的填入結果
5. 批次產生 → 顯示進度 → 每人一個 .docx（依姓名命名）→ 打包 ZIP 下載
   - 同名不同人是合理情況：檔名重複時加上序號（例如 `王小明-2.docx`），不得互相覆蓋

每一步都要處理：表單驗證、載入中、成功、失敗狀態。未完成前一步不能進入下一步。

## MVP 範圍

**要做（最多三項核心功能）**
1. 欄位偵測與對應
2. 資料預檢與就地修正
3. 批次產生與 ZIP 打包

**模擬（Mock，畫面上必須明確標示「模擬寄送，未實際發信」）**
- Email 欄位格式檢查 + 寄送前確認畫面（誰會收到哪張證書）
- 按下寄送後呼叫 Mock 函式（setTimeout 回傳假結果），不連接任何外部服務

**刻意不做（不要自行加上）**
- PDF 轉檔（需要伺服器端 LibreOffice，會破壞「資料不上傳」原則）
- 實際寄信、帳號系統、證書防偽查驗、任何後端

## 資安要求（必須遵守）

- **不得把名單資料送出瀏覽器**：不呼叫任何外部 API，不載入 Google Analytics 等第三方追蹤
- **不從外部載入資源**：字型、圖示、腳本都要打包在專案內，不使用 Google Fonts 等外部 CDN（E2E 測試會檢查沒有任何對外請求）
- **不存進 localStorage / sessionStorage / IndexedDB**：資料只存在記憶體，關閉頁面即消失
- **防 XSS**：Excel 內容一律用 `{{ }}` 文字插值顯示，**禁止使用 `v-html`**
- **檔案檢查**：限制副檔名（.docx、.xlsx），並檢查檔頭是否為 zip 格式（`PK` 簽章）；部分電腦上瀏覽器回報的 MIME 類型可能是空的，不能只靠 MIME 判斷；限制檔案大小（例如 5 MB）；docx 本質上是 zip，要防過大或壓縮炸彈；解析失敗時顯示友善錯誤訊息，不顯示原始錯誤堆疊
- **docxtemplater 只用預設的簡單變數替換**，不使用 angular-expressions 等可執行表達式的解析器
- **SheetJS 不要用 npm 上的 `xlsx@0.18.5`**（有已知漏洞 CVE-2023-30533 等），請從官方 CDN 安裝修補後的版本：`npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`
- **不得把任何金鑰、密碼寫進程式碼**；本專案不應需要任何金鑰
- 下載檔名要清理（移除 `/ \ : * ? " < > |` 等字元），避免路徑問題

## 測試資料

- 放在 `public/samples/`：範例 Word 範本 `certificate-template.docx`（已提供，變數為 `{姓名}`、`{課程}`、`{日期}`）、一份正常的 Excel 名單（其中兩位同名但 Email 不同）、一份故意有錯誤的 Excel 名單（空白、重複、過長、Email 格式錯誤、含 `<img src=x onerror=alert(1)>` 的儲存格）
- **只能用虛構姓名與假 Email**（例如 `student01@example.com`），不得使用真實個資

## 開發流程

1. **需求規劃**：用 Superpowers 的 brainstorming 釐清需求，結果寫成 `docs/plan.md`
2. **規格**：用 OpenSpec 的 `/openspec-propose` 依 `docs/plan.md` 寫規格與任務清單，確認後才實作
3. **實作**：用 `/openspec-apply-change` 依 OpenSpec 的任務清單實作。不要另外再產生一份 Superpowers 實作計畫，任務清單只以 OpenSpec 為準
4. **E2E 測試**：用 Playwright 為核心流程寫 E2E 測試，至少涵蓋一條正常流程和一條異常流程
5. **審查**：`/code-review` 檢查正確性，`/security-review` 檢查資安
6. **QA 錄影**：用 Playwright 開啟錄影，跑一次完整 QA，影片與測試計畫保留在 `docs/qa/`
7. **程式碼品質**：我會自己用 SonarQube 掃描，再把要處理的問題交給你修正；修正前後的報告保留在 `docs/quality/`
8. **README、合併、commit 與 push**

OpenSpec 以 2.4.1 版為準，skills 安裝在使用者家目錄，不在專案內。換電腦時先執行 `openspec init --tools claude --scope global`。若版本不同、找不到上述名稱，請使用對應 propose、apply 的 skill 或指令。

## 工作方式

- 在功能分支上開發（例如 `feat/mvp`），不要直接在 main 上寫程式，`/code-review` 才有差異可以比對
- 每次只做一個步驟，完成後說明改了哪些檔案、為什麼這樣設計
- 不要自行增加上面沒列的功能
- 元件拆分清楚：頁面負責流程，元件負責單一步驟，邏輯（解析、預檢、產生）放在 composables 或 utils，方便測試
- 程式碼註解與 UI 文字用繁體中文
- 每完成一個任務，執行 `npm run lint` 和 `npm run test`，全部通過才算完成
- 互動元素加上穩定的 `data-testid`，方便 Playwright 測試

## 紀錄規則（初試要繳交的證據）

開發過程中請自動留下以下紀錄，全部放在 `docs/records/`，並跟著程式碼一起 commit：

- **指令輸出**：執行 hook 測試、`lint`、`test`、`test:e2e`、`npm audit`、`/security-review` 等驗證時，把完整輸出存成 `docs/records/logs/<YYYYMMDD-HHmm>-<名稱>.txt`，第一行寫執行的指令、時間與使用的工具（Bash 或 PowerShell）
- **AI 協作日誌** `docs/records/ai-log.md`：發生以下情況時新增一筆，欄位為日期、情境、我的要求、AI 原本的產出、問題或決定、最後怎麼處理、證據檔案
  - 我否決或修改了你的提議
  - 你的產出被發現有錯誤或不安全（不論是誰發現的）
  - 被 ESLint、hook、`/code-review`、`/security-review` 或 SonarQube 擋下或指出問題
  - 明顯節省大量時間的步驟
- **資安紀錄** `docs/records/security.md`：維護風險對照表，欄位為風險、防護措施、驗證方式、實際結果、證據檔案
- **資安驗證截圖**：用 Playwright 截取驗證畫面（例如錯誤標示、XSS 內容只顯示為純文字、模擬寄送標示），存到 `docs/records/screenshots/`，檔名描述畫面內容

紀錄原則：
- 照實記錄，不得美化，也不得省略你自己的錯誤
- 「實際結果」只能填實際執行得到的結果，沒有執行過的寫「尚未驗證」
- 紀錄中不得出現真實個資、token、密碼

## 強制規則（不得修改或繞過）

以下設定用來強制執行上面的資安要求，**不得修改、關閉，也不得用 `eslint-disable` 或 `// NOSONAR` 註解繞過**。若規則擋住了你，請改寫程式碼，或停下來問我。

- `eslint.config.mjs`：禁止 `v-html`、禁止使用 localStorage / sessionStorage / indexedDB、禁止 `eval` 類動態執行
- `.claude/hooks/check-xlsx.mjs`：阻擋從 npm 安裝 `xlsx`，只允許官方 CDN 版本
- 專案建立時請安裝 Nuxt ESLint 模組（`npx nuxi module add eslint`），並在 `package.json` 加上 `lint` 指令
