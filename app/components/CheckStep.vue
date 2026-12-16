<script setup lang="ts">
import type { RosterRow } from '~/utils/roster'

const store = useCertificateStore()
const summary = useTemplateRef('summary')

/** 只顯示會用到的欄位，順序與 Excel 相同 */
const columns = computed(() => (store.roster?.headers ?? [])
  .map((header, index) => ({ header, index }))
  .filter(({ index }) => store.usedColumns.includes(index) || index === store.nameColumn || index === store.emailColumn))

/** 一次整理好每一列要顯示的內容 */
const tableRows = computed(() => store.rows.map((row) => {
  const check = store.check.rows.get(row.id)!
  const levels = Object.values(check.cells).map(issue => issue.level)
  return {
    row,
    duplicateOf: check.duplicateOf,
    level: check.duplicateOf || levels.includes('error') ? 'error' : levels[0],
    cells: columns.value.map(({ header, index }) => ({
      index,
      label: `第 ${row.rowNumber} 列${header}`,
      text: getCellText(row.cells[index]!, store.dateStyle),
      issue: check.cells[index],
      issueId: `issue-${row.id}-${index}`,
    })),
  }
}))

function handleEdit(row: RosterRow, column: number, event: Event) {
  const input = event.target as HTMLInputElement
  store.editCell(row.id, column, input.value)
  // 清理後的內容若與原本相同，畫面不會自動更新
  input.value = getCellText(row.cells[column]!, store.dateStyle)
}

// 以下兩個按鈕按完就會消失，所以把焦點移到檢查結果
function handleRemove(row: RosterRow) {
  store.removeRow(row.id)
  summary.value?.focus()
}

function handleConfirm(row: RosterRow) {
  store.confirmDistinct(row.id)
  summary.value?.focus()
}
</script>

<template>
  <p>直接在表格中修改，離開該格後會自動重新檢查。原本的 Excel 檔不會改變。</p>
  <div ref="summary" role="status" tabindex="-1" class="summary" data-testid="check-summary">
    <p v-if="store.check.errorCount" class="message is-error">
      <strong>必須處理：{{ store.check.errorCount }} 個</strong>
    </p>
    <p v-else-if="store.rows.length" class="message is-success">
      <strong>可以產生 {{ store.rows.length }} 張證書</strong>
    </p>
    <p v-if="store.check.warningCount" class="message is-warning">
      <strong>提醒：{{ store.check.warningCount }} 個</strong>（不影響產生證書）
    </p>
    <p v-if="store.removedCount">已移除 {{ store.removedCount }} 列</p>
  </div>

  <div v-if="store.rows.length" class="table-wrapper" role="region" tabindex="0" aria-labelledby="roster-caption">
    <table data-testid="roster-table">
      <caption id="roster-caption">名單預檢結果</caption>
      <thead>
        <tr>
          <th scope="col">列</th>
          <th v-for="column in columns" :key="column.index" scope="col">{{ column.header }}</th>
          <th scope="col">處理</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="{ row, duplicateOf, level, cells } in tableRows" :key="row.id" :data-testid="`row-${row.rowNumber}`">
          <th scope="row">
            {{ row.rowNumber }}
            <span v-if="level" class="issue" :class="`is-${level}`">{{ level === 'error' ? '必須處理' : '提醒' }}</span>
          </th>
          <td v-for="cell in cells" :key="cell.index">
            <input
              type="text"
              autocomplete="off"
              spellcheck="false"
              :data-testid="`cell-${row.rowNumber}-${cell.index}`"
              :class="cell.issue && `is-${cell.issue.level}`"
              :value="cell.text"
              :aria-label="cell.label"
              :aria-invalid="cell.issue?.level === 'error'"
              :aria-describedby="cell.issue ? cell.issueId : undefined"
              @change="handleEdit(row, cell.index, $event)"
            >
            <p v-if="cell.issue" :id="cell.issueId" class="issue" :class="`is-${cell.issue.level}`">
              <strong>{{ cell.issue.level === 'error' ? '必須處理：' : '提醒：' }}</strong>{{ cell.issue.message }}
            </p>
          </td>
          <td>
            <p v-if="duplicateOf" class="issue is-error">
              <strong>必須處理：</strong>與第 {{ duplicateOf }} 列相同
            </p>
            <div class="row-actions">
              <button v-if="duplicateOf" type="button" class="button is-small" :data-testid="`confirm-${row.rowNumber}`" @click="handleConfirm(row)">
                是不同人，保留
              </button>
              <button
                type="button"
                class="button is-small is-quiet"
                :aria-label="`移除第 ${row.rowNumber} 列`"
                :data-testid="`remove-${row.rowNumber}`"
                @click="handleRemove(row)"
              >
                移除
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
