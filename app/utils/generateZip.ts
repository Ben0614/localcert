import JSZip from 'jszip'
import { renderCertificate, type Template } from './template'
import { UserError } from './uploadFile'

export interface Certificate {
  rowNumber: number
  name: string
  email: string
  fileName: string
  values: Record<string, string>
}

export interface GenerateOptions {
  signal: AbortSignal
  onProgress: (done: number) => void
}

const MAX_BLOCKING_TIME = 50

/** 讓瀏覽器有機會更新畫面與處理點擊。不用 setTimeout，因為分頁在背景時會被放慢到一秒一次 */
function yieldToMain(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      port1.close()
      resolve()
    }
    port2.postMessage(null)
  })
}

/** 逐份產生證書並打包。任何一份失敗或中途取消都會丟出錯誤，不會回傳不完整的 ZIP */
export async function generateZip(template: Template, certificates: Certificate[], { signal, onProgress }: GenerateOptions): Promise<Uint8Array> {
  const zip = new JSZip()
  let lastYield = performance.now()

  for (const [index, { rowNumber, name, fileName, values }] of certificates.entries()) {
    signal.throwIfAborted()
    try {
      zip.file(fileName, renderCertificate(template, values))
    }
    catch {
      throw new UserError(`第 ${rowNumber} 列「${name}」的證書產生失敗，已停止產生。請檢查該列資料後重試`)
    }
    if (performance.now() - lastYield > MAX_BLOCKING_TIME) {
      onProgress(index + 1)
      await yieldToMain()
      lastYield = performance.now()
    }
  }

  onProgress(certificates.length)
  const bytes = await zip.generateAsync({ type: 'uint8array' })
  signal.throwIfAborted()
  return bytes
}
