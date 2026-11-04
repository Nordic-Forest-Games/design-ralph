import { expect, type Page, test } from '@playwright/test'

// Runs against templates/next-mysql in design mode, using its auth stubs.

const overlay = (page: Page) => page.locator('[data-design-kit]')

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
