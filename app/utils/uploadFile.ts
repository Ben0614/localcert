import PizZip from 'pizzip'

/** 可預期的錯誤，訊息可以直接顯示給使用者 */
export class UserError extends Error {}

/** 非預期的錯誤只顯示通用訊息，不讓原始內容出現在畫面上 */
export function toUserMessage(error: unknown, fallback = '處理時發生問題，請再試一次'): string {
  return error instanceof UserError ? error.message : fallback
}

const MAX_FILE_SIZE = 5 * 1024 * 1024
const MAX_UNZIPPED_SIZE = 50 * 1024 * 1024

const OFFICE_FILES = {
  docx: {
    label: 'Word 文件（.docx）',
    contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
  },
  xlsx: {
    label: 'Excel 名單（.xlsx）',
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml',
  },
}

export type OfficeKind = keyof typeof OFFICE_FILES

/** 從內容類型找主文件的路徑。路徑不固定，不能寫死 word/document.xml */
export function findMainPart(zip: PizZip, kind: OfficeKind): string | undefined {
  const types = zip.file('[Content_Types].xml')?.asText() ?? ''
  const override = types.match(/<Override\b[^>]*>/g)?.find(tag => tag.includes(`"${OFFICE_FILES[kind].contentType}"`))
  return override?.match(/PartName="\/?([^"]+)"/)?.[1]
}

/** 加總 ZIP 宣告的解壓縮大小，不需要真的解壓縮。_data 是 PizZip 的內部欄位，升級時由單元測試把關 */
function getUnzippedSize(zip: PizZip): number {
  return Object.values(zip.files).reduce((total, entry) => {
    const { _data } = entry as unknown as { _data?: { uncompressedSize?: number } }
    return total + (_data?.uncompressedSize ?? 0)
  }, 0)
}

/** 檢查上傳的檔案並讀出內容。不看瀏覽器回報的 MIME 類型，因為部分電腦上會是空的 */
export async function readOfficeFile(file: File, kind: OfficeKind): Promise<Uint8Array> {
  const { label } = OFFICE_FILES[kind]
  if (!file.name.toLowerCase().endsWith(`.${kind}`)) {
    throw new UserError(`只接受 ${label}，請重新選擇檔案`)
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new UserError('檔案超過 5 MB 上限，請縮小檔案（例如壓縮圖片）後再試一次')
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4B) {
    throw new UserError(`這不是有效的 ${label}，可能是改過副檔名或設有密碼的檔案`)
  }

  let isExpectedKind: boolean
  try {
    const zip = new PizZip(bytes)
    if (getUnzippedSize(zip) > MAX_UNZIPPED_SIZE) {
      throw new UserError('檔案解壓縮後超過 50 MB 上限，請縮小內容後再試一次')
    }
    const mainPart = findMainPart(zip, kind)
    isExpectedKind = mainPart !== undefined && zip.file(mainPart) !== null
  }
  catch (error) {
    if (error instanceof UserError) throw error
    throw new UserError('檔案無法讀取，可能已經損壞，請重新存檔後再試一次')
  }
  if (!isExpectedKind) {
    throw new UserError(`這不是有效的 ${label}，請確認選對檔案`)
  }
  return bytes
}
