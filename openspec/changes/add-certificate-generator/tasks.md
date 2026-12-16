# Tasks

每完成一項，都要執行 `npm run lint` 與 `npm run test` 並全部通過。互動元素加上穩定的 `data-testid`。

## 1. 檔案檢查與範本

- [x] 1.1 建立 `utils/uploadFile.ts`：依副檔名、5 MB、`PK` 檔頭、解壓縮大小 50 MB、內容類型檢查，並提供可預期錯誤與通用訊息；以單元測試驗證 `data-protection` 的格式、大小與損壞檔案情境，包含主文件不叫 `document.xml`
- [x] 1.2 建立 `utils/template.ts` 的變數偵測：移除文件屬性的括號、檢查全形括號與標記；以單元測試驗證 `template-upload` 的情境（不含 9.3）
- [x] 1.3 在 `utils/template.ts` 加入產生單份證書：指定 DEFLATE、缺值時丟錯；以單元測試驗證範例範本填入正確、`{ 姓名 }` 可替換、`&` 與 HTML 內容保持純文字、缺值會失敗

## 2. 名單與預檢

- [x] 2.1 建立 `utils/formatDate.ts` 的四種日期寫法；以單元測試驗證 `2023/5/6` 與 `2026/12/12` 的結果，並在美洲時區確認日期不變
- [x] 2.2 建立 `utils/roster.ts`：讀取欄名、資料列與儲存格，檢查欄名與數量上限；以單元測試驗證 `roster-import` 的情境（不含 9.4），包含 `General` 格式的數字不會變成日期、494 人夾雜空白列、501 人、沒有範圍標籤且第 6000 列有資料
- [x] 2.3 修改 `scripts/generate-samples.mjs`，將 `students-ok.xlsx` 的日期改成真正的 Excel 日期並重新產生；更新 `samples.test.ts` 驗證日期儲存格，`students-error.xlsx` 維持文字日期
- [x] 2.4 建立 `utils/checkRoster.ts` 的預檢規則；以單元測試驗證 `roster-check` 的四種問題、同名不同人與確認保留，並確認 `students-error.xlsx` 得到 2 個擋住與 2 個提醒

## 3. 產生、命名與模擬寄送

- [x] 3.1 建立 `utils/fileName.ts`；以單元測試驗證特殊字元、空白、80 個字、同名、「王小明-2」與大小寫情境
- [x] 3.2 建立 `utils/generateZip.ts`：逐份產生、依時間讓出、回報進度並打包；以單元測試解開 ZIP 驗證份數、檔名與內容，並確認任何一份失敗時不產出 ZIP 且指出學員
- [x] 3.3 建立 `utils/mockSend.ts`：以 `setTimeout` 回傳全部成功，不發出請求；以單元測試驗證結果與收件人一致

## 4. 流程狀態

- [x] 4.1 建立 `stores/certificate.ts`：保存資料，計算預檢結果、檔名清單與能否前進；以單元測試驗證每一步的前進條件，包含全部移除與預估 ZIP 超過 200 MB
- [x] 4.2 在 store 加入重新上傳、變更對應、變更日期寫法、就地修改、移除與確認保留；以單元測試驗證 `issuing-workflow` 的清除與保留規則，以及確認保留後再修改會失效

## 5. 上傳與對應畫面（步驟 1、2）

- [x] 5.1 建立 `pages/app.vue` 的流程外框與 `StepIndicator.vue`，保留 `app-page` 識別碼；以開發伺服器確認未完成時不能前進並顯示原因，現有 smoke 測試通過
- [x] 5.2 建立 `FileUpload.vue` 與 `TemplateStep.vue`，包含範例檔案下載、讀取中與錯誤狀態；以瀏覽器確認範例範本列出三個變數，損壞檔案顯示中文訊息
- [x] 5.3 建立 `RosterStep.vue`，包含變數對應、姓名欄、Email 欄、日期寫法與更換名單前的確認；以瀏覽器確認 `students-ok.xlsx` 自動配對，上傳失敗時顯示仍在使用的檔名

## 6. 預檢、預覽與產生畫面（步驟 3～5）

- [x] 6.1 建立 `CheckStep.vue`：標示問題、就地修改、移除與確認保留，表格在自己的區塊內捲動；以 `students-error.xlsx` 在瀏覽器確認筆數正確，修正後可以前進
- [x] 6.2 建立 `PreviewStep.vue`：段落預覽、切換學員與下載單張；以瀏覽器確認範例證書文字完整且標出填入值，並用 Word 開啟下載的檔案
- [x] 6.3 建立 `GenerateStep.vue`：進度、自動下載、再次下載、失敗處理，產生期間鎖定流程；以瀏覽器確認下載的 ZIP 有 5 份證書
- [x] 6.4 建立 `MockSendPanel.vue`：收件人確認、不寄送的原因與結果，兩個畫面都標示「模擬寄送，未實際發信」；以瀏覽器確認沒有選擇 Email 欄時不顯示

## 7. 介紹頁與版面

- [x] 7.1 完成 `pages/index.vue` 的內容、標題與描述，並將頁面語言設為 `zh-Hant`，保留 `landing-page` 識別碼；執行 `npm run generate` 後確認 `.output/public/index.html` 包含這些內容
- [x] 7.2 完成兩個頁面的手機與桌機樣式，只用系統字型與專案內資源；以 375 像素與桌機寬度確認可以操作，整頁不會左右捲動

## 8. 端對端與整合驗證

- [x] 8.1 撰寫正常流程 E2E：選擇民國年寫法，走完五步並解開 ZIP，確認 5 份證書、兩位王小明與日期正確，再完成模擬寄送；`npm run test:e2e` 通過
- [x] 8.2 撰寫異常流程 E2E：以 `students-error.xlsx` 確認擋住、提醒與就地修正，以及損壞檔案的訊息；`npm run test:e2e` 通過
- [x] 8.3 撰寫資安 E2E：沒有對外請求、儲存空間不含名單、HTML 內容沒有執行；執行前先請作者在 AdGuard 排除 localhost，不加白名單，並將截圖存到 `docs/records/screenshots/`
- [x] 8.4 以 500 人的虛構名單在瀏覽器實測，確認進度持續更新，並將秒數與切換分頁的結果存到 `docs/records/logs/`
- [x] 8.5 以宣告大小造假的 ZIP 手動測試一次，並請作者提供中文版 Excel 實際存檔的名單驗證日期；結果照實存到 `docs/records/logs/`，未取得檔案時記為尚未驗證
- [x] 8.6 執行 lint、test、test:e2e、`npm audit` 並保存完整輸出，依實際結果更新 `docs/records/security.md`；確認每一列都有證據或標為尚未驗證
- [x] 8.7 撰寫 `README.md`：安裝與執行方式、隱私與 `vue-router:scroll` 說明、AdGuard 注意事項、標楷體限制與未完成的項目；依照內容從安裝開始執行一次確認可行

## 9. 有時間再做

以下項目若不做，封存前要從規格刪除對應需求，並在 README 列為已知限制。

- [x] 9.1 加入取消產生，包含打包期間取消；以單元測試與 E2E 確認取消後沒有下載並可以重新開始
- [x] 9.2 加入離開前確認：站內離開、重新整理與關閉分頁；以 E2E 確認取消時資料不變，確認後資料清空
- [x] 9.3 偵測章節附註與圖表中的變數；以單元測試確認範本被拒絕並提示移到內文
- [x] 9.4 標記只有星期的儲存格；以單元測試確認被擋住，而不是印出 `$aaaa`
- [x] 9.5 加入 375 像素寬的 E2E，確認能走完流程且整頁不會左右捲動

## Workflow follow-up

- 執行 `/code-review` 與 `/security-review`，處理發現的問題並保存結果。
- 用 Playwright 錄製完整 QA，影片與測試計畫放在 `docs/qa/`。
- 建立 `sonar-project.properties`（目前還不存在），讀取 `coverage/lcov.info`，token 只用環境變數 `SONAR_TOKEN`。
- 作者執行 SonarQube 掃描，修正前後的報告放在 `docs/quality/`。
- 完成審查後再封存這個變更。
