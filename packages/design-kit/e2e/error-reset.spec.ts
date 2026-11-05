import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { expect, type Page, test } from '@playwright/test'

// Runs against templates/next-mysql in design mode. A server component under (app) is written
// broken (a component used before it's imported), which trips (app)/error.tsx, then fixed 1 s
// later: the fix must show with no reload. The page lives on its own route, so the other specs
// never load it broken, and the route is deleted afterwards.

const ROUTE = '/error-reset-e2e'
const DIR = path.resolve(
  import.meta.dirname,
  '../../../templates/next-mysql/src/app/(app)/error-reset-e2e'
)
const FILE = path.join(DIR, 'page.tsx')
const TRIALS = 10
const FIX_DELAY_MS = 1000

/** The page, rendering `mark` in a Button. Without the import, Button is used before it's imported. */
function source(mark: string, imported: boolean): string {
  const header = imported ? "import { Button } from '@/components/ui'\n\n" : ''
  return `${header}export default function ErrorResetPage() {\n  return <Button>${mark}</Button>\n}\n`
}

/** Opens the route showing `mark`, and sets a window marker that only a reload clears. */
async function openWorking(page: Page, mark: string) {
  await writeFile(FILE, source(mark, true))
  // A new route 404s until the dev server has seen its file.
  await expect
    .poll(async () => (await page.request.get(ROUTE)).text(), { timeout: 60_000 })
    .toContain(mark)
  await page.goto(ROUTE)
  await expect(page.locator('main').getByText(mark)).toBeVisible({ timeout: 60_000 })
  await page.evaluate(() => Object.assign(window, { errorResetMarker: true }))
}

async function writeBroken(page: Page, mark: string) {
  await writeFile(FILE, source(mark, false))
  await expect(page.locator('main').getByText("This page didn't load")).toBeVisible({
    timeout: 10_000,
  })
}

const reloaded = (page: Page) => page.evaluate(() => !('errorResetMarker' in window))

/** Resolves to the page's clock when `main` first shows `text`, polled every frame. */
async function shownAt(page: Page, text: string, timeout: number): Promise<number> {
  const handle = await page.waitForFunction(
    (t) => (document.querySelector('main')?.textContent?.includes(t) ? Date.now() : false),
    text,
    { polling: 'raf', timeout }
  )
  return (await handle.jsonValue()) as number
}

const recoveries: number[] = []

test.describe('a stuck error boundary resets on the next hot update', () => {
  test.beforeAll(async () => {
    await mkdir(DIR, { recursive: true })
  })

  test.afterAll(async () => {
    await rm(DIR, { recursive: true, force: true })
    if (recoveries.length > 0) {
      const sorted = [...recoveries].sort((a, b) => a - b)
      console.log(
        `error reset: ${recoveries.length}/${TRIALS} recovered, fix write to visible ms: ` +
          `median ${sorted[Math.floor(sorted.length / 2)]}, max ${sorted.at(-1)}, ` +
          `all [${recoveries.join(', ')}]`
      )
    }
  })

  for (let trial = 1; trial <= TRIALS; trial++) {
    test(`trial ${trial}: a broken write, then the fix 1 s later, shows with no reload`, async ({
      page,
    }) => {
      test.setTimeout(90_000)
      await openWorking(page, `ready-${trial}`)
      const brokenAt = Date.now()
      await writeBroken(page, `broken-${trial}`)
      await page.waitForTimeout(Math.max(0, brokenAt + FIX_DELAY_MS - Date.now()))

      const fixedAt = Date.now()
      await writeFile(FILE, source(`fixed-${trial}`, true))
      const visibleAt = await shownAt(page, `fixed-${trial}`, 10_000)
      recoveries.push(visibleAt - fixedAt)
      console.log(`trial ${trial}: fix visible ${visibleAt - fixedAt} ms after the write`)
      expect(await reloaded(page)).toBe(false)
    })
  }

  test('a write that is still broken retries once and does not loop', async ({ page }) => {
    test.setTimeout(90_000)
    await openWorking(page, 'ready-loop')
    await writeBroken(page, 'broken-loop-1')
    const fetches: string[] = []
    page.on('request', (request) => {
      if (request.headers().rsc === '1' && new URL(request.url()).pathname === ROUTE) {
        fetches.push(request.url())
      }
    })

    await writeFile(FILE, source('broken-loop-2', false))
    // The hot update's refetch, then the one retry.
    await expect.poll(() => fetches.length, { timeout: 10_000 }).toBe(2)
    await page.waitForTimeout(3000)
    expect(fetches).toHaveLength(2)
    await expect(page.locator('main').getByText("This page didn't load")).toBeVisible()
    expect(await reloaded(page)).toBe(false)
  })
})
