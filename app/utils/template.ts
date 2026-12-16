import Docxtemplater from 'docxtemplater'
import PizZip from 'pizzip'
import { findMainPart, UserError } from './uploadFile'

export interface Template {
  fileName: string
  bytes: Uint8Array
  /** 顯示與配對用的變數名稱 */
  variables: string[]
  /** 範本中的原始寫法，可能含前後空白，替換時要用這個 */
  tags: string[]
}

export interface PreviewSegment {
  text: string
  filled: boolean
}

/** 私用區字元，不會出現在範本裡。用來先讀出全文，不讓 docxtemplater 解析大括號 */
const UNUSED_DELIMITERS = { start: '', end: '' }
const WORD_NAMESPACE = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

/** 開啟範本並移除文件屬性文字中的大括號：使用者在 Word 內文看不到，卻會讓套版失敗 */
function openTemplate(bytes: Uint8Array): PizZip {
  const zip = new PizZip(bytes)
  for (const path of Object.keys(zip.files).filter(name => /^docProps\/.*\.xml$/.test(name))) {
    const xml = zip.file(path)!.asText()
    zip.file(path, xml.replace(/>[^<]+/g, text => text.replace(/[{}｛｝]/g, '')))
  }
  return zip
}

/** Word 的不斷行空格看起來和一般空格相同，視為同一個變數 */
function normalizeTag(tag: string): string {
  return tag.replace(/\u00A0/g, ' ')
}

/** 逐字檢查一段文字的大括號，回傳其中的原始標記 */
function readTags(text: string): string[] {
  if (/[｛｝]/.test(text)) {
    throw new UserError('範本中有全形括號「｛」或「｝」，請改成半形，例如 {姓名}')
  }

  const unpaired = text.replace(/\{[^{}]*\}/g, tag => ' '.repeat(tag.length)).search(/[{}]/)
  if (unpaired >= 0) {
    const nearby = text.slice(Math.max(0, unpaired - 5), unpaired + 10)
    throw new UserError(`範本的大括號沒有成對，請檢查「${nearby}」附近`)
  }

  const tags = [...text.matchAll(/\{([^{}]*)\}/g)].map(match => normalizeTag(match[1]!))
  for (const tag of tags) {
    if (!tag.trim()) {
      throw new UserError('範本中有空的大括號 {}，請填入變數名稱，例如 {姓名}')
    }
    // 只收單純變數。{@姓名} 會把名單內容當成原始 XML 插入，{#姓名} 等則是迴圈語法
    if (!/^[\p{L}\p{N}]/u.test(tag.trim())) {
      throw new UserError(`範本中的 {${tag}} 是不支援的寫法，請改成單純的變數，例如 {姓名}`)
    }
  }
  return tags
}

/** docxtemplater 讀取全文時，會略過含有未跳脫「>」的文字，產生時卻會處理，所以先跳脫再檢查 */
function escapeTexts(zip: PizZip) {
  for (const path of Object.keys(zip.files).filter(name => name.endsWith('.xml'))) {
    const xml = zip.file(path)!.asText()
    zip.file(path, xml.replace(/(<[wam]:t(?:\s[^<>]*)?>)([^<]*)/g, (_, tag: string, text: string) => tag + text.replace(/>/g, '&gt;')))
  }
}

/** 綁定文件屬性的欄位，Word 開啟時會用屬性的內容蓋掉填好的文字 */
function rejectBoundFields(xml: string) {
  // 最後一個結尾標記之後不可能再配對，先截掉，才不會每個開頭都往後找到檔尾
  const end = '</w:sdt>'
  const paired = xml.slice(0, xml.lastIndexOf(end) + end.length)
  for (const [field] of paired.matchAll(/<w(?:15)?:dataBinding\b[\s\S]*?<\/w:sdt>/g)) {
    const text = field.replace(/<[^<>]*>/g, '')
    if (/[{}]/.test(text)) {
      throw new UserError(`「${text.trim()}」放在 Word 的文件屬性欄位中，開啟證書時會被改掉。請刪除這個欄位，改成直接輸入文字`)
    }
  }
}

/** 舊版文字藝術師的文字放在屬性中，docxtemplater 不會替換，變數會原樣印在證書上 */
function rejectWordArt(xml: string) {
  for (const [, text] of xml.matchAll(/<v:textpath\b[^<]*?\sstring=("[^"]*"|'[^']*')/g)) {
    if (/[{}｛｝]/.test(text!)) {
      throw new UserError('範本的文字藝術師中有大括號，這裡無法填入資料。請刪除文字藝術師，改用一般文字')
    }
  }
}

/** docxtemplater 不處理章節附註、圖表等位置，變數會原樣印在證書上，所以要擋下 */
function rejectUnsupportedParts(zip: PizZip, supported: string[]) {
  const others = Object.keys(zip.files).filter(path =>
    /^word\/.*\.xml$/.test(path) && !path.startsWith('word/glossary/') && !supported.includes(path))
  for (const path of others) {
    const texts = zip.file(path)!.asText().matchAll(/<(?:w:t|a:t|c:v)(?:\s[^<>]*)?>([^<]*)</g)
    if (/[{｛][^{}｛｝]+[}｝]/.test([...texts].map(match => match[1]).join(''))) {
      throw new UserError('有變數在不支援的位置（例如章節附註或圖表），請移到內文')
    }
  }
}

export function parseTemplate(fileName: string, bytes: Uint8Array): Template {
  const zip = openTemplate(bytes)
  if (!/<\/(?:\w+:)?document>\s*$/.test(zip.file(findMainPart(zip, 'docx')!)!.asText())) {
    throw new UserError('檔案無法讀取，可能已經損壞，請重新存檔後再試一次')
  }
  escapeTexts(zip)
  const doc = new Docxtemplater(zip, { delimiters: UNUSED_DELIMITERS, errorLogging: false })
  // 套件有這個方法，但型別沒有宣告
  const parts = (doc as unknown as { getTemplatedFiles(): string[] }).getTemplatedFiles()
  const tags = [...new Set(parts.flatMap(path => readTags(doc.getFullText(path))))]
  rejectUnsupportedParts(zip, parts)
  for (const xml of parts.map(path => zip.file(path)!.asText())) {
    rejectBoundFields(xml)
    rejectWordArt(xml)
  }
  if (tags.length === 0) {
    throw new UserError('範本中找不到變數，請在 Word 要填入資料的位置輸入大括號，例如 {姓名}')
  }
  return { fileName, bytes, tags, variables: [...new Set(tags.map(tag => tag.trim()))] }
}

/** 產生一份證書。單張下載與批次產生共用，每次都從原始範本重新建立，避免資料混到別人身上 */
export function renderCertificate(template: Template, values: Record<string, string>): Uint8Array {
  const data = Object.fromEntries(template.tags.map((tag) => {
    const value = values[tag.trim()]
    if (!value) throw new Error('缺少變數的內容')
    return [tag, value]
  }))
  const doc = new Docxtemplater(openTemplate(template.bytes), {
    errorLogging: false,
    // docxtemplater 用原始文字查詢，含不斷行空格的變數會找不到，改用統一後的名稱再找一次。
    // 還是找不到就丟錯，預設會印出 undefined
    nullGetter: (part) => {
      const value = data[normalizeTag(part.value ?? '')]
      if (!value) throw new Error('範本的變數沒有對應的內容')
      return value
    },
  })
  doc.render(data)
  // 預設不壓縮，檔案會變成三倍以上
  return doc.getZip().generate({ type: 'uint8array', compression: 'DEFLATE' })
}

/** 讀出文字、換行與定位點。段落設定中也有 w:tab，但不在 w:r 裡，不算內容 */
function readPreviewNode(node: Element): string {
  if (node.localName === 't') return node.textContent
  if (node.parentElement?.localName !== 'r') return ''
  return { br: '\n', cr: '\n', tab: '\t' }[node.localName] ?? ''
}

/** 取得內文各段落的文字，並標出填入的值。需要瀏覽器的 DOMParser，由 E2E 測試驗證 */
export function getPreview(template: Template, values: Record<string, string>): PreviewSegment[][] {
  const zip = new PizZip(template.bytes)
  const xml = zip.file(findMainPart(zip, 'docx')!)!.asText()
  const paragraphs = new DOMParser().parseFromString(xml, 'application/xml').getElementsByTagNameNS(WORD_NAMESPACE, 'p')

  return [...paragraphs]
    // 文字方塊會另存一份給舊版 Word 的內容，略過才不會重複
    .filter(paragraph => !paragraph.closest('Fallback'))
    .map(paragraph => [...paragraph.getElementsByTagNameNS(WORD_NAMESPACE, '*')]
      .filter(node => node.closest('p') === paragraph)
      .map(readPreviewNode)
      .join(''))
    .filter(text => text.trim())
    .map(text => text.split(/(\{[^{}]+\})/).filter(Boolean).map(part => part.startsWith('{')
      ? { text: values[normalizeTag(part.slice(1, -1)).replace(/[\n\t]/g, '').trim()] ?? part, filled: true }
      : { text: part, filled: false }))
}
