<script setup lang="ts">
import type { OfficeKind } from '~/utils/uploadFile'

const props = defineProps<{
  kind: OfficeKind
  label: string
  busyText: string
  currentFileName?: string
  /** 解析檔案並存進 store，使用者取消更換時回傳 false */
  load: (fileName: string, bytes: Uint8Array) => boolean
}>()

const store = useCertificateStore()
const input = useTemplateRef('input')
const errorMessage = ref('')
const isKept = ref(false)
let isUnmounted = false
onBeforeUnmount(() => isUnmounted = true)

async function handleChange() {
  const file = input.value?.files?.[0]
  if (!file) return
  store.isReading = true
  errorMessage.value = ''
  isKept.value = false
  // 解析會佔住主執行緒，先留時間讓畫面顯示「正在讀取」
  await new Promise(resolve => setTimeout(resolve, 50))
  try {
    const bytes = await readOfficeFile(file, props.kind)
    if (isUnmounted) return // 已經離開工具頁，不能再把資料寫回去
    isKept.value = !props.load(file.name, bytes)
  }
  catch (error) {
    if (isUnmounted) return
    errorMessage.value = toUserMessage(error, '檔案無法讀取，可能已經損壞，請重新存檔後再試一次')
    isKept.value = true
  }
  store.isReading = false
  await nextTick()
  if (!input.value) return
  input.value.value = '' // 修正同一個檔案後可以再選一次
  input.value.focus()
}
</script>

<template>
  <div class="upload">
    <label class="button" :class="{ 'is-disabled': store.isReading }">
      <input
        ref="input"
        type="file"
        class="visually-hidden"
        :accept="`.${kind}`"
        :disabled="store.isReading"
        :aria-describedby="errorMessage ? `${kind}-error` : undefined"
        :data-testid="`upload-${kind}`"
        @change="handleChange"
      >
      {{ label }}
    </label>
    <p role="status" class="upload-status" :data-testid="`upload-${kind}-status`">
      <template v-if="store.isReading">{{ busyText }}</template>
      <template v-else-if="currentFileName">{{ isKept ? '仍在使用：' : '已上傳：' }}{{ currentFileName }}</template>
    </p>
    <p v-if="errorMessage" :id="`${kind}-error`" role="alert" class="message is-error" :data-testid="`upload-${kind}-error`">
      <strong>無法使用這個檔案：</strong>{{ errorMessage }}
    </p>
  </div>
</template>
