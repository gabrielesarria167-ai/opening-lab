import { resolve } from 'path'
import { defineConfig } from 'vitest/config'
import { eco } from './electron.vite.config'

export default defineConfig({
  plugins: [eco()],
  resolve: { alias: { '@renderer': resolve('src/renderer/src') } },
  test: { include: ['src/**/*.test.ts', 'tests/unit/**/*.test.ts'] }
})
