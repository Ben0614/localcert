# AI 協作日誌

照實記錄 AI（Claude Code）的產出、錯誤與處理方式。文中的「我」指專案作者。

2026-12-16 15:42 以前的事件是事後補記。當時沒有留下完整輸出的，證據來自重跑，log 第一行的時間就是重跑的時間。

## 1. hook 擋不到 PowerShell 工具

- **日期**：2026-12-16（補記；發生在建立骨架之前的另一段對話）
- **情境**：第一次測試「禁止從 npm 安裝 xlsx」的 hook
- **我的要求**：執行 `npm i xlsx --dry-run`，確認會被阻擋
- **AI 原本的產出**：用 PowerShell 工具執行時沒有被阻擋，dry-run 顯示會安裝 xlsx 0.18.5；改用 Bash 工具執行同一指令則被阻擋
- **問題或決定**：`.claude/settings.json` 的 matcher 只寫了 `"Bash"`，PowerShell 工具不會觸發 hook
- **最後怎麼處理**：matcher 改為 `"Bash|PowerShell"`，兩種工具重測都被阻擋
- **證據檔案**：
  - 修正前：`chat/hook-powershell-before.jpg`（原對話已刪除，只剩截圖）
  - 修正後：`chat/hook-powershell-after.jpg`、`logs/20261216-1542-hook-powershell.txt`、`logs/20261216-1542-hook-bash.txt`

## 2. `nuxt preview` 無法啟動靜態輸出

- **日期**：2026-12-16（補記）
- **情境**：建立專案骨架，設定 Playwright
- **我的要求**：安裝 Playwright，加上 `test:e2e` 指令
- **AI 原本的產出**：E2E 設定用 `nuxt generate` 加 `nuxt preview` 啟動網站
- **問題或決定**：`nuxt preview` 去找不存在的 `.output/server/index.mjs`，E2E 無法啟動
- **最後怎麼處理**：改用 `serve` 提供 `.output/public`，`npm run preview` 一併改掉
- **證據檔案**：`logs/20261216-1543-nuxt-preview-fail.txt`（重現）、`logs/20261216-1543-test-e2e.txt`（修正後）

## 3. OpenSpec 的 skills 裝到全域

- **日期**：2026-12-16（補記）
- **情境**：建立專案骨架，初始化 OpenSpec
- **我的要求**：執行 `openspec init --tools claude`
- **AI 原本的產出**：照指令執行，但沒有先發現這一版預設裝到全域，7 個 skills 寫進了家目錄，不在專案裡
- **問題或決定**：AI 事後檢查才發現並回報，提議改裝到專案內；我決定維持全域
- **最後怎麼處理**：不更動。指令名稱是 `/openspec-propose`，不是 CLAUDE.md 寫的 `/opsx:propose`；換電腦時要重新安裝
- **證據檔案**：無（當時沒有存下輸出）

## 4. AI 誤判 npm audit 的漏洞無法解決

- **日期**：2026-12-16（補記）
- **情境**：骨架完成後，`npm audit` 有 10 個警告（1 高、9 中）
- **我的要求**：追問「npm audit 這個解決不了？」
- **AI 原本的產出**：回報 `npm audit fix` 修不掉、`--force` 會降版，所以沒有辦法
- **問題或決定**：這個結論是錯的。`tar` 和 `minimatch` 都有修補版，只是 Nuxt 的上游套件還沒跟上，AI 沒有查證就下結論
- **最後怎麼處理**：在 `package.json` 用 `overrides` 指定修補版，警告降為 0（commit `b08c407`）。兩個套件都跨了大版本，lint、測試、型別檢查、E2E 重跑都通過
- **證據檔案**：`logs/20261216-1543-npm-audit-before.txt`、`logs/20261216-1543-npm-audit-after.txt`

## 5. 是否把 Nuxt 降版

- **日期**：2026-12-16（補記）
- **情境**：Nuxt 4.7.1 要求 Node 24.15 以上，本機是 24.11.0，安裝時有警告
- **我的要求**：問能不能用低一點的穩定版本
- **AI 原本的產出**：比較三個版本的漏洞警告：4.7.1 有 10 個、4.6.3 有 10 個、4.5.2 有 15 個。只有 4.5.2 支援 Node 24.11
- **問題或決定**：降版不會減少漏洞，AI 建議留在 4.7.1
- **最後怎麼處理**：維持 4.7.1，搭配第 4 筆的修補。Node 尚未升級，目前可以正常執行
- **證據檔案**：`logs/20261216-1543-npm-audit-before.txt`、`logs/20261216-1543-npm-audit-nuxt-4.6.3.txt`、`logs/20261216-1543-npm-audit-nuxt-4.5.2.txt`

## 6. `npm ci` 中途失敗，`node_modules` 損壞

- **日期**：2026-12-16（補記）
- **情境**：把第 4 筆的修補套用到專案
- **我的要求**：同第 4 筆
- **AI 原本的產出**：直接執行 `npm ci`，會先刪除整個 `node_modules`
- **問題或決定**：有檔案被其他程式占用（EPERM，占用的程式沒有查證），刪到一半停止，lint 和測試全部失敗
- **最後怎麼處理**：改用 `npm install` 補回，檢查重新通過
- **證據檔案**：無（當時沒有存檔，npm 自己的紀錄也已被自動清除）

## 7. AI 的存檔腳本把 exit code 一律記成 0

- **日期**：2026-12-16
- **情境**：依紀錄規則重跑驗證並存成 log
- **我的要求**：補齊紀錄
- **AI 原本的產出**：腳本在 `echo` 之後才讀取 `$?`，記到的是 `echo` 的結果，失敗也會顯示 `exit code：0`
- **問題或決定**：AI 檢查第一份 log 時發現。這種紀錄會把失敗寫成成功，不能當證據
- **最後怎麼處理**：中止執行，有問題的 log 不採用；修正後先用 `exit 3` 驗證會記成 3，再全部重跑。過程中有一次指令因為含有變數路徑的 `rm`，被 Claude Code 的安全檢查擋下，改成搬移檔案、不刪除
- **證據檔案**：`logs/20261216-1543-*.txt`（修正後的版本）
