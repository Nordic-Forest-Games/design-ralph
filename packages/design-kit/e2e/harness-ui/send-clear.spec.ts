import { expect, test } from '@playwright/test'

// Runs against packages/ui in design mode: the `harness-ui` project in playwright.config.ts.

const ROUTE = '/p/harness/001-feature-chat-screen'

// The desktop size where the launcher covered Send (Exp 2, M3), and a phone.
for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`the overlay's launcher leaves the composer's Send clear at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.goto(ROUTE)
    await expect(
      page.locator('[data-design-kit]').getByRole('button', { name: /^Design/ })
    ).toBeVisible()
    const send = page
      .getByRole('form', { name: 'Send a message' })
      .getByRole('button', { name: 'Send', exact: true })
    await expect(send).toBeVisible()

    // What a click at the centre of Send lands on. The overlay's shadow host stands in for anything
    // inside it.
    const atCentre = await send.evaluate((button) => {
      const box = button.getBoundingClientRect()
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      return top && button.contains(top) ? 'Send' : (top?.outerHTML.slice(0, 120) ?? 'nothing')
    })
    expect(atCentre).toBe('Send')
  })
}
