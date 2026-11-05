import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { expect, type Page, test } from '@playwright/test'

// Runs against templates/next-mysql in design mode, using its auth stubs.

const overlay = (page: Page) => page.locator('[data-design-kit]')

const TEMPLATE = path.resolve(import.meta.dirname, '../../../templates/next-mysql')

/** Frames `src` over the page, and collects every message the frame posts in `window.picks`. */
async function frameCollectingPicks(page: Page, src: string) {
  await page.evaluate((frameSrc) => {
    const picks: unknown[] = []
    Object.assign(window, { picks })
    window.addEventListener('message', (event) => picks.push(event.data))
    const frame = document.createElement('iframe')
    frame.src = frameSrc
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147483647'
    document.body.append(frame)
  }, src)
  return page.frameLocator('iframe')
}

const postedPicks = (page: Page) =>
  page.evaluate(() => (window as unknown as { picks: unknown[] }).picks)

async function openPanel(page: Page) {
  await overlay(page)
    .getByRole('button', { name: /^Design/ })
    .click()
}

async function forceStub(page: Page, name: string, state: string) {
  await overlay(page).getByRole('combobox', { name }).selectOption(state)
}

test('outlines stubbed UI, and forcing a stub state reloads the data', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-stub="auth/get-session"]')).toHaveCount(1)
  await expect(page.locator('html')).toHaveAttribute('data-design-kit-outline', '')

  await openPanel(page)
  await forceStub(page, 'get-session', 'empty')
  await expect(page).toHaveURL(/\/sign-in$/)

  // The panel remembers it was open.
  await overlay(page).getByRole('button', { name: 'All success' }).click()
  await page.goto('/')
  await expect(page).toHaveURL(/\/$/)
})

test("an action stub's error state shows as the form's message", async ({ page, baseURL }) => {
  const signedOut = encodeURIComponent(JSON.stringify({ 'auth/get-session': 'empty' }))
  await page.context().addCookies([{ name: 'design-kit-stubs', value: signedOut, url: baseURL }])
  await page.goto('/sign-in')
  await openPanel(page)
  await forceStub(page, 'start-session', 'error')
  await page.getByLabel('Email').fill('maja.lindqvist@example.com')
  await page.getByLabel('Password').fill('wrong password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Email or password is wrong.')).toBeVisible()
})

test('alt-click copies the file:line of the element', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'App' }).click({ modifiers: ['Alt'] })
  await expect(overlay(page).getByText(/^Copied /)).toBeVisible()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toMatch(/^templates\/next-mysql\/src\/app\/\(app\)\/layout\.tsx:\d+$/)
  await expect(page).toHaveURL(/\/$/)
})

test('the tweak route saves and reads tweaks.json', async ({ request }) => {
  const saved = await request.post('/design-kit/tweaks', { data: { set: { 'e2e.gap': 4 } } })
  expect(await saved.json()).toMatchObject({ 'e2e.gap': 4 })
  const cleared = await request.post('/design-kit/tweaks', { data: { unset: ['e2e.gap'] } })
  expect(await cleared.json()).not.toHaveProperty(['e2e.gap'])
})

test('alt-click in a frame posts the pick to the parent, and shift marks it as an add', async ({
  page,
}) => {
  await page.goto('/')
  const link = (await frameCollectingPicks(page, '/')).getByRole('link', { name: 'App' })
  await link.click({ modifiers: ['Alt'] })
  await link.click({ modifiers: ['Alt', 'Shift'] })
  await expect.poll(async () => (await postedPicks(page)).length).toBe(2)
  const picks = await postedPicks(page)
  expect(picks).toMatchObject([
    {
      type: 'design-kit:pick',
      src: expect.stringMatching(/layout\.tsx:\d+$/),
      component: 'AppLayout',
      add: false,
      // next/link's <a> has no stamp, so the pick is the layout's header around it.
      text: expect.stringContaining('App'),
    },
    { type: 'design-kit:pick', add: true },
  ])
  // The header is stamped in the layout, not in components/ui: it has no owner.
  expect(picks[0]).not.toHaveProperty('owner')
})

test("a pick on a shared component names the call site that used it, and the element's text", async ({
  page,
}) => {
  // The gallery is a client component. The DOM above each Button is a Row from components/ui and
  // then the gallery's Section, so only React's owner gives the line of the <Button> itself.
  const gallery = await readFile(path.join(TEMPLATE, 'src/app/ui-gallery/gallery.tsx'), 'utf8')
  const lineOf = (jsx: string) => gallery.split('\n').findIndex((line) => line.includes(jsx)) + 1
  const ownerAt = (jsx: string) => ({
    src: `templates/next-mysql/src/app/ui-gallery/gallery.tsx:${lineOf(jsx)}`,
    component: 'Gallery',
  })

  await page.goto('/')
  const frame = await frameCollectingPicks(page, '/ui-gallery')
  await frame
    .getByRole('button', { name: 'Create issue' })
    .first()
    .click({ modifiers: ['Alt'] })
  // A Button inside another shared component: MenuTrigger renders it through Base UI's `render`.
  await frame.getByRole('button', { name: 'Options' }).click({ modifiers: ['Alt', 'Shift'] })
  await expect.poll(async () => (await postedPicks(page)).length).toBe(2)

  const button = expect.stringMatching(
    /^templates\/next-mysql\/src\/components\/ui\/button\.tsx:\d+$/
  )
  expect(await postedPicks(page)).toEqual([
    {
      type: 'design-kit:pick',
      src: button,
      component: 'Button',
      add: false,
      text: 'Create issue',
      owner: ownerAt('<Button variant="primary">Create issue</Button>'),
    },
    {
      type: 'design-kit:pick',
      src: button,
      component: 'Button',
      add: true,
      text: 'Options',
      owner: ownerAt('<MenuTrigger>Options</MenuTrigger>'),
    },
  ])
})

test('a pick is posted only to the origin DESIGN_KIT_PARENT_ORIGIN names', async ({
  page,
  baseURL,
}) => {
  // The server runs with DESIGN_KIT_PARENT_ORIGIN set to baseURL (playwright.config.ts). A framing
  // page on any other origin gets nothing: the pick is not posted to every origin.
  const { port } = new URL(baseURL ?? '')
  await page.goto(`http://parent.localhost:${port}/`)
  const frame = await frameCollectingPicks(page, '/')
  await frame.getByRole('link', { name: 'App' }).click({ modifiers: ['Alt'] })
  // The pick is posted before the source is copied, so the toast says the click was handled.
  await expect(frame.locator('[data-design-kit]').getByText(/layout\.tsx:\d+$/)).toBeVisible()
  expect(await postedPicks(page)).toEqual([])
})
