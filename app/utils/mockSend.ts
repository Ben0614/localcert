import type { Certificate } from './generateZip'

export interface MockSendResult {
  email: string
  fileName: string
  status: 'success'
}

/** 模擬寄送：只等待一段時間後回傳假結果，不連接任何服務 */
export function mockSend(recipients: Certificate[], delay = 800): Promise<MockSendResult[]> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(recipients.map(({ email, fileName }) => ({ email, fileName, status: 'success' })))
    }, delay)
  })
}
