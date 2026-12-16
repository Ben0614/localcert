import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    coverage: { reporter: ['text', 'lcov'] }, // lcov 供 SonarQube 讀取
  },
})
