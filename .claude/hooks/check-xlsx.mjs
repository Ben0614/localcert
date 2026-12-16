// Claude Code PreToolUse hook：阻擋從 npm 安裝有漏洞的 xlsx（SheetJS）
// npm 上的 xlsx 最新版停在 0.18.5，含 CVE-2023-30533（原型污染）等已知漏洞。
// 修補版只從官方 CDN 發佈：https://cdn.sheetjs.com
//
// Claude Code 會把工具呼叫的內容以 JSON 從 stdin 傳進來。
// 以 exit code 2 結束 = 阻擋這次指令，stderr 的訊息會回傳給 Claude。

let raw = ''
process.stdin.on('data', (chunk) => { raw += chunk })
process.stdin.on('end', () => {
  let command = ''
  try {
    command = JSON.parse(raw)?.tool_input?.command ?? ''
  } catch {
    process.exit(0) // 讀不到內容就不攔截，避免卡住正常操作
  }

  const installsXlsx = /\b(npm|pnpm|yarn|bun)\s+(i|install|add)\b[^\n;&|]*\bxlsx\b/.test(command)
  const fromOfficialCdn = command.includes('cdn.sheetjs.com')

  if (installsXlsx && !fromOfficialCdn) {
    console.error(
      '已阻擋：不得從 npm 安裝 xlsx（0.18.5 含 CVE-2023-30533）。\n'
      + '請改用官方 CDN 的修補版：npm i https://cdn.sheetjs.com/xlsx-latest/xlsx-latest.tgz',
    )
    process.exit(2)
  }
  process.exit(0)
})
