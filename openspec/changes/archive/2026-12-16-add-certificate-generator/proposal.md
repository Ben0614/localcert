# Proposal

## Why

小型主辦單位（講師、工作坊、社團、補習班）發證書時，常常要打開 Word 一張一張改名字，費時又容易出錯，而線上工具多半要求把學員名單上傳到伺服器。LocalCert 讓他們用自己的 Word 範本和 Excel 名單，在瀏覽器裡一次產生所有證書，名單不離開電腦。

目前專案只有骨架：介紹頁與工具頁都只有標題。需求與設計已在 `docs/plan.md` 定案，本變更據此實作 MVP。

## What Changes

- 工具頁 `/app` 新增五步流程：上傳範本、上傳名單與對應、資料預檢、預覽、批次產生與下載。前一步未完成不能進入下一步。
- 從 Word 範本自動偵測變數，與 Excel 欄名自動配對，不寫死欄位。
- 名單中的 Excel 日期可統一選擇四種寫法，包含民國年與英文。
- 產生前檢查空白、整列重複、姓名過長與 Email 格式，可以就地修改或移除。
- 每人產生一份 `.docx`，依姓名命名並打包成 ZIP，不會互相覆蓋，也不提供不完整的 ZIP。
- 新增模擬寄送，全程標示「模擬寄送，未實際發信」，不連接任何服務。
- 介紹頁 `/` 補上用途、步驟與隱私承諾。
- 上傳檔案前先檢查格式與大小，並以自動化測試證明名單沒有送出或存進瀏覽器。
- 範例名單 `students-ok.xlsx` 的日期改成真正的 Excel 日期。

不包含：PDF 轉檔、實際寄信、帳號、證書防偽查驗、任何後端、網頁上的 Word 版面預覽、線上部署。

## Capabilities

### New Capabilities

- `template-upload`：上傳 Word 範本、偵測變數，並指出不支援的寫法
- `roster-import`：讀取 Excel 名單、對應欄位、選擇日期寫法
- `roster-check`：找出名單問題，就地修改、移除或確認保留
- `certificate-preview`：顯示單張證書的文字，並可下載單張
- `certificate-generation`：批次產生證書、命名、打包與下載
- `mock-email-delivery`：模擬寄送的確認與結果
- `issuing-workflow`：五步流程的進出限制、回頭修改、離開頁面、手機與無障礙操作
- `data-protection`：檔案檢查、名單不外送也不留存、安全顯示內容與錯誤
- `landing-page`：產品介紹頁

### Modified Capabilities

無。`openspec/specs/` 目前沒有既有規格。

## Impact

- **程式碼**：`app/pages/index.vue`、`app/pages/app.vue`；新增 `app/components/`、`app/stores/`、`app/utils/`。
- **測試**：新增 `tests/unit/` 與 `tests/e2e/` 的測試；`smoke.spec.ts` 使用的 `landing-page`、`app-page` 測試識別碼要保留。
- **範例資料**：`scripts/generate-samples.mjs` 與重新產生的 `public/samples/students-ok.xlsx`。
- **相依套件**：不新增。docxtemplater、PizZip、SheetJS、JSZip、Pinia 都已安裝。
- **不變更**：`eslint.config.mjs` 與 `.claude/hooks/check-xlsx.mjs` 的強制規則。
- **文件與紀錄**：`README.md`、`docs/records/`、`docs/qa/`。
- **測試環境**：作者電腦上的 AdGuard 會在測試頁面注入請求，執行 E2E 前要排除 localhost。
