<script setup lang="ts">
const store = useCertificateStore()
const statusText = useTemplateRef('statusText')

const people = computed(() => store.certificates.map(certificate => ({ certificate, problem: getEmailProblem(certificate.email) })))
const recipients = computed(() => people.value.filter(({ problem }) => !problem).map(({ certificate }) => certificate))
const skipped = computed(() => people.value.filter(({ problem }) => problem))

async function handleSend() {
  const { zip } = store
  store.isSending = true
  statusText.value?.focus() // 按鈕會停用，焦點移到狀態文字才不會消失
  const results = await mockSend(recipients.value)
  // 等待期間如果修改了資料，這次的結果就不能再用
  if (store.zip !== zip) return
  store.sendResults = results
  store.isSending = false
}
</script>

<template>
  <section class="panel" data-testid="mock-send">
    <h3>{{ store.sendResults ? '寄送結果' : '寄送前確認' }}</h3>
    <p class="message is-warning"><strong>模擬寄送，未實際發信</strong></p>

    <div v-if="recipients.length" class="table-wrapper" role="region" tabindex="0" aria-labelledby="recipients-caption">
      <table>
        <caption id="recipients-caption">收件人（{{ recipients.length }} 位）</caption>
        <thead>
          <tr>
            <th scope="col">姓名</th>
            <th scope="col">Email</th>
            <th scope="col">證書</th>
            <th v-if="store.sendResults" scope="col">結果</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="recipient in recipients" :key="recipient.rowNumber">
            <th scope="row">{{ recipient.name }}</th>
            <td>{{ recipient.email }}</td>
            <td>{{ recipient.fileName }}</td>
            <td v-if="store.sendResults">模擬成功</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="skipped.length" data-testid="mock-send-skipped">
      <h4>不會寄送（{{ skipped.length }} 位）</h4>
      <ul>
        <li v-for="{ certificate, problem } in skipped" :key="certificate.rowNumber">
          第 {{ certificate.rowNumber }} 列 {{ certificate.name }}：{{ problem }}
        </li>
      </ul>
    </div>

    <template v-if="!store.sendResults">
      <p v-if="!recipients.length">沒有可以寄送的 Email，請回到預檢修正。</p>
      <button type="button" class="button" :disabled="store.isSending || !recipients.length" data-testid="send" @click="handleSend">
        確認模擬寄送給 {{ recipients.length }} 位
      </button>
    </template>
    <p ref="statusText" role="status" tabindex="-1" data-testid="mock-send-status">
      <template v-if="store.isSending">模擬寄送中…</template>
      <template v-else-if="store.sendResults">已完成 {{ store.sendResults.length }} 位的模擬寄送</template>
    </p>
  </section>
</template>
