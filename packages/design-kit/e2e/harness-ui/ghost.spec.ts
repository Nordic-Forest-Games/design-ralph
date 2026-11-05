import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { expect, type Page, test } from '@playwright/test'

// Runs against packages/ui in design mode: the `harness-ui` project in playwright.config.ts. The
// gallery's Ghost sits on /ui-gallery, which names no feature, so each post is given this spec's
// own feature folder, which is deleted afterwards.

const UI = path.resolve(import.meta.dirname, '../../../ui')
const FEATURE = 'ghost-e2e'
const DIR = path.join(UI, 'docs', 'features', FEATURE)
const LOG = path.join(DIR, 'design-log.md')

/** Every file under packages/ui/src, with a hash of its content. */
async function snapshotSrc(): Promise<Record<string, string>> {
  const files: Record<string, string> = {}
  const src = path.join(UI, 'src')
  for (const entry of await readdir(src, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) {
      const file = path.join(entry.parentPath, entry.name)
      files[path.relative(src, file)] = createHash('sha1')
        .update(await readFile(file))
        .digest('hex')
    }
  }
  return files
}

const logLines = async () => (await readFile(LOG, 'utf8')).split('\n').filter(Boolean)

/** Opens the gallery with the Ghost's posts sent for FEATURE, as a /p/<project>/<feature> URL would. */
async function openGhost(page: Page) {
  await page.route('**/design-kit/ghost', (route) =>
    route.continue({
      postData: JSON.stringify({ ...route.request().postDataJSON(), feature: FEATURE }),
    })
  )
  await page.goto('/ui-gallery')
  const ghost = page.locator('[data-ghost="gallery-empty-state"]')
  await expect(ghost).toBeVisible()
  return ghost
}

/** Clicks `name` and returns the route's answer. */
async function answer(page: Page, name: 'Accept' | 'Dismiss') {
  const ghost = page.locator('[data-ghost="gallery-empty-state"]')
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith('/design-kit/ghost')),
    ghost.getByRole('button', { name, exact: true }).click(),
  ])
  expect(response.status()).toBe(200)
  const body = (await response.json()) as { feature: string }
  expect(body.feature, 'the dev server has DESIGN_KIT_FEATURE set: restart it without').toBe(
    FEATURE
  )
}

test.describe("a Ghost's answer goes to the design log", () => {
  test.beforeEach(async () => {
    await rm(DIR, { recursive: true, force: true })
    await mkdir(DIR, { recursive: true })
  })

  test.afterAll(async () => {
    await rm(DIR, { recursive: true, force: true })
  })

  test('Accept appends one line and changes no source file', async ({ page }) => {
    const before = await snapshotSrc()
    const ghost = await openGhost(page)
    await answer(page, 'Accept')
    await expect(ghost.getByText('Accepted')).toBeVisible()
    expect(await logLines()).toEqual([
      '- [ghost-accepted] gallery-empty-state: Empty state ← "user accepted the ghost"',
    ])
    expect(await snapshotSrc()).toEqual(before)
  })

  test('Dismiss hides the Ghost and appends its line', async ({ page }) => {
    const before = await snapshotSrc()
    const ghost = await openGhost(page)
    await answer(page, 'Dismiss')
    await expect(ghost).toHaveCount(0)
    expect(await logLines()).toEqual([
      '- [ghost-rejected] gallery-empty-state: Empty state ← "user dismissed the ghost"',
    ])
    expect(await snapshotSrc()).toEqual(before)
  })
})
