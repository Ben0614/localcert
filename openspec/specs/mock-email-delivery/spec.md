# mock-email-delivery Specification

## Purpose

展示寄送證書前的確認流程，讓使用者看到誰會收到哪張證書，但不實際發信，也不連接任何外部服務。

## Requirements

### Requirement: 寄送前確認
已選擇 Email 欄且 ZIP 產生完成後，系統 SHALL 列出每位收件人的姓名、Email 與對應的證書檔名，並列出不會寄送的學員與原因。

#### Scenario: 顯示收件人
- **WHEN** 使用者以 `students-ok.xlsx` 完成產生
- **THEN** 系統列出 5 位收件人，兩位王小明分別對應 `王小明.docx` 與 `王小明-2.docx`

#### Scenario: Email 格式錯誤的學員
- **WHEN** 某位學員的 Email 空白或格式錯誤
- **THEN** 系統將該學員列在不會寄送的名單，並註明原因

#### Scenario: 沒有使用 Email
- **WHEN** 使用者沒有選擇 Email 欄
- **THEN** 系統不顯示模擬寄送

#### Scenario: 沒有有效的收件人
- **WHEN** 所有學員的 Email 都空白或格式錯誤
- **THEN** 寄送按鈕不能按，並說明原因

### Requirement: 模擬寄送
使用者確認後，系統 SHALL 顯示處理中，再顯示全部收件人成功的模擬結果。系統 MUST NOT 發出任何網路請求。

#### Scenario: 完成模擬寄送
- **WHEN** 使用者確認寄送給 5 位收件人
- **THEN** 系統先顯示「模擬寄送中」，再顯示 5 位收件人的模擬結果，過程沒有網路請求

#### Scenario: 處理中不能重複按
- **WHEN** 模擬寄送正在進行
- **THEN** 寄送按鈕不能按

### Requirement: 標示為模擬
確認畫面與結果畫面 MUST 明確標示「模擬寄送，未實際發信」。

#### Scenario: 標示文字
- **WHEN** 使用者看到確認畫面或結果畫面
- **THEN** 畫面上都有「模擬寄送，未實際發信」
