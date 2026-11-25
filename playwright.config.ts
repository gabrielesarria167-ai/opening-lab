import { defineConfig } from '@playwright/test'

// Electron e2e: run after `electron-vite build` (npm run test:e2e does both).
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  workers: 1,
  reporter: 'list'
})
