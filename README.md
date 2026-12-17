# LocalCert 本機發證

給講師、工作坊、社團與補習班使用的證書批次產生器。上傳 Word 範本與 Excel 名單，一次產生每位學員的證書。**名單全程留在瀏覽器，不上傳任何伺服器。**

**線上試用**：<https://localcert.vercel.app>，第 1 步提供範例範本與兩份虛構名單，不需要準備檔案。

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

輸出在 `.output/public`，放到靜態網站空間的**網域根目錄**即可使用，不需要後端。放在子路徑（例如 GitHub Pages 的專案頁）時，範例檔案的連結會失效。

線上版部署在 Vercel。Vercel 預設執行 `nuxt build`，會額外產生伺服器函式，所以用 [vercel.json](vercel.json) 指定 `npm run generate`，只部署靜態檔案。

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

E2E 測試會先產生靜態網站，再測試實際要部署的內容。最近一次結果（2026-12-16）：單元測試 160 項、E2E 21 項全部通過；2026-12-17 對線上版執行同一組 E2E，也全部通過。

**使用 AdGuard 等過濾軟體時**，它會在頁面注入自己的請求，使「完整流程沒有對外請求」測試失敗。請先將 `localhost` 排除或停止防護（只關閉視窗沒有用，背景服務仍會運作），不要修改測試來放行。它也可能改動本機連線，使下方的 SonarQube 掃描失敗。

### QA 錄影

四支影片涵蓋正常流程、名單錯誤與就地修正、檔案損壞或格式不符、手機寬度，共 25 個案例。影片、案例與結果見 [docs/qa/test-plan.md](docs/qa/test-plan.md)。重新錄製：

```bash
npm run qa:video
```

### 程式碼品質

先啟動本機的 SonarQube（`http://localhost:9000`），建立 key 為 `localcert` 的專案，並把 token 設成環境變數 `SONAR_TOKEN`（不要寫進任何檔案）：

```bash
npm run sonar
```

| SonarQube 結果 | 修正前 | 修正後 |
|---|---|---|
| 未處理的問題 | 6 | 0 |
| 可靠性／安全性／可維護性評等 | C／A／A | A／A／A |
| 覆蓋率 | 76.8% | 77.1% |

- 4 個正規表示式在遇到特製內容時可能變慢，已修正
- 2 個 `tabindex` 標為接受不改：它讓鍵盤使用者能捲動表格，拿掉會傷害無障礙
- 覆蓋率只計算單元測試。`.vue` 元件由 E2E 測試驗證，所以在這裡算成未覆蓋；沒有為了提高數字而排除它們

完整報告在 [docs/quality](docs/quality)。報告內的可靠性採用舊版算法，修正前也顯示 A；上表是 SonarQube 畫面上的新版評等。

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

規格見 [openspec/specs](openspec/specs)，提案、設計與任務清單見[已封存的變更](openspec/changes/archive/2026-12-16-add-certificate-generator)，AI 協作過程見 [docs/records/ai-log.md](docs/records/ai-log.md)。

## 已知限制

- 一次最多 500 人；單一檔案上限 5 MB，解壓縮後 50 MB；預估 ZIP 上限 200 MB
- 預覽只顯示文字，版面要下載後用 Word 確認。範本有文字方塊或巢狀表格時，預覽可能不完整
- 範例範本使用標楷體，電腦沒有這個字型時，Word 會改用其他字型
- Word 範本只支援單純的 `{變數}`，不支援條件與迴圈
- 只讀取 Excel 的第一個工作表，Excel 日期只保留日期，不含時間
- 隱藏的資料列（例如篩選後存檔）與隱藏的第一個工作表，也會當成正常名單，上傳後請核對人數
- `18時30分` 這類中文時間，以及「一十二」這類 Excel 中文數字格式無法讀取，預檢會請使用者直接填寫；`18:30` 可以正常讀取
- 舊版 Word 文字藝術師中的變數無法填入，上傳時會拒絕，請改用一般文字
- Word 註解中的 `{變數}` 也會列入配對，不需要時請先刪除註解
- 不提供 PDF 轉檔、實際寄信、帳號與證書查驗
- 自動化測試只在桌機的 Chromium 與 Edge 執行，手機版面以 375 像素寬模擬。另用 Android 手機的 Google Chrome 手動測試，完整流程與斷網後操作都正常；沒有用 Safari 與 Firefox 測試

## 後續可加強

- **內容安全政策（CSP）**：目前由程式本身不外傳名單，並以 E2E 測試驗證。加上 CSP 後，瀏覽器也會擋下對外部網站的連線，多一層保護。這需要放行 Nuxt 的行內腳本，並在 Vercel 設定回應標頭，再重新測試完整流程
