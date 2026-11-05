import { expect, type Locator, type Page, test } from '@playwright/test'

// Runs against packages/ui in design mode: the `harness-ui` project in playwright.config.ts. The
// gallery's Sketch holds a primary Button; the Button section holds another, outside any Sketch.

type Rgb = [number, number, number]

/** A computed colour property as sRGB bytes, through a canvas, whatever space the CSS writes. */
function rgbOf(locator: Locator, property: string): Promise<Rgb> {
  return locator.evaluate((element, prop) => {
    const context = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D
    context.fillStyle = getComputedStyle(element).getPropertyValue(prop)
    context.fillRect(0, 0, 1, 1)
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data
    return [r, g, b] as Rgb
  }, property)
}

/** A token as sRGB bytes, resolved on a probe element at the page's root. */
async function tokenRgb(page: Page, token: string): Promise<Rgb> {
  await page.evaluate((name) => {
    const element = document.createElement('div')
    element.id = 'token-probe'
    element.style.backgroundColor = `var(${name})`
    document.body.append(element)
  }, token)
  const probe = page.locator('#token-probe')
  const rgb = await rgbOf(probe, 'background-color')
  await probe.evaluate((element) => element.remove())
  return rgb
}

const isGrey = ([r, g, b]: Rgb) => Math.max(r, g, b) - Math.min(r, g, b) <= 2

test('a Button inside a Sketch computes grey and flat; outside it, unchanged', async ({ page }) => {
  await page.goto('/ui-gallery')
  const sketch = page.locator('[data-fidelity="sketch"][data-box="gallery-filter"]')
  await expect(sketch.getByText('Sketch · gallery-filter')).toBeVisible()
  const inside = sketch.getByRole('button', { name: 'Apply' })
  const outside = page.getByRole('button', { name: 'Create issue', exact: true }).first()
  await expect(inside).toBeVisible()
  await expect(outside).toBeVisible()

  const accent = await tokenRgb(page, '--color-accent')
  expect(isGrey(accent), `--color-accent ${accent} is a colour`).toBe(false)

  const insideBackground = await rgbOf(inside, 'background-color')
  expect(isGrey(insideBackground), `inside ${insideBackground}`).toBe(true)
  expect(isGrey(await rgbOf(inside, 'color'))).toBe(true)
  const secondary = sketch.getByRole('button', { name: 'Clear' })
  expect(isGrey(await rgbOf(secondary, 'border-top-color'))).toBe(true)
  await expect(inside).toHaveCSS('border-top-left-radius', '2px')
  await expect(inside).toHaveCSS('box-shadow', 'none')

  expect(await rgbOf(outside, 'background-color')).toEqual(accent)
  await expect(outside).toHaveCSS('border-top-left-radius', '6px')
  await expect(outside).not.toHaveCSS('box-shadow', 'none')
})
