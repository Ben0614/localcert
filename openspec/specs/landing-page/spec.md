# landing-page Specification

## Purpose

向第一次來訪的主辦單位說明 LocalCert 的用途與隱私承諾，並引導他們開始使用工具。

## Requirements

### Requirement: 介紹產品
介紹頁 `/` SHALL 說明用途、五個步驟與「名單不會上傳」的承諾，並提供前往 `/app` 的按鈕。

#### Scenario: 開始使用
- **WHEN** 訪客在介紹頁按下開始使用
- **THEN** 瀏覽器前往 `/app`，並顯示第 1 步

### Requirement: 搜尋引擎可讀取
介紹頁的內容、標題與描述 MUST 包含在預先產生的 HTML 中，不需要執行 JavaScript 就能讀取。

#### Scenario: 直接讀取 HTML
- **WHEN** 搜尋引擎只讀取 `/` 的 HTML
- **THEN** HTML 包含產品介紹、頁面標題與描述
