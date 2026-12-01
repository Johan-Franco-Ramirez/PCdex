import { defineConfig } from '@playwright/test'

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ?? process.env.PLAYWRIGHT_EXECUTABLE_PATH

export default defineConfig({
 testDir: './scripts',
 testMatch: 'functional.spec.ts',
 workers: 1,
 timeout: 60000,
 use: { headless: true, screenshot: 'only-on-failure', trace: 'retain-on-failure', ...(executablePath ? { launchOptions: { executablePath } } : {}) },
 reporter: 'list',
 webServer: { command: 'npm run dev -- --host 127.0.0.1', url: 'http://127.0.0.1:5173', reuseExistingServer: !process.env.CI, timeout: 30000 },
})
