import { defineConfig, devices } from '@playwright/test'

// The kit's end-to-end checks run against the app template in design mode. Its own port, so a
// real-mode server for the template's design tests is never reused by mistake.
const port = Number(process.env.KIT_E2E_PORT ?? 4200 + Number(process.env.RALPH_LOOP_ID ?? 0))

export default defineConfig({
  testDir: 'e2e',
  // One spec at a time: error-reset.spec.ts writes source files, and every hot update reaches
  // every page open on the dev server.
  workers: 1,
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
    // The framing page's origin, as the harness sets it for a preview's `next dev` (D90).
    env: { DESIGN_MODE: '1', DESIGN_KIT_PARENT_ORIGIN: `http://localhost:${port}` },
  },
})
