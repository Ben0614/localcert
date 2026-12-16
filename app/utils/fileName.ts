const MAX_LENGTH = 80

/** 把姓名變成可以在 Windows 使用的檔名（不含副檔名） */
export function cleanFileName(name: string): string {
  const cleaned = name.normalize().replace(/[/\\:*?"<>|\p{Cc}]/gu, '').trim()
  // 用展開運算子截斷，才不會把罕用字切成一半
  const shortened = [...cleaned].slice(0, MAX_LENGTH).join('')
  return shortened.replace(/(?<![. ])[. ]+$/, '') || '證書'
}

/** 依序產生不重複的證書檔名。Windows 不分大小寫，所以用小寫比對 */
export function buildFileNames(names: string[]): string[] {
  const used = new Set<string>()
  return names.map((name) => {
    const base = cleanFileName(name)
    let unique = base
    for (let number = 2; used.has(unique.toLowerCase()); number++) unique = `${base}-${number}`
    used.add(unique.toLowerCase())
    return `${unique}.docx`
  })
}
