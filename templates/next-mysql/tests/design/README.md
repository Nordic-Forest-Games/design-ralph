# Design tests

Each design test is written in English in `docs/features/<slug>/tests.md` by the feature chat, as Arrange, Act and Assert. In the Ralph loop, a RED agent turns each one into a Playwright test here and commits it failing. A different agent then makes it pass without touching it. The gate checks the file's hash against the RED commit, so a test that changes after that fails the gate.

## One file per test

`tests/design/<slug>/T<n>-<kebab-title>.spec.ts`, holding exactly one test:

```ts
import { expect, test } from '@playwright/test'

test('T1 Lines add up into the total', {
  tag: ['@design', '@invoice-totals', '@invoice-totals-T1'],
}, async ({ page }) => {
  // Arrange: through the UI or the app's test seed step. Never from stubs/.
  // Act: the route and the actions in tests.md, in order.
  // Assert: each element by its visible label, with the exact value from tests.md.
  await expect(page.getByText('Total')).toBeVisible()
})
```

- **The tags are how the gate selects tests.** It runs the tests of done slices plus the current slice's: `pnpm test:design --grep "@invoice-totals-T1|@invoice-totals-T2"`.
- **Find elements the way the user does**: `getByRole` and `getByLabel` with the visible names in `tests.md`. Selectors on classes or `data-src` break when the UI is restyled, which isn't what the test is about.
- **Take values from `tests.md`, never from `stubs/`.** Stub JSON is deleted when its slice lands, and the test has to keep passing.
- **The tests run in real mode** (`DESIGN_MODE=0`): no overlay and no forced stub states.
