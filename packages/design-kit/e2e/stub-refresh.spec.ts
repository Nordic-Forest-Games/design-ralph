import { readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { STUB_EVENTS_ROUTE } from '../src/stub-states'

// Runs against templates/next-mysql in design mode, editing its session stub on disk.

const sessionStub = path.resolve(
  import.meta.dirname,
  '../../../templates/next-mysql/stubs/auth/get-session.json'
)

/** Replaces the file in one step, so a page rendering in another test never reads half of it. */
async function writeAtomically(file: string, text: string) {
  await writeFile(`${file}.tmp`, text)
  await rename(`${file}.tmp`, file)
}

test('a stub file edit shows on the page without a reload', async ({ page }) => {
  const original = await readFile(sessionStub, 'utf8')
  try {
    const listening = page.waitForResponse((response) => response.url().endsWith(STUB_EVENTS_ROUTE))
    await page.goto('/')
    await listening
    await expect(page.getByRole('button', { name: 'Maja Lindqvist' })).toBeVisible()
    await page.evaluate(() => Object.assign(window, { notReloaded: true }))

    await writeAtomically(sessionStub, original.replaceAll('Maja Lindqvist', 'Maja Edited'))

    await expect(page.getByRole('button', { name: 'Maja Edited' })).toBeVisible()
    expect(await page.evaluate(() => 'notReloaded' in window)).toBe(true)
  } finally {
    await writeAtomically(sessionStub, original)
  }
})
