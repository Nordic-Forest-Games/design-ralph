# Stubs and tweaks

This is the contract between the feature chat and the design kit (`packages/design-kit`). The project's CLAUDE.md names the import path. If the kit and this file disagree, the kit is right and this file gets fixed.

## Stubs

Write one stub function for each data need or action the backend doesn't have yet. Put it where the real function will live. A backend slice later replaces the body and deletes the JSON; the call sites never change. That makes the stub the contract the backend implements.

```ts
// src/app/invoices/[id]/data.ts: server code, where the real query will go
import 'server-only'
import { stub } from '<design kit>'
import type { InvoiceTotals } from './types'

/** STUB: Totals for one invoice. Real: sums invoice_line.amount for the invoice, in its currency, each line rounded to 2 decimals before summing. */
export async function getInvoiceTotals(invoiceId: string): Promise<InvoiceTotals> {
  return stub('invoice-totals/get-invoice-totals', { invoiceId })
}

/** STUB: Add a line. Real: inserts into invoice_line; refuses a negative amount with "Amount can't be negative". */
export async function addInvoiceLine(input: NewInvoiceLine): Promise<InvoiceLine> {
  return stub('invoice-totals/add-invoice-line', input)
}
```

- **The id is `<slug>/<name>`.** It reads `stubs/<slug>/<name>.json`.
- **Types are real and final.** They are what the backend must return. Put them in a `types.ts` the UI and the stub share.
- **The `STUB:` note says what the real thing must do.** `git grep -n "STUB:"` lists every stub, and `design.md` must match it.
- **Stubs are server code**, like the real data functions they stand in for. Client components reach them through server components or server actions.
- **Actions echo their input.** An action's stub returns its `success` value with the call's input merged over it, so what the user typed shows up. Nothing persists: a reload shows the JSON again.

A stub's JSON holds one value per state:

```json
{
  "success": { "lines": [{ "label": "Design", "amount": 1200 }, { "label": "Build", "amount": 1100 }], "total": 2300 },
  "empty":   { "lines": [], "total": 0 },
  "partial": { "lines": [{ "label": "Design", "amount": 1200 }], "total": 1200, "pending": 1 },
  "error":   { "error": "Couldn't load the invoice. Reload the page to try again." }
}
```

`stub()` returns `success` unless the overlay forces another state. `error` makes it throw an `Error` with that message. `loading` is a delay the kit adds in design mode.

**Stub data is not test data.** It is whatever looks right in the preview, and it is deleted when its slice lands. Design tests bring their own data and never read `stubs/`.

## Tweaks

Tweaks are values the user changes live in the overlay panel, with no agent turn:

```tsx
'use client'
import { useTweak } from '<design kit>'

const layout = useTweak('invoice-totals.layout', { type: 'select', options: ['table', 'cards', 'summary-first'], default: 'table' })
const gap = useTweak('invoice-totals.row-gap', { type: 'slider', min: 0, max: 24, step: 2, default: 8 })
const showTax = useTweak('invoice-totals.show-tax', { type: 'toggle', default: true })
```

| Type | Spec |
| --- | --- |
| `slider` | `min`, `max`, `step`, `default` |
| `toggle` | `default` |
| `select` | `options`, `default`. Variants are a select whose options name the approaches |
| `color` | `default`, a theme token name. Options are the theme's tokens only |
| `text` | `default` |

- **Keys look like `<slug>.<what>`.** The panel writes changed values to `tweaks.json` at the app root.
- **`useTweak` is a client hook.** For variants inside a server component, wrap the switch in a small client component.
- **Expose 2–5 tweaks on each new component**, on the values the user is most likely to nudge: spacing, density, emphasis, and which variant. Never ask the user for a value a tweak could set.
- **Don't feed panel values into the conversation.** The user moves them while you talk, and mixing them up with chat instructions is a known failure. Read `tweaks.json` only when you bake.

## Bake

Bake at the end of stage 1, so main never holds a tweak:

1. Replace each `useTweak(...)` in the feature with its value from `tweaks.json`, or its default if it isn't there. Write it as a literal or a Tailwind class.
2. For a `select`, keep the chosen option's branch, and delete the other branches and any components only they used.
3. Remove the feature's keys from `tweaks.json`. Delete the file if it is empty.
4. Check that `git grep -n "useTweak(" -- src` finds nothing outside the design kit.

## Pointing at an element

In design mode, every element carries `data-src="file:line"`, and alt-click copies it. When the user pastes one, that is the element they mean: start from that line.
