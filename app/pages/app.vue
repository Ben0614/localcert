<script setup lang="ts">
import { STEPS } from '~/stores/certificate'

useSeoMeta({ title: '證書批次產生器｜LocalCert 本機發證' })

const store = useCertificateStore()
const heading = useTemplateRef('heading')

// 換步驟後把焦點移到新標題，鍵盤與報讀軟體才知道內容已經更換
watch(() => store.step, async () => {
  await nextTick()
  heading.value?.focus()
})

function handleBeforeUnload(event: BeforeUnloadEvent) {
  if (store.roster) event.preventDefault()
}

onMounted(() => window.addEventListener('beforeunload', handleBeforeUnload))
onBeforeRouteLeave(() => !store.roster || window.confirm('離開後，名單與修改都會消失。確定要離開嗎？'))
onUnmounted(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  store.reset()
})
</script>

<template>
  <main class="tool" translate="no" data-testid="app-page">
    <!-- translate="no"：不讓瀏覽器的整頁翻譯把名單送出去 -->
    <header class="tool-header">
      <h1>證書批次產生器</h1>
      <p>名單只留在這個瀏覽器，不會上傳。</p>
      <NuxtLink to="/" data-testid="back-home">回介紹頁</NuxtLink>
    </header>

    <StepIndicator />

    <section class="step-content">
      <h2 ref="heading" tabindex="-1" data-testid="step-heading">{{ store.step }}. {{ STEPS[store.step - 1] }}</h2>
      <TemplateStep v-if="store.step === 1" />
      <RosterStep v-else-if="store.step === 2" />
      <CheckStep v-else-if="store.step === 3" />
      <PreviewStep v-else-if="store.step === 4" />
      <GenerateStep v-else />
    </section>

    <footer class="tool-footer">
      <button
        type="button"
        class="button is-quiet"
        :disabled="!store.canGoTo(store.step - 1)"
        data-testid="previous"
        @click="store.goTo(store.step - 1)"
      >
        上一步
      </button>
      <template v-if="store.step < STEPS.length">
        <p v-if="store.blocker" class="blocker" data-testid="blocker">{{ store.blocker }}</p>
        <button type="button" class="button" :disabled="store.blocker !== null || store.isReading" data-testid="next" @click="store.goNext">下一步</button>
      </template>
    </footer>
  </main>
</template>
