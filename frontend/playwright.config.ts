import {defineConfig} from '@playwright/test'
const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH
export default defineConfig({testDir:'./scripts',testMatch:'functional.spec.ts',workers:1,timeout:60000,use:{headless:true,screenshot:'only-on-failure',trace:'retain-on-failure',...(executablePath?{launchOptions:{executablePath}}:{})},reporter:'list'})
