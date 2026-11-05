import { defineConfig, devices } from '@playwright/test'

// The kit's end-to-end checks run in design mode against the app template, and those in
// e2e/harness-ui against the harness UI. The template gets its own port, so a real-mode server for
// its design tests is never reused by mistake. The UI gets its dev port, as `pnpm --filter
// @harness/ui dev` binds it: that server is often running as the harness's own preview, and Next
// refuses a second `next dev` in one app.
const loop = Number(process.env.RALPH_LOOP_ID ?? 0)
const port = Number(process.env.KIT_E2E_PORT ?? 4200 + loop)
const uiPort = 3000 + loop

export default defineConfig({
  testDir: 'e2e',
  // One spec at a time: error-reset.spec.ts writes source files, and every hot update reaches
  // every page open on the dev server.
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    permissions: ['clipboard-read', 'clipboard-write'],
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'template',
      testIgnore: '**/harness-ui/**',
      use: { baseURL: `http://localhost:${port}` },
    },
    {
      name: 'harness-ui',
      testDir: 'e2e/harness-ui',
      use: { baseURL: `http://localhost:${uiPort}` },
    },
  ],
  webServer: [
    {
      command: `pnpm exec next dev -p ${port}`,
      cwd: '../../templates/next-mysql',
      url: `http://localhost:${port}/sign-in`,
      reuseExistingServer: !process.env.CI,
      // The framing page's origin, as the harness sets it for a preview's `next dev` (D90).
      env: { DESIGN_MODE: '1', DESIGN_KIT_PARENT_ORIGIN: `http://localhost:${port}` },
    },
    {
      command: `pnpm exec next dev -p ${uiPort}`,
      cwd: '../ui',
      url: `http://localhost:${uiPort}/sign-in`,
      reuseExistingServer: !process.env.CI,
      env: { DESIGN_MODE: '1' },
    },
  ],
})
