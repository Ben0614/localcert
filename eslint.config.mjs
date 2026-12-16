// ESLint 設定（需先安裝 Nuxt ESLint 模組：npx nuxi module add eslint）
// 用工具強制執行 CLAUDE.md 的資安規則：不管是人還是 AI 寫的程式碼，違反就報錯。
import withNuxt from './.nuxt/eslint.config.mjs'

const storageMessage = '名單資料只能存在記憶體，不得存入瀏覽器儲存空間（見 CLAUDE.md 資安要求）'

export default withNuxt({
  rules: {
    // 防 XSS：Excel 內容一律用 {{ }} 文字插值顯示
    'vue/no-v-html': 'error',

    // 不得把名單資料存進瀏覽器
    'no-restricted-globals': ['error',
      { name: 'localStorage', message: storageMessage },
      { name: 'sessionStorage', message: storageMessage },
      { name: 'indexedDB', message: storageMessage },
    ],
    'no-restricted-properties': ['error',
      { object: 'window', property: 'localStorage', message: storageMessage },
      { object: 'window', property: 'sessionStorage', message: storageMessage },
      { object: 'window', property: 'indexedDB', message: storageMessage },
    ],

    // 防止執行動態程式碼
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-new-func': 'error',
  },
})
