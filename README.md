# LocalCert 本機發證

給講師、工作坊、社團與補習班使用的證書批次產生器。上傳 Word 範本與 Excel 名單，一次產生每位學員的證書。**名單全程留在瀏覽器，不上傳任何伺服器。**

## 安裝與執行

需要 Node.js 24（開發時使用 24.11）。

```bash
npm install
npm run dev
```

開啟 <http://localhost:3000>，按「開始使用」。第 1 步提供範例範本與兩份虛構名單，可以直接試用。

輸出靜態網站並在本機預覽：

```bash
npm run generate
npm run preview
```

輸出在 `.output/public`，放到任何靜態網站空間都能使用，不需要後端。

## 使用流程

1. **上傳範本**：在 Word 中寫上 `{姓名}`、`{課程}` 等變數，大括號要用半形
2. **名單與對應**：上傳 Excel，選擇每個變數要填入哪一欄，並統一日期寫法（含民國年）
3. **資料預檢**：擋住空白與整列重複，提醒過長的姓名與錯誤的 Email，可直接在表格修改
4. **預覽**：逐位確認填入的內容，可先下載一張
5. **產生下載**：每人一份 `.docx`，打包成 `證書.zip`

Email 只用於**模擬寄送**，不會實際發信。

## 檢查與測試

```bash
npm run lint
npm run test
npx playwright install chromium
npm run test:e2e
```

E2E 測試會先產生靜態網站，再測試實際要部署的內容。

**使用 AdGuard 等過濾軟體時**，它會在頁面注入自己的請求，使「完整流程沒有對外請求」測試失敗。請先將 `localhost` 排除或停止防護（只關閉視窗沒有用，背景服務仍會運作），不要修改測試來放行。

## 隱私

- 範本、名單與證書只存在分頁的記憶體，重新整理或關閉後就會消失
- 不呼叫外部 API，字型、圖示與程式都不從外部載入，也沒有追蹤工具
- 框架（vue-router）會在 sessionStorage 寫入 `vue-router:scroll`，只記錄頁面捲動位置，不含名單內容

各項風險、驗證方式與實際結果見 [docs/records/security.md](docs/records/security.md)。

## 技術取捨

- **Nuxt 混合渲染**：介紹頁預先產生 HTML，方便搜尋引擎讀取；工具頁只在瀏覽器執行
- **純函式與畫面分開**：檔案檢查、讀取名單、預檢與產生都在 `app/utils`，可以直接做單元測試
- **不使用 Web Worker**：產生時每 50 毫秒讓出一次主執行緒。實測 500 人約 1.4～4.4 秒，期間畫面持續更新
- **SheetJS 從官方 CDN 安裝**：npm 上的 `xlsx` 有已知漏洞

規格與設計見 [openspec/changes/add-certificate-generator](openspec/changes/add-certificate-generator)，AI 協作過程見 [docs/records/ai-log.md](docs/records/ai-log.md)。

## 已知限制

- 一次最多 500 人；單一檔案上限 5 MB，解壓縮後 50 MB；預估 ZIP 上限 200 MB
- 預覽只顯示文字，版面要下載後用 Word 確認。範本有文字方塊或巢狀表格時，預覽可能不完整
- 範例範本使用標楷體，電腦沒有這個字型時，Word 會改用其他字型
- Word 範本只支援單純的 `{變數}`，不支援條件與迴圈
- 只讀取 Excel 的第一個工作表，Excel 日期只保留日期，不含時間
- 不提供 PDF 轉檔、實際寄信、帳號與證書查驗
- 只在桌機的 Chromium 與 Edge 測試過；手機版面以 375 像素寬模擬，沒有用實際手機測試
