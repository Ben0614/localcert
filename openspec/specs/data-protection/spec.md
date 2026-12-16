# data-protection Specification

## Purpose

確保學員名單只存在於使用者的瀏覽器記憶體，並安全處理上傳的檔案與其中的內容，讓「資料不上傳」可以驗證。

## Requirements

### Requirement: 名單不送出瀏覽器
系統 MUST NOT 將範本、名單或產生的證書送出瀏覽器，也 MUST NOT 從外部網站載入任何資源。

#### Scenario: 完整流程沒有對外請求
- **WHEN** 使用者從上傳範本一路完成到模擬寄送
- **THEN** 瀏覽器只向本站發出請求

#### Scenario: 瀏覽器的拼字檢查與翻譯
- **WHEN** 使用者開啟了瀏覽器的雲端拼字檢查或整頁翻譯
- **THEN** 工具頁以 `spellcheck="false"` 與 `translate="no"` 要求瀏覽器不處理名單內容

### Requirement: 名單不留存
系統 MUST 只將範本與名單放在記憶體，MUST NOT 存入 localStorage、sessionStorage、IndexedDB 或 cookie。框架自動記錄的頁面捲動位置除外，且其中 MUST NOT 包含名單內容。

#### Scenario: 完成後檢查儲存空間
- **WHEN** 使用者完成整個流程
- **THEN** 所有瀏覽器儲存空間都不含名單中的姓名與 Email，也沒有捲動位置以外的資料

#### Scenario: 重新整理
- **WHEN** 使用者重新整理工具頁
- **THEN** 系統回到第 1 步，沒有先前的資料

### Requirement: 以純文字顯示名單內容
系統 MUST 將 Excel 與 Word 的內容一律以純文字顯示，MUST NOT 當成 HTML 執行。

#### Scenario: 名單含有 HTML
- **WHEN** 名單有一格是 `<img src=x onerror=alert(1)>`
- **THEN** 預檢與預覽都顯示這段原文，不會產生圖片，也不會執行程式

### Requirement: 檢查上傳檔案的格式
系統 MUST 檢查副檔名、檔案開頭的格式簽章與檔案內部的類型，確認範本是 Word 文件、名單是 Excel 活頁簿。系統 MUST NOT 只依賴瀏覽器回報的檔案類型。

#### Scenario: 副檔名不符
- **WHEN** 使用者上傳 `.pdf` 作為範本
- **THEN** 系統拒絕檔案，並說明只接受 `.docx`

#### Scenario: 更改副檔名的文字檔
- **WHEN** 使用者將純文字檔改名為 `.xlsx` 後上傳
- **THEN** 系統拒絕檔案，並說明檔案不是有效的 Excel 名單

#### Scenario: 檔案類型不符
- **WHEN** 使用者將 Excel 活頁簿改名為 `.docx` 後當成範本上傳
- **THEN** 系統拒絕檔案

#### Scenario: 瀏覽器沒有回報檔案類型
- **WHEN** 檔案有效，但瀏覽器回報的檔案類型是空的
- **THEN** 系統接受檔案

#### Scenario: 主文件使用其他檔名
- **WHEN** 合法的 Word 檔，其主文件在檔案內部不叫 `document.xml`
- **THEN** 系統接受檔案，並能正常偵測變數與產生證書

### Requirement: 限制檔案大小
系統 MUST 拒絕超過 5 MB 的檔案，並在解析前拒絕宣告的解壓縮大小合計超過 50 MB 的檔案。

#### Scenario: 檔案過大
- **WHEN** 使用者上傳 6 MB 的檔案
- **THEN** 系統拒絕檔案，並說明上限是 5 MB

#### Scenario: 解壓縮後過大
- **WHEN** 檔案只有 60 KB，但解壓縮後是 60 MB
- **THEN** 系統在解析前拒絕檔案

### Requirement: 友善的錯誤訊息
系統 MUST 以繁體中文說明錯誤與處理方式，MUST NOT 在畫面上顯示原始錯誤或程式堆疊。

#### Scenario: 損壞的檔案
- **WHEN** 使用者上傳開頭正確但內容損壞的 `.docx`
- **THEN** 系統顯示無法讀取檔案的中文說明，不顯示技術訊息，且不能進入下一步
