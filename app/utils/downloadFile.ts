const MIME_TYPES = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  zip: 'application/zip',
}

/** 把記憶體中的內容存成檔案，不經過伺服器 */
export function downloadFile(bytes: Uint8Array, fileName: string, kind: keyof typeof MIME_TYPES) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: MIME_TYPES[kind] }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  // 瀏覽器可能還在讀取，所以晚一點才釋放記憶體
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
