<script setup lang="ts">
defineProps<{
  label: string
  headers: string[]
  emptyLabel: string
  hint: string
}>()

const column = defineModel<number | null>({ required: true })
const id = useId()
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <select :id="id" v-model="column" :aria-describedby="`${id}-hint`">
      <option :value="null">{{ emptyLabel }}</option>
      <option v-for="(header, index) in headers" :key="header" :value="index">{{ header }}</option>
    </select>
    <span :id="`${id}-hint`" class="hint">{{ hint }}</span>
  </div>
</template>
