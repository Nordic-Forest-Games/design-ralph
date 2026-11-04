import { defineConfig, devices } from '@playwright/test'

// Every port a clone binds is a base plus RALPH_LOOP_ID, so sibling clones never collide.
const port = Number(process.env.TEST_PORT ?? 4000 + Number(process.env.RALPH_LOOP_ID ?? 0))

export default defineConfig({
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      // Design tests: written by RED agents from docs/features/<slug>/tests.md (tests/design/README.md).
      name: 'design',
      testDir: 'tests/design',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // Real mode: design tests never see the overlay or forced stub states.
  webServer: {
    command: `next dev -p ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    env: { DESIGN_MODE: '0' },
  },
})
