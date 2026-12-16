# Design

## Context

動機見 `proposal.md`，完整的設計討論與取捨見 `docs/plan.md`，這裡只寫會影響實作的決策。

現況：

- Nuxt 4 骨架已建立，`/` 預先渲染，`/app` 與 `/app/**` 設定 `ssr: false`。兩個頁面都只有標題。
- docxtemplater、PizZip、SheetJS 0.20.3、JSZip、Pinia 已安裝。沒有安裝 file-saver，下載用瀏覽器原生的 Blob。
- Vitest 只設定 `tests/unit/**`，沒有 Nuxt 環境，也沒有自動引入。
- Playwright 測試 `nuxt generate` 的靜態輸出，不是開發伺服器。
- ESLint 禁止 `v-html`、三種瀏覽器儲存空間與動態執行，不能修改或繞過。

套件行為都在規劃時實測過，依據是 `docs/records/logs/` 中四份 `*-design-probe*.txt`。

## Goals / Non-Goals

**Goals:**

- 邏輯與畫面分開，規格中的規則大多能用單元測試驗證。
- 一份資料只有一個來源，預檢結果、檔名與步驟限制都由它計算得出。
- 500 人的名單在主執行緒產生時，畫面仍能更新。

**Non-Goals:**

- Web Worker、虛擬捲動、UI 框架、`docx-preview`、任何新套件。
- 支援條件、迴圈等進階範本語法。

## Decisions

### 1. 單頁流程與一個 Pinia store

`app/pages/app.vue` 依 store 的目前步驟顯示對應元件，網址不變。`app/stores/certificate.ts` 保存範本、名單、對應、日期寫法、目前步驟、產生狀態與 ZIP。

- 清除舊結果的規則集中在 store 的 action，元件不直接改狀態。
- 預檢問題、檔名清單、能否前進都是 computed，不另外保存。
- 範本位元組與 ZIP 用 `shallowRef`，避免深層追蹤。
- 「讀取中」與上傳錯誤放在元件內，其他步驟用不到。

考慮過用 composable 分散管理，但改一處要清除多處，容易漏掉。

### 2. 元件與邏輯的分工

| 位置 | 責任 |
|---|---|
| `components/StepIndicator.vue`、`FileUpload.vue`、`ColumnSelect.vue` | 共用的步驟指示、選檔與欄位選單 |
| `components/TemplateStep.vue`、`RosterStep.vue`、`CheckStep.vue`、`PreviewStep.vue`、`GenerateStep.vue`、`MockSendPanel.vue` | 各步驟的畫面 |
| `utils/uploadFile.ts` | 檔案檢查、可預期錯誤的類別與通用錯誤訊息 |
| `utils/template.ts` | 偵測變數、產生一份證書、取得預覽段落 |
| `utils/roster.ts`、`utils/formatDate.ts` | 讀取名單、清理儲存格、日期寫法 |
| `utils/checkRoster.ts` | 預檢規則 |
| `utils/fileName.ts` | 檔名清理與撞名處理 |
| `utils/generateZip.ts`、`utils/mockSend.ts`、`utils/downloadFile.ts` | 批次產生、模擬寄送、下載檔案 |

`utils` 不引用 store 或元件，並明確 `import` 需要的套件，Vitest 才能直接執行。

### 3. 儲存格保留原始意義

```ts
type Cell = { text: string } | { date: Date } | { problem: 'formula-error' | 'weekday-only' }
interface RosterRow { id: number, rowNumber: number, cells: Cell[], confirmedDistinct: boolean }
```

- 顯示文字由 `Cell` 與日期寫法計算，所以切換寫法不會蓋掉手動修改的內容。就地修改後，該格變成 `{ text }`。
- `cells` 的順序與欄名相同，變數對應也記錄欄位位置。不用欄名當鍵，避免欄名剛好是 `constructor` 這類物件內建名稱時出錯。
- `id` 在讀取時指定且不變，作為 `v-for` 的 key；移除一列後，輸入框才不會對錯人。
- 重複比對使用所有欄位的顯示文字。

### 4. 範本分兩次解析

直接用正常設定建立 docxtemplater 時，`｛姓名}` 會先丟出括號不成對的錯誤，無法說明真正原因。所以：

1. 先把分隔符號設成私用區字元（``、``），用 `getFullText()` 讀取各部件全文，自行檢查全形括號、標記與成對。
2. 通過後才用預設的 `{`、`}` 產生證書。

兩次都先移除 `docProps/` 文字節點中的大括號，並設定 `errorLogging: false`，避免錯誤堆疊印到 console。變數保留範本中的原始寫法作為替換用的 key，顯示與配對時才去除空白。

不使用 docxtemplater 的 `inspect-module`，因為它需要沒有安裝的 `lodash`。也不使用任何運算式解析器。

### 5. 產生一份證書只有一個函式

`template.ts` 的同一個函式供單張下載與批次使用。每次都從原始位元組重新建立，避免資料混到別人身上；產生前檢查每個變數都有值，缺少時丟錯，因為 docxtemplater 會印出 `undefined`。輸出指定 `DEFLATE`，否則檔案會變成三倍以上，大小預估也會失準。

### 6. 預覽段落用瀏覽器的 DOMParser

從主文件 XML 取出每個段落的文字，切成一般文字與填入值兩種片段，用 `{{ }}` 顯示。主文件路徑由 `[Content_Types].xml` 取得，不寫死 `word/document.xml`。

Node 沒有 DOMParser，所以這個函式由 E2E 驗證，不為此加入 jsdom。文字方塊與巢狀表格可能重複或漏字，畫面會註明以下載的檔案為準。

### 7. 讀取 Excel 的設定

- 用 `nodim: true`、`cellDates: true`、`cellNF: true` 讀取，再檢查實際範圍。不用 `sheetRows`，因為檔案沒有範圍標籤時，超出的列會消失且沒有跡象。
- 只有 SheetJS 回報為日期類型的儲存格才判斷格式代碼，否則 `General` 裡的 `e` 會被誤認成民國年。先移除引號與方括號的內容，含有年（`y`、`e`）或日（`d`、`dd`）就是日期；沒有代碼也視為日期；其餘（如 `h:mm`、`[h]:mm`）使用顯示文字。
- 只有星期的格式另外標記。`aaaa` 會被 SheetJS 回報為數字，`dddd` 回報為日期，兩種都要處理。
- 取日期一律用 UTC 的年月日。

### 8. 檔案檢查的順序

副檔名 → 5 MB → `PK` 檔頭 → 用 PizZip 開啟 → 加總宣告的解壓縮大小 → `[Content_Types].xml` 的內容類型 → 交給 docxtemplater 或 SheetJS。

解壓縮大小要讀取 PizZip 的內部欄位 `_data.uncompressedSize`，只在一個函式使用，並有單元測試，升級後失效會立刻發現。

### 9. 依時間讓出主執行緒

逐份產生，連續執行超過約 50 毫秒就讓出，更新進度並檢查是否取消。用時間而不是固定份數，圖片多的範本會自動變成一次一份。打包用 JSZip 的非同步功能，`.docx` 不再重複壓縮；打包後再檢查一次取消才下載。

考慮過 Web Worker，但範例範本在 Node 單份最慢約 31 毫秒，換到的好處不足以抵過訊息傳遞、錯誤與測試的成本。產生函式不依賴畫面，之後仍可搬過去。

### 10. 確認視窗用瀏覽器內建功能

重新上傳名單與站內離開用 `window.confirm`，重新整理與關閉分頁用 `beforeunload`。內建視窗可用鍵盤操作，也不需要自己處理焦點。

### 11. 可延後的需求

`docs/plan.md` 第 9 節列為「有時間再做」的項目，集中在 `tasks.md` 第 9 組。對應的需求各自獨立：

- `certificate-generation`：取消產生
- `issuing-workflow`：離開前確認
- `template-upload`：偵測不支援位置的變數
- `roster-import`：標記只有星期的儲存格

如果沒有做，封存變更前要從規格刪除該需求，並寫進 README 的已知限制，不能讓規格宣稱沒有的功能。

## Risks / Trade-offs

- [瀏覽器或手機比 Node 慢很多] → 以 500 人名單在瀏覽器實測並記錄；仍會卡再改用 Worker。
- [切到別的分頁時計時器變慢] → 不只依賴 `setTimeout` 讓出，實測確認。
- [ZIP 宣告的解壓縮大小可以造假] → 手動測試一次並照實記錄。影響只限使用者自己的分頁。
- [儲存格極多的活頁簿會讓畫面停頓] → 由 5 MB 與 50 MB 上限控制，正常名單不會遇到。
- [日期只用程式產生的檔案測過] → 請作者提供一份中文版 Excel 實際存檔的名單驗證。
- [AdGuard 會注入請求，讓對外請求的測試失敗] → 執行前排除 localhost，不放寬測試。
- [vue-router 會寫入 sessionStorage] → 只允許 `vue-router:scroll`，README 與 `security.md` 照實說明。
- [500 列可編輯表格可能變慢] → 離開欄位才更新；實測仍慢再處理。
