<script setup lang="ts">
const store = useCertificateStore()
const index = ref(0)
const errorMessage = ref('')
const position = useTemplateRef('position')

const certificate = computed(() => store.certificates[index.value]!)
const paragraphs = computed(() => getPreview(store.template!, certificate.value.values))

function move(offset: number) {
  index.value += offset
  errorMessage.value = ''
  // 到第一位或最後一位時按鈕會停用，焦點移到位置文字才不會消失
  if (index.value === 0 || index.value === store.certificates.length - 1) position.value?.focus()
}

function handleDownload() {
  errorMessage.value = ''
  try {
    downloadFile(renderCertificate(store.template!, certificate.value.values), certificate.value.fileName, 'docx')
  }
  catch {
    errorMessage.value = '這張證書產生失敗，請再試一次。如果持續失敗，請檢查這位學員的資料'
  }
}
</script>

<template>
  <div class="toolbar">
    <p ref="position" role="status" tabindex="-1" data-testid="preview-position">第 {{ index + 1 }} 位，共 {{ store.certificates.length }} 位</p>
    <button type="button" class="button is-quiet" :disabled="index === 0" data-testid="preview-previous" @click="move(-1)">上一位</button>
    <button type="button" class="button is-quiet" :disabled="index === store.certificates.length - 1" data-testid="preview-next" @click="move(1)">下一位</button>
  </div>

  <article class="certificate" data-testid="preview">
    <p v-for="(segments, paragraphIndex) in paragraphs" :key="paragraphIndex">
      <template v-for="(segment, segmentIndex) in segments" :key="segmentIndex">
        <mark v-if="segment.filled">{{ segment.text }}</mark>
        <template v-else>{{ segment.text }}</template>
      </template>
    </p>
  </article>

  <p class="hint">這裡只顯示文字，版面請下載後用 Word 確認。</p>
  <button type="button" class="button" data-testid="download-one" @click="handleDownload">下載這一張</button>
  <span class="file-name">{{ certificate.fileName }}</span>
  <p v-if="errorMessage" role="alert" class="message is-error">{{ errorMessage }}</p>
</template>
