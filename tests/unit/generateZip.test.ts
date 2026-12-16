import JSZip from 'jszip'
import PizZip from 'pizzip'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { generateZip, type Certificate } from '../../app/utils/generateZip'
import { mockSend } from '../../app/utils/mockSend'
import { parseTemplate } from '../../app/utils/template'
import { DOCUMENT, readSample } from './helpers'

const template = parseTemplate('範本.docx', readSample('certificate-template.docx'))

function makeCertificates(count: number): Certificate[] {
  return Array.from({ length: count }, (_, index) => ({
    rowNumber: index + 2,
    name: `學員${index + 1}`,
    email: `student${index + 1}@example.com`,
    fileName: `學員${index + 1}.docx`,
    values: { 姓名: `學員${index + 1}號`, 課程: 'Excel', 日期: '2026-12-12' },
  }))
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('批次產生', () => {
  it('每人一份，內容不會混到別人的資料', async () => {
    const certificates = makeCertificates(30)
    const onProgress = vi.fn()
    const bytes = await generateZip(template, certificates, { signal: new AbortController().signal, onProgress })

    const zip = await JSZip.loadAsync(bytes)
    expect(Object.keys(zip.files)).toEqual(certificates.map(({ fileName }) => fileName))
    for (const { fileName, values } of certificates) {
      const xml = new PizZip(await zip.file(fileName)!.async('uint8array')).file(DOCUMENT)!.asText()
      expect(xml.match(/學員\d+號/g)).toEqual([values.姓名])
    }
    expect(onProgress).toHaveBeenLastCalledWith(30)
  })

  it('其中一份失敗就停止，並指出是哪一位學員', async () => {
    const certificates = makeCertificates(5)
    certificates[2]!.values.課程 = ''
    await expect(generateZip(template, certificates, { signal: new AbortController().signal, onProgress: () => {} }))
      .rejects.toThrow('第 4 列「學員3」')
  })

  it('產生途中取消', async () => {
    // 讓每次讀取時間都前進 100 毫秒，每一份都會讓出主執行緒，結果不受電腦速度影響
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now += 100)
    const controller = new AbortController()
    const onProgress = vi.fn((done: number) => {
      if (done === 2) controller.abort()
    })
    await expect(generateZip(template, makeCertificates(5), { signal: controller.signal, onProgress })).rejects.toThrow()
    expect(onProgress.mock.calls).toEqual([[1], [2]])
  })

  it('打包時取消也不會回傳 ZIP', async () => {
    const controller = new AbortController()
    const certificates = makeCertificates(3)
    const onProgress = (done: number) => {
      if (done === certificates.length) controller.abort()
    }
    await expect(generateZip(template, certificates, { signal: controller.signal, onProgress })).rejects.toThrow()
  })
})

describe('模擬寄送', () => {
  it('結果與收件人一致，全部成功', async () => {
    const recipients = makeCertificates(2)
    expect(await mockSend(recipients, 0)).toEqual([
      { email: 'student1@example.com', fileName: '學員1.docx', status: 'success' },
      { email: 'student2@example.com', fileName: '學員2.docx', status: 'success' },
    ])
  })
})
