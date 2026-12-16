<script setup lang="ts">
import { DATE_STYLES } from '~/utils/formatDate'

const store = useCertificateStore()

function load(fileName: string, bytes: Uint8Array) {
  const roster = parseRoster(fileName, bytes)
  if (store.roster && !window.confirm('更換名單後，畫面上的修改將消失。確定要更換嗎？')) return false
  store.setRoster(roster)
  return true
}

function getMappingHint(variable: string, column: number | null): string {
  if (column === null) return '尚未配對'
  return store.roster?.headers[column]?.toLowerCase() === variable.toLowerCase() ? '自動配對' : '已選擇'
}

const isUnmapped = computed(() => Object.values(store.mapping).includes(null))
</script>

<template>
  <p>名單要放在第一個工作表，第一列是欄名，每一列是一位學員，最多 500 人。</p>
  <FileUpload
    kind="xlsx"
    label="選擇 Excel 名單"
    busy-text="正在讀取名單…"
    :current-file-name="store.roster?.fileName"
    :load="load"
  />

  <template v-if="store.roster">
    <p data-testid="people-count">共 {{ store.rows.length }} 人</p>
    <fieldset class="panel">
      <legend>範本變數要填入哪一欄</legend>
      <div class="fields">
        <ColumnSelect
          v-for="(column, variable) in store.mapping"
          :key="variable"
          :model-value="column"
          :label="variable"
          :headers="store.roster.headers"
          empty-label="請選擇欄位"
          :hint="getMappingHint(variable, column)"
          :data-testid="`mapping-${variable}`"
          @update:model-value="store.setMapping(variable, $event)"
        />
      </div>
      <p v-if="isUnmapped" class="hint">
        名單沒有這項資料時，請在 Excel 加上這一欄後重新上傳；如果每張證書都相同，也可以直接打在 Word 裡。
      </p>
    </fieldset>

    <fieldset class="panel">
      <legend>姓名與 Email</legend>
      <div class="fields">
        <ColumnSelect
          :model-value="store.nameColumn"
          label="姓名欄（必選）"
          :headers="store.roster.headers"
          empty-label="請選擇欄位"
          hint="用來命名檔案"
          data-testid="name-column"
          @update:model-value="store.setNameColumn($event)"
        />
        <ColumnSelect
          :model-value="store.emailColumn"
          label="Email 欄（可不選）"
          :headers="store.roster.headers"
          empty-label="不使用 Email"
          hint="只用於模擬寄送"
          data-testid="email-column"
          @update:model-value="store.setEmailColumn($event)"
        />
      </div>
    </fieldset>

    <fieldset v-if="store.hasDates" class="panel" data-testid="date-style">
      <legend>日期寫法</legend>
      <p class="hint">套用到名單中所有的 Excel 日期。</p>
      <div class="choices">
        <label v-for="style in DATE_STYLES" :key="style.value">
          <input
            type="radio"
            name="date-style"
            :value="style.value"
            :checked="store.dateStyle === style.value"
            :data-testid="`date-style-${style.value}`"
            @change="store.setDateStyle(style.value)"
          >
          {{ style.label }}
        </label>
      </div>
    </fieldset>
  </template>
</template>
