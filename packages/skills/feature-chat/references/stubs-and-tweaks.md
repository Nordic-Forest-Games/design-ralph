# Stubs and tweaks

This is the contract between the feature chat and the design kit (`packages/design-kit`, imported as `@harness/design-kit`). If the kit and this file disagree, the kit is right and this file gets fixed.

Design mode is on when the app runs `pnpm dev` (`DESIGN_MODE=1 next dev`). A production build has no design-mode code: the overlay, the outlines and `data-src` disappear, stubs return `success`, and `useTweak` returns its default.

## Stubs

Write one stub function for each data need or action the backend doesn't have yet. Put it where the real function will live. A backend slice later replaces the body and deletes the JSON; the call sites never change. That makes the stub the contract the backend implements.

```ts
// src/app/invoices/[id]/data.ts: server code, where the real query will go
import 'server-only'
import { stub, stubAction } from '@harness/design-kit'
import type { InvoiceTotals } from './types'

/** STUB: Totals for one invoice. Real: sums invoice_line.amount for the invoice, in its currency, each line rounded to 2 decimals before summing. */
export async function getInvoiceTotals(invoiceId: string): Promise<InvoiceTotals> {
  return stub('003-invoice-line-totals/get-invoice-totals', { invoiceId })
}

/** STUB: Add a line. Real: inserts into invoice_line; refuses a negative amount with "Amount can't be negative". */
export async function addInvoiceLine(input: NewInvoiceLine): Promise<InvoiceLine> {
  return stubAction('003-invoice-line-totals/add-invoice-line', input)
}
```

- **The id is `<slug>/<name>`.** It reads `stubs/<slug>/<name>.json`.
- **Types are real and final.** They are what the backend must return. Put them in a `types.ts` the UI and the stub share.
- **The `STUB:` note says what the real thing must do.** `git grep -n "STUB:"` lists every stub, and `design.md` must match it.
- **Stubs are server code**, like the real data functions they stand in for. Client components reach them through server components or server actions.
- **Actions that return what they were given use `stubAction`.** It returns the `success` value with the call's input merged over it, so what the user typed shows up. Use plain `stub` when the result isn't the input's shape (a sign-in that returns a session). Nothing persists: a reload shows the JSON again.
- **An action's expected failure is its `error` state.** The server action that calls the stub catches the error and returns the message to the form, so forcing `error` in the overlay shows the inline message the user would see.
- **Wrap the UI a stub feeds in `<Stubbed by="<id>">`** (or `by={[id, id]}`). In design mode its children get a dashed outline, so the user sees what isn't real yet; elsewhere it renders nothing extra. The slice that replaces the stub removes the wrapper.

A stub's JSON holds one value per state:

```json
{
  "success": { "lines": [{ "label": "Design", "amount": 1200 }, { "label": "Build", "amount": 1100 }], "total": 2300 },
  "empty":   { "lines": [], "total": 0 },
  "partial": { "lines": [{ "label": "Design", "amount": 1200 }], "total": 1200, "pending": 1 },
  "error":   { "error": "Couldn't load the invoice. Reload the page to try again." }
}
```

`stub()` returns `success` unless the overlay forces another state. A state the file lacks falls back to `success`, and a state may be `null` (signed out, nothing found). `error` makes it throw an `Error` with that message. `loading` is a delay the kit adds in design mode (3 s, or `DESIGN_KIT_LOADING_MS`), then `success`, so the route's `loading.tsx` or Suspense fallback shows.

**Stub data is not test data.** It is whatever looks right in the preview, and it is deleted when its slice lands. Design tests bring their own data and never read `stubs/`.

## Tweaks

Tweaks are values the user changes live in the overlay panel, with no agent turn:

```tsx
'use client'
import { useTweak } from '@harness/design-kit'
import styles from './invoice-lines.module.css'

const layout = useTweak('003-invoice-line-totals.layout', { type: 'select', options: ['table', 'cards', 'summary-first'], default: 'table' })
const gap = useTweak('003-invoice-line-totals.row-gap', { type: 'slider', min: 0, max: 24, step: 2, default: 8 })
const showTax = useTweak('003-invoice-line-totals.show-tax', { type: 'toggle', default: true })
const tone = useTweak('003-invoice-line-totals.total-tone', { type: 'color', default: 'text' })

return (
  <ul className={styles.lines} style={{ '--row-gap': `${gap}px`, '--total-color': `var(--color-${tone})` } as React.CSSProperties}>
```

```css
.lines { gap: var(--row-gap); }
.total { color: var(--total-color); }
```

Pass a CSS value through a custom property on the element, so the rule stays in the CSS Module and the bake only has to write the value into it.

| Type | Spec |
| --- | --- |
| `slider` | `min`, `max`, `step`, `default` |
| `toggle` | `default` |
| `select` | `options`, `default`. Variants are a select whose options name the approaches |
| `color` | `default`, a theme colour token's name without `--color-` (`accent`, `text-muted`). The panel offers every `--color-*` token in `tokens.css` |
| `text` | `default` |

- **Keys look like `<slug>.<what>`.** The panel writes changed values to `tweaks.json` at the app root, which git ignores. Its route is `src/app/design-kit/tweaks/route.ts`, a 404 outside design mode.
- **`useTweak` is a client hook.** For variants inside a server component, wrap the switch in a small client component.
- **Expose at most two tweaks per box**, on the values the user is most likely to nudge: spacing, density, emphasis. Each tweak is more to build and more to read in the panel. Never ask the user for a value a tweak could set.
- **Don't feed panel values into the conversation.** The user moves them while you talk, and mixing them up with chat instructions is a known failure. Read `tweaks.json` only when you bake.

## Bake

Bake at the end of stage 1, so main never holds a tweak:

1. Replace each `useTweak(...)` in the feature with its value from `tweaks.json`, or its default if it isn't there. Write a value passed through a custom property into the CSS Module rule (`gap: 12px`, `color: var(--color-accent)`), and drop the custom property from `style`. Write any other value as a literal in the component.
2. For a `select`, keep the chosen option's branch, and delete the other branches and any components only they used.
3. Remove the feature's keys from `tweaks.json`. Delete the file if it is empty.
4. Check that `git grep -n "useTweak(" -- src` finds nothing outside the design kit.

## Pointing at an element

In design mode, every DOM element carries `data-src="file:line"`, with the path from the workspace root (`packages/ui/src/app/page.tsx:12`). Holding Alt outlines the element under the pointer, and Alt-click copies its `file:line`. Inside a framed preview, Alt-click also posts it to the parent window as a `design-kit:pick` message (Alt+Shift adds to the selection), which the harness chat shows as chips on the message. The message goes to the origin in the `DESIGN_KIT_PARENT_ORIGIN` environment variable, which the harness sets when it starts the preview's `next dev`, and to the page's own origin when it is unset; a value that isn't an http(s) origin is an error, and a pick never goes to every origin. When the user pastes or sends one, that is the element they mean: start from that line.

A sent pick also carries the element's visible text, in quotes. Search `src/` and `stubs/` for it to find where that copy is written: it is often in a stub file, not at the stamped line. A pick with an owner, as in `Picked: Badge (…/components/ui/badge.tsx:11) in QuestionCard (…/chat/question-card.tsx:120) "Recommended"`, is one use of a shared `components/ui` component. Change it at the owner's line, through that use's props, `className` or children. Change the shared component only when the user asks for every use to change, because an edit there changes all of them: a pick on one checkbox once got every checkbox in the app restyled.

## Edits the user makes without you

In design mode the user can change a text or a token straight from the overlay, with no model: Alt-double-click a text to edit it in place, or change a token's value in the panel's Tokens group. The kit writes the change into the source (literal JSX text, text passed into a component at its call site, a stub string that occurs once, or a `:root` declaration in `tokens.css`) and refuses anything else. So a file you read earlier may have changed under you: read it again before you edit it.
