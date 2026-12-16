import { describe, expect, it } from 'vitest'
import { buildFileNames, cleanFileName } from '../../app/utils/fileName'

describe('檔名清理', () => {
  it.each([
    ['王/小明?', '王小明'],
    ['a\\b:c*d"e<f>g|h', 'abcdefgh'],
    ['../../王小明', '....王小明'],
    ['王小明. .', '王小明'],
    ['王\u0000小明', '王小明'],
    ['???', '證書'],
    ['', '證書'],
  ])('%j', (name, expected) => {
    expect(cleanFileName(name)).toBe(expected)
  })

  it('最多 80 個字，不會切斷罕用字', () => {
    expect(cleanFileName('王'.repeat(100))).toBe('王'.repeat(80))
    expect(cleanFileName('𠮷'.repeat(100))).toBe('𠮷'.repeat(80))
  })
})

describe('檔名不重複', () => {
  it.each([
    ['同名', ['王小明', '王小明'], ['王小明.docx', '王小明-2.docx']],
    ['序號與其他姓名相同', ['王小明', '王小明-2', '王小明'], ['王小明.docx', '王小明-2.docx', '王小明-3.docx']],
    ['只有大小寫不同', ['Amy', 'amy'], ['Amy.docx', 'amy-2.docx']],
    ['清理後相同', ['王/小明', '王小明'], ['王小明.docx', '王小明-2.docx']],
  ])('%s', (_, names, expected) => {
    expect(buildFileNames(names)).toEqual(expected)
  })
})
