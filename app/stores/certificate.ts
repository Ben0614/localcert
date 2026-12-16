import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { checkRoster } from '../utils/checkRoster'
import { buildFileNames } from '../utils/fileName'
import type { DateStyle } from '../utils/formatDate'
import type { Certificate } from '../utils/generateZip'
import type { MockSendResult } from '../utils/mockSend'
import { getCellText, cleanText, type Roster } from '../utils/roster'
import type { Template } from '../utils/template'

export const STEPS = ['上傳範本', '名單與對應', '資料預檢', '預覽', '產生下載'] as const
const LAST_STEP = STEPS.length
const MAX_ZIP_SIZE = 200 * 1024 * 1024

/** 發證流程的唯一狀態。只存在記憶體，重新整理就會消失 */
export const useCertificateStore = defineStore('certificate', () => {
  const step = ref(1)
  const furthestStep = ref(1)
  const template = shallowRef<Template | null>(null)
  const roster = ref<Roster | null>(null)
  const removedCount = ref(0)
  /** 範本變數對應到名單的第幾欄 */
  const mapping = ref<Record<string, number | null>>({})
  const nameColumn = ref<number | null>(null)
  const emailColumn = ref<number | null>(null)
  const dateStyle = ref<DateStyle>('iso')
  const isReading = ref(false)
  const isGenerating = ref(false)
  const isSending = ref(false)
  const zip = shallowRef<Uint8Array | null>(null)
  const sendResults = shallowRef<MockSendResult[] | null>(null)

  const rows = computed(() => roster.value?.rows ?? [])
  const hasDates = computed(() => rows.value.some(row => row.cells.some(cell => 'date' in cell)))
  const usedColumns = computed(() => [...new Set(Object.values(mapping.value).filter(column => column !== null))])
  const unmappedVariables = computed(() => Object.keys(mapping.value).filter(variable => mapping.value[variable] === null))

  const check = computed(() => checkRoster(rows.value, {
    usedColumns: usedColumns.value,
    nameColumn: nameColumn.value,
    emailColumn: emailColumn.value,
    dateStyle: dateStyle.value,
  }))

  const certificates = computed<Certificate[]>(() => {
    const readColumn = (cells: typeof rows.value[number]['cells'], column: number | null) =>
      column === null ? '' : getCellText(cells[column]!, dateStyle.value)
    const names = rows.value.map(row => readColumn(row.cells, nameColumn.value))
    const fileNames = buildFileNames(names)
    return rows.value.map((row, index) => ({
      rowNumber: row.rowNumber,
      name: names[index]!,
      email: readColumn(row.cells, emailColumn.value),
      fileName: fileNames[index]!,
      values: Object.fromEntries(Object.entries(mapping.value).map(([variable, column]) => [variable, readColumn(row.cells, column)])),
    }))
  })

  /** 這一步還缺少什麼，已完成時為 null */
  function getBlocker(target: number): string | null {
    switch (target) {
      case 1:
        return template.value ? null : '請先上傳 Word 範本'
      case 2: {
        if (!roster.value) return '請先上傳 Excel 名單'
        if (unmappedVariables.value.length) return `還有變數沒有對應欄位：${unmappedVariables.value.join('、')}`
        if (nameColumn.value === null) return '請選擇姓名欄'
        const size = (template.value?.bytes.length ?? 0) * rows.value.length
        if (size > MAX_ZIP_SIZE) {
          return `預估檔案約 ${Math.round(size / 1024 / 1024)} MB，超過 200 MB 上限。請壓縮範本中的圖片，或將名單分批處理`
        }
        return null
      }
      case 3:
        if (rows.value.length === 0) return '名單中沒有學員，請回到上一步重新上傳'
        return check.value.errorCount ? `還有 ${check.value.errorCount} 個問題要處理` : null
      default:
        return null
    }
  }

  const blocker = computed(() => getBlocker(step.value))

  function canGoTo(target: number): boolean {
    if (isReading.value || isGenerating.value || target < 1 || target > LAST_STEP || target > furthestStep.value) return false
    return Array.from({ length: target - 1 }, (_, index) => index + 1).every(previous => getBlocker(previous) === null)
  }

  function goTo(target: number) {
    if (canGoTo(target)) step.value = target
  }

  function goNext() {
    if (isReading.value || isGenerating.value || blocker.value || step.value === LAST_STEP) return
    step.value++
    furthestStep.value = Math.max(furthestStep.value, step.value)
  }

  /** 資料一有變動，就不能再使用先前產生的結果 */
  function clearResults() {
    zip.value = null
    sendResults.value = null
    isSending.value = false
  }

  function findColumn(header: string): number | null {
    const headers = roster.value?.headers ?? []
    const exact = headers.indexOf(header)
    const index = exact >= 0 ? exact : headers.findIndex(item => item.toLowerCase() === header.toLowerCase())
    return index < 0 ? null : index
  }

  function mapVariables() {
    mapping.value = Object.fromEntries((template.value?.variables ?? []).map(variable => [variable, findColumn(variable)]))
    furthestStep.value = step.value
    clearResults()
  }

  function setTemplate(next: Template) {
    template.value = next
    mapVariables()
  }

  function setRoster(next: Roster) {
    roster.value = next
    removedCount.value = 0
    nameColumn.value = findColumn('姓名')
    emailColumn.value = findColumn('Email')
    mapVariables()
  }

  function setMapping(variable: string, column: number | null) {
    mapping.value[variable] = column
    clearResults()
  }

  function setNameColumn(column: number | null) {
    nameColumn.value = column
    clearResults()
  }

  function setEmailColumn(column: number | null) {
    emailColumn.value = column
    clearResults()
  }

  function setDateStyle(style: DateStyle) {
    dateStyle.value = style
    clearResults()
  }

  function editCell(rowId: number, column: number, input: string) {
    const row = rows.value.find(item => item.id === rowId)
    if (!row) return
    const text = cleanText(input)
    // 沒有改動就保留原本的儲存格，日期才能繼續跟著日期寫法變化
    if (text === getCellText(row.cells[column]!, dateStyle.value)) return
    row.cells[column] = { text }
    row.confirmedDistinct = false
    clearResults()
  }

  function removeRow(rowId: number) {
    if (!roster.value) return
    roster.value.rows = roster.value.rows.filter(row => row.id !== rowId)
    removedCount.value++
    clearResults()
  }

  function confirmDistinct(rowId: number) {
    const row = rows.value.find(item => item.id === rowId)
    if (row) row.confirmedDistinct = true
    clearResults()
  }

  /** 離開工具頁時清空所有資料 */
  function reset() {
    step.value = 1
    template.value = null
    roster.value = null
    removedCount.value = 0
    nameColumn.value = null
    emailColumn.value = null
    dateStyle.value = 'iso'
    isReading.value = false
    isGenerating.value = false
    mapVariables()
  }

  return {
    step, template, roster, removedCount, mapping, nameColumn, emailColumn, dateStyle, isReading, isGenerating, isSending, zip, sendResults,
    rows, hasDates, usedColumns, check, certificates, blocker,
    canGoTo, goTo, goNext, setTemplate, setRoster, setMapping, setNameColumn, setEmailColumn, setDateStyle,
    editCell, removeRow, confirmDistinct, reset,
  }
})
