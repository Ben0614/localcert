# certificate-generation Specification

## Purpose

為名單上的每位學員產生一份證書，以姓名命名並打包下載，確保不遺漏、不覆蓋，也不混用新舊資料。

## Requirements

### Requirement: 批次產生證書
系統 SHALL 為名單中的每位學員產生一份 `.docx`，並打包成 `證書.zip`。每份證書 MUST 只包含該學員的資料，不得出現 `undefined` 或未替換的變數。

#### Scenario: 產生範例名單
- **WHEN** 使用者以範例範本與 `students-ok.xlsx` 產生證書
- **THEN** ZIP 內有 5 份 `.docx`，每份都填入對應學員的姓名、課程與日期

#### Scenario: 內容含有特殊字元
- **WHEN** 學員資料包含 `&` 或 `<img src=x onerror=alert(1)>`
- **THEN** 證書以純文字顯示該內容，檔案可以正常開啟

### Requirement: 下載 ZIP
產生完成後，系統 SHALL 自動開始下載，顯示完成份數，並提供「再次下載」。

#### Scenario: 再次下載
- **WHEN** 產生完成後使用者按「再次下載」
- **THEN** 系統下載同一份 ZIP，不重新產生

### Requirement: 顯示產生進度
產生期間系統 MUST 顯示已完成份數與總數，並持續更新，畫面不得長時間沒有回應。

#### Scenario: 大量名單
- **WHEN** 使用者以範例範本產生 500 份證書
- **THEN** 畫面持續更新進度，例如「37／500」，直到完成

### Requirement: 產生期間鎖定流程
產生與打包期間，系統 MUST NOT 允許切換步驟、修改資料或再次開始產生。

#### Scenario: 產生中切換步驟
- **WHEN** 證書正在產生
- **THEN** 步驟指示與「產生」按鈕都不能按

### Requirement: 失敗時不提供不完整的 ZIP
任何一份證書產生失敗時，系統 MUST 停止整批、指出是哪一位學員，且 MUST NOT 提供 ZIP。

#### Scenario: 其中一份失敗
- **WHEN** 第 3 位學員的證書產生失敗
- **THEN** 系統顯示該學員的姓名與列號，不下載任何檔案，使用者可以回到預檢或重試

### Requirement: 取消產生
系統 SHALL 讓使用者在產生與打包期間取消。取消後 MUST 丟棄已產生的內容，不下載 ZIP，並可以重新開始。

#### Scenario: 產生途中取消
- **WHEN** 使用者在產生到一半時按「取消」
- **THEN** 系統停止產生，留在這一步，不下載任何檔案

#### Scenario: 打包時取消
- **WHEN** 使用者在打包 ZIP 時按「取消」
- **THEN** 打包完成後也不會下載

### Requirement: 檔名清理
系統 SHALL 以學員姓名作為證書檔名，MUST 移除 `/ \ : * ? " < > |`、控制字元，以及結尾的句點與空白。主檔名超過 80 個字時 MUST 截斷。證書內的姓名 MUST NOT 因此改變。

#### Scenario: 姓名含特殊字元
- **WHEN** 學員姓名是 `王/小明?`
- **THEN** 檔名是 `王小明.docx`，證書內仍是 `王/小明?`

#### Scenario: 清理後沒有內容
- **WHEN** 姓名清理後是空白
- **THEN** 檔名使用 `證書.docx`

### Requirement: 檔名不重複
檔名相同時，系統 MUST 加上序號，且 ZIP 內的檔名 MUST NOT 重複。比對時不分大小寫。

#### Scenario: 同名學員
- **WHEN** 名單有兩位王小明
- **THEN** ZIP 內有 `王小明.docx` 與 `王小明-2.docx`

#### Scenario: 序號與其他姓名相同
- **WHEN** 名單依序有「王小明」「王小明-2」「王小明」
- **THEN** ZIP 內有三個不同的檔名，沒有檔案被覆蓋

#### Scenario: 只有大小寫不同
- **WHEN** 名單有 `Amy` 與 `amy`
- **THEN** 其中一個檔名加上序號
