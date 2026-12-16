<script setup lang="ts">
useSeoMeta({
  title: 'LocalCert 本機發證｜證書批次產生器',
  description: '上傳 Word 範本與 Excel 名單，一次產生所有學員的證書。名單全程留在你的瀏覽器，不上傳任何伺服器。',
})

const steps = [
  { title: '上傳範本', text: '在 Word 證書中寫上 {姓名}、{課程} 等變數，系統會自動找出來。' },
  { title: '名單與對應', text: '上傳 Excel 名單，選擇每個變數要填入哪一欄。' },
  { title: '資料預檢', text: '找出空白、重複與過長的資料，直接在畫面上修正。' },
  { title: '預覽', text: '逐位確認證書內容，也可以先下載一張看版面。' },
  { title: '產生下載', text: '每人一份 Word 檔，以姓名命名，打包成一個 ZIP。' },
]
</script>

<template>
  <main class="landing" data-testid="landing-page">
    <section class="hero">
      <div>
        <p class="brand">LocalCert 本機發證</p>
        <h1>一份範本、一份名單，<br>發完全班的證書</h1>
        <p class="lead">給講師、工作坊、社團與補習班。上傳 Word 範本與 Excel 名單，一次產生每位學員的證書。</p>
        <NuxtLink to="/app" class="button" data-testid="start">開始使用</NuxtLink>
      </div>
      <figure class="certificate">
        <p>結業證書</p>
        <p>茲證明 <mark>王小明</mark> 完成</p>
        <p><mark>Excel 入門工作坊</mark></p>
        <p><mark>115年12月12日</mark></p>
        <figcaption>標色的地方由名單自動填入</figcaption>
      </figure>
    </section>

    <section class="promise">
      <h2>名單不會上傳</h2>
      <p>範本、名單與證書都只在你的瀏覽器裡處理，沒有伺服器收到資料。關閉分頁後，資料就會消失。</p>
    </section>

    <section>
      <h2>五個步驟完成</h2>
      <ol class="how">
        <li v-for="step in steps" :key="step.title">
          <h3>{{ step.title }}</h3>
          <p>{{ step.text }}</p>
        </li>
      </ol>
    </section>
  </main>
</template>
