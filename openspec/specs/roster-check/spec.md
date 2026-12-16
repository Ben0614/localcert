# roster-check Specification

## Purpose

在產生證書前找出名單中的問題，讓使用者直接在畫面上修正，避免發出空缺、重複或錯誤的證書。

## Requirements

### Requirement: 顯示預檢結果
系統 SHALL 以表格顯示名單，標出有問題的儲存格與原因，並顯示擋住與提醒的筆數。表格 MUST 顯示 Excel 的實際列號，且只顯示已對應的欄位、姓名欄與 Email 欄。

#### Scenario: 沒有問題
- **WHEN** 名單沒有需要擋住的問題
- **THEN** 系統顯示「可以產生 N 張證書」，並可以進入下一步

#### Scenario: 錯誤範例名單
- **WHEN** 使用者以範例範本上傳 `students-error.xlsx`
- **THEN** 系統顯示 2 個擋住（第 3 列姓名空白、第 5 列重複）與 2 個提醒（第 6 列姓名過長、第 7 列 Email 格式錯誤）

### Requirement: 擋住空白內容
範本使用的欄位或姓名欄為空白時，系統 MUST 擋住，且不提供允許留白的設定。

#### Scenario: 一般欄位空白
- **WHEN** 範本使用的「獎項」欄有一格空白
- **THEN** 系統擋住並提示「此欄不可留白，沒有內容可填『無』或『—』」

#### Scenario: 姓名空白
- **WHEN** 某位學員的姓名空白
- **THEN** 系統擋住並提示「請填寫姓名」

#### Scenario: 沒有使用的欄位空白
- **WHEN** 空白的欄位不是範本使用的欄位，也不是姓名欄或 Email 欄
- **THEN** 系統不標示問題

### Requirement: 擋住整列重複
所有 Excel 欄位都相同的資料，系統 MUST 從第二筆起擋住，並註明與哪一列相同。只有姓名相同 MUST NOT 視為重複。

#### Scenario: 整列相同
- **WHEN** 第 4 列與第 5 列的所有欄位都相同
- **THEN** 系統擋住第 5 列，並註明「與第 4 列相同」

#### Scenario: 同名不同人
- **WHEN** 兩位學員都叫王小明，但 Email 不同
- **THEN** 系統不標示重複

#### Scenario: 差異在未顯示的欄位
- **WHEN** 兩列只有範本沒有使用的「學號」不同
- **THEN** 系統不標示重複

#### Scenario: 同一天但時間不同
- **WHEN** 兩列只有日期欄的時間不同，證書上的日期相同
- **THEN** 系統不標示重複

### Requirement: 確認為不同人
系統 SHALL 在重複的資料列提供「是不同人，保留」。確認後該列不再因重複而擋住，確認只對該列有效，且該列內容修改後 MUST 取消確認並重新檢查。

#### Scenario: 確認保留
- **WHEN** 使用者在重複的第 5 列按下「是不同人，保留」
- **THEN** 第 5 列不再擋住，兩位學員都會產生證書

#### Scenario: 確認後又修改
- **WHEN** 使用者確認保留後修改了該列，內容又與另一列相同
- **THEN** 系統重新擋住該列

### Requirement: 提醒姓名過長
姓名超過 10 個字時，系統 SHALL 提醒「姓名較長，證書上可能換行」，但 MUST NOT 擋住。字數以看得到的字元計算。

#### Scenario: 較長的姓名
- **WHEN** 學員姓名是 `Christopher Lee`
- **THEN** 系統顯示提醒，使用者仍可進入下一步，證書填入完整姓名

#### Scenario: 剛好 10 個字
- **WHEN** 學員姓名是 10 個字
- **THEN** 系統不顯示提醒

### Requirement: 提醒 Email 問題
已選擇 Email 欄時，系統 SHALL 提醒空白或格式錯誤的 Email，但 MUST NOT 影響產生證書。

#### Scenario: Email 格式錯誤
- **WHEN** 學員 Email 是 `student05-at-example.com`
- **THEN** 系統顯示提醒並註明不會列入模擬寄送，使用者仍可進入下一步

#### Scenario: 沒有選擇 Email 欄
- **WHEN** 使用者沒有選擇 Email 欄
- **THEN** 系統不檢查 Email

### Requirement: 就地修改
系統 SHALL 讓使用者直接在表格中修改內容，離開該格後 MUST 自動重新檢查。修改的內容 MUST 套用與讀取名單相同的清理規則，且不影響原本的 Excel 檔。

#### Scenario: 修正空白姓名
- **WHEN** 使用者在空白的姓名格輸入「李示範」並離開該格
- **THEN** 該格的問題消失，擋住的筆數減少

#### Scenario: 只輸入空白
- **WHEN** 使用者在必填的格子只輸入空格
- **THEN** 系統仍視為空白並擋住

### Requirement: 移除資料列
系統 SHALL 讓使用者移除整列，並顯示已移除的列數。移除 MUST NOT 影響其他列的內容。

#### Scenario: 移除重複列
- **WHEN** 使用者移除第 5 列
- **THEN** 該列消失，其他列的內容與列號不變，畫面顯示「已移除 1 列」

#### Scenario: 全部移除
- **WHEN** 名單中已沒有任何學員
- **THEN** 系統不能進入下一步
