import { readFile } from 'node:fs/promises'
import { expect, type Download, type Page } from '@playwright/test'
import JSZip from 'jszip'

const DOCUMENT = 'word/document.xml'

export const sample = (name: string) => `public/samples/${name}`

export async function uploadTemplate(page: Page, file = sample('certificate-template.docx')) {
  await page.getByTestId('upload-docx').setInputFiles(file)
  await expect(page.getByTestId('variables')).toBeVisible()
}

export async function next(page: Page, title: string) {
  await page.getByTestId('next').click()
  await expect(page.getByTestId('step-heading')).toContainText(title)
}

/** 從第 1 步走到「名單與對應」，並上傳名單 */
export async function uploadBoth(page: Page, roster: Parameters<ReturnType<Page['getByTestId']>['setInputFiles']>[0]) {
  await page.goto('/app')
  await uploadTemplate(page)
  await next(page, '名單與對應')
  await page.getByTestId('upload-xlsx').setInputFiles(roster)
  await expect(page.getByTestId('people-count')).toBeVisible()
}

/** 解開下載的 ZIP，回傳每份證書的檔名與內文 */
export async function readCertificates(download: Download): Promise<Record<string, string>> {
  const zip = await JSZip.loadAsync(await readFile(await download.path()))
  const entries = await Promise.all(Object.values(zip.files).map(async file =>
    [file.name, await readDocument(await file.async('nodebuffer'))]))
  return Object.fromEntries(entries)
}

export async function readDocument(bytes: Buffer): Promise<string> {
  const xml = await (await JSZip.loadAsync(bytes)).file(DOCUMENT)!.async('string')
  return xml.replace(/<[^>]+>/g, '')
}

/** 整個頁面不能左右捲動 */
export async function expectNoPageScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBe(0)
}
