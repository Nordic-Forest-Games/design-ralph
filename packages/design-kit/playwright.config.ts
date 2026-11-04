import { defineConfig, devices } from '@playwright/test'

// The kit's end-to-end checks run against the app template in design mode. Its own port, so a
// real-mode server for the template's design tests is never reused by mistake.
const port = Number(process.env.KIT_E2E_PORT ?? 4200 + Number(process.env.RALPH_LOOP_ID ?? 0))

export default defineConfig({
  testDir: 'e2e',
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${port}`,
    permissions: ['clipboard-read', 'clipboard-write'],
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `pnpm exec next dev -p ${port}`,
    cwd: '../../templates/next-mysql',
    url: `http://localhost:${port}/sign-in`,
    reuseExistingServer: !process.env.CI,
    env: { DESIGN_MODE: '1' },
  },
})
