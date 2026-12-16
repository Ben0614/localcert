<script setup lang="ts">
const store = useCertificateStore()

const samples = [
  { file: 'certificate-template.docx', label: '範例範本（Word）' },
  { file: 'students-ok.xlsx', label: '正常名單（Excel）' },
  { file: 'students-error.xlsx', label: '有錯誤的名單（Excel）' },
]

function load(fileName: string, bytes: Uint8Array) {
  store.setTemplate(parseTemplate(fileName, bytes))
  return true
}
</script>

<template>
  <p>在 Word 證書中，把每個人不同的內容改成大括號，例如 <code>{姓名}</code>。大括號要用半形。</p>
  <FileUpload
    kind="docx"
    label="選擇 Word 範本"
    busy-text="正在讀取範本…"
    :current-file-name="store.template?.fileName"
    :load="load"
  />

  <div v-if="store.template" class="panel">
    <h3>找到 {{ store.template.variables.length }} 個變數</h3>
    <ul class="tags" data-testid="variables">
      <li v-for="variable in store.template.variables" :key="variable">{{ variable }}</li>
    </ul>
  </div>

  <div class="panel">
    <h3>沒有檔案？先用範例試試</h3>
    <ul>
      <li v-for="sample in samples" :key="sample.file">
        <a :href="`/samples/${sample.file}`" download :data-testid="`sample-${sample.file}`">{{ sample.label }}</a>
      </li>
    </ul>
  </div>
</template>
