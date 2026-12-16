<script setup lang="ts">
import { STEPS } from '~/stores/certificate'

const store = useCertificateStore()
</script>

<template>
  <nav aria-label="步驟">
    <ol class="steps">
      <li v-for="(title, index) in STEPS" :key="title">
        <button
          type="button"
          class="step"
          :aria-current="store.step === index + 1 ? 'step' : undefined"
          :disabled="!store.canGoTo(index + 1)"
          :data-testid="`step-${index + 1}`"
          @click="store.goTo(index + 1)"
        >
          <span class="step-number">{{ index + 1 }}</span>
          <span class="step-title">{{ title }}</span>
        </button>
      </li>
    </ol>
  </nav>
</template>
