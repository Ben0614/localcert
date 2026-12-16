<script setup lang="ts">
const store = useCertificateStore()
const done = ref(0)
const status = ref('')
const errorMessage = ref('')
const statusText = useTemplateRef('statusText')
let controller: AbortController | undefined

const total = computed(() => store.certificates.length)

function download() {
  downloadFile(store.zip!, '證書.zip', 'zip')
}

async function handleGenerate() {
  controller = new AbortController()
  const { signal } = controller
  done.value = 0
  errorMessage.value = ''
  status.value = `開始產生 ${total.value} 份證書`
  store.isGenerating = true
  statusText.value?.focus() // 按鈕會停用，焦點移到狀態文字才不會消失
  try {
    store.zip = await generateZip(store.template!, store.certificates, { signal, onProgress: value => done.value = value })
    status.value = `已完成 ${total.value} 份，下載已開始`
    download()
  }
  catch (error) {
    status.value = signal.aborted ? '已取消，沒有下載任何檔案' : ''
    if (!signal.aborted) errorMessage.value = toUserMessage(error)
  }
  store.isGenerating = false
}

function handleCancel() {
  controller?.abort()
  statusText.value?.focus()
}

// 離開工具頁時停止產生，避免之後又跳出下載
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <p>每位學員一份 Word 檔，以姓名命名，全部放進「證書.zip」。</p>

  <div class="toolbar">
    <button v-if="store.zip" type="button" class="button" data-testid="download-again" @click="download">再次下載</button>
    <button v-else type="button" class="button" :disabled="store.isGenerating" data-testid="generate" @click="handleGenerate">
      產生 {{ total }} 份證書
    </button>
    <button v-if="store.isGenerating" type="button" class="button is-quiet" data-testid="cancel" @click="handleCancel">取消</button>
  </div>

  <div v-if="store.isGenerating" class="progress">
    <label for="generate-progress">{{ done < total ? '產生中' : '正在打包' }}</label>
    <progress id="generate-progress" :value="done" :max="total" />
    <span data-testid="progress">{{ done }}／{{ total }}</span>
  </div>

  <p ref="statusText" role="status" tabindex="-1" data-testid="generate-status">{{ status }}</p>
  <p v-if="errorMessage" role="alert" class="message is-error" data-testid="generate-error">{{ errorMessage }}</p>

  <MockSendPanel v-if="store.zip && store.emailColumn !== null" />
</template>
