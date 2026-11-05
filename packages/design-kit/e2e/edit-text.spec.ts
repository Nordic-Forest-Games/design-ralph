import { readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { expect, type Page, test } from '@playwright/test'

// Runs against templates/next-mysql in design mode. Each test edits the template's source through
// the overlay, with no model, and puts the file back after.

const template = path.resolve(import.meta.dirname, '../../../templates/next-mysql')
const overlay = (page: Page) => page.locator('[data-design-kit]')

/** Replaces the file in one step, so the dev server never reads half of it. */
async function writeAtomically(file: string, text: string) {
  await writeFile(`${file}.tmp`, text)
  await rename(`${file}.tmp`, file)
}

/** Runs `body`, then restores `files` (paths in the template) to what they were. */
async function restoring(files: string[], body: () => Promise<void>) {
  const originals = await Promise.all(files.map((f) => readFile(path.join(template, f), 'utf8')))
  try {
    await body()
  } finally {
    await Promise.all(
      files.map((f, i) => writeAtomically(path.join(template, f), originals[i] ?? ''))
    )
  }
}

async function markLoaded(page: Page) {
  await page.evaluate(() => Object.assign(window, { notReloaded: true }))
}

async function notReloaded(page: Page) {
  expect(await page.evaluate(() => 'notReloaded' in window)).toBe(true)
}

async function editInPlace(page: Page, target: ReturnType<Page['locator']>, text: string) {
  await target.dblclick({ modifiers: ['Alt'] })
  const input = overlay(page).getByRole('textbox', { name: 'Edit text' })
  await input.fill(text)
  await input.press('Enter')
  await expect(overlay(page).getByText(/^Saved to /)).toBeVisible()
}

test('a literal text edited in place shows without a reload', async ({ page, baseURL }) => {
  const signedOut = encodeURIComponent(JSON.stringify({ 'auth/get-session': 'empty' }))
  await page.context().addCookies([{ name: 'design-kit-stubs', value: signedOut, url: baseURL }])
  await restoring(['src/app/sign-in/page.tsx'], async () => {
    await page.goto('/sign-in')
    const heading = page.getByRole('heading', { name: 'Sign in' })
    await expect(heading).toBeVisible()
    await markLoaded(page)

    await editInPlace(page, heading, 'Sign in to App')

    await expect(page.getByRole('heading', { name: 'Sign in to App' })).toBeVisible()
    await notReloaded(page)
  })
})

test('text passed into a primitive is edited at its call site', async ({ page }) => {
  await restoring(['src/app/ui-gallery/gallery.tsx'], async () => {
    await page.goto('/ui-gallery')
    const billing = page.getByRole('paragraph').getByText('Billing', { exact: true })
    await expect(billing).toBeVisible()
    await markLoaded(page)

    await editInPlace(page, billing, 'Billing and plans')

    await expect(page.getByRole('paragraph').getByText('Billing and plans')).toBeVisible()
    await notReloaded(page)
    const gallery = await readFile(path.join(template, 'src/app/ui-gallery/gallery.tsx'), 'utf8')
    expect(gallery).toContain('<Text weight="medium">Billing and plans</Text>')
  })
})

test("a picked element's token, changed in the panel, shows without a reload", async ({ page }) => {
  await restoring(['src/styles/tokens.css'], async () => {
    await page.goto('/ui-gallery')
    const button = page.getByRole('button', { name: 'Create issue' }).first()
    await expect(button).toBeVisible()
    await markLoaded(page)
    const accentOf = (el: Element) => getComputedStyle(el).getPropertyValue('--color-accent').trim()
    const before = await button.evaluate(accentOf)

    await button.click({ modifiers: ['Alt'] })
    await overlay(page)
      .getByRole('button', { name: /^Design/ })
      .click()
    // The button's own CSS reads --color-accent, so it is among the picked element's tokens.
    const picked = overlay(page).getByRole('group', { name: 'Picked element' })
    const accent = picked.getByRole('textbox', { name: '--color-accent', exact: true })
    await accent.fill('#c81e1e')
    await accent.press('Enter')
    await expect(overlay(page).getByText('Saved --color-accent')).toBeVisible()

    await expect.poll(() => button.evaluate(accentOf)).not.toBe(before)
    expect(await button.evaluate(accentOf)).toBe('#c81e1e')
    await notReloaded(page)
  })
})
