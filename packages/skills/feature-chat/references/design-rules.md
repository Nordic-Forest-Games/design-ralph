# Design rules

These rules hold for every screen a feature chat builds. Read them once before building, and apply them without bringing them up with the user.

## Whose call it is

- **The user's words come first, then the existing system, then your taste.** The system fills gaps; your taste never overrides it. When two of them conflict, say so instead of picking one quietly.
- **The user decided the structure in the wireframe; you fill one box.** Where a box sits, how big it is and what it holds are theirs. How the items inside it look and are spaced is craft: decide it, and report the call. An element, route, dependency or piece of copy the brief doesn't name is direction, and so is a change to a shared component or a theme token: report it as a question. An addition nobody asked for is a decision taken from the user.

## Build from the real thing

- Use the feature's real content throughout: real names, numbers in realistic ranges, and the copy the user agreed. Placeholder text hides the layout problems that real values cause, such as long names, large numbers and empty fields.
- Lay a box out with the layout primitives in `src/components/ui/`: `Stack`, `Row`, `Grid`, `Card`, `Text`, `Heading` and `Placeholder`. Their props are token steps (`gap={3}` is `--space-3`), so spacing and type stay on the scale, and you skip the layout CSS that is most of a new box's typing. Write a CSS Module only for what they can't express.
- Put that CSS Module next to the component, and use only the tokens in `src/styles/tokens.css`: no colour, size or shadow that isn't a token. Match spacing to the neighbouring code. The lint fails on a raw colour, but drift in spacing and type is the kind nothing else catches.
- Build interactive parts from `src/components/ui/` (menu, combobox, select, dialog, popover, tooltip, toast, tabs). They carry the keyboard and screen-reader behavior, which a hand-rolled copy gets subtly wrong. A missing primitive is direction: report it as a question. Once it's agreed, it goes in `src/components/ui/`, built on Base UI (`@base-ui/react`).
- Never re-implement a shared component, because a local copy drifts without anyone noticing. Extract a component into the shared library when it is used a second time, not before.
- Visual structure is information. Number things 01/02/03 only if they really are a sequence.

## Variants

Build a variant only when the brief asks for one, as one `select` tweak. Variants of structure belong in the wireframe, where they are a few boxes. When you build one, it must differ in approach (what comes first, density), not in padding. Showing one design first fixes everyone on it, and generated designs make that measurably worse (CHI 2024, arXiv:2403.11164).

## States and copy

These belong to the states pass (1c). Before it, build the success state at desktop width: the user reviews states and mobile in their own pass, and building them earlier is work on boxes that may still change.

- Design all five states: empty, loading, error, partial, success. Generated UI almost always shows only success. Every stub can be switched into each state from the overlay.
- No dead ends. An error says what went wrong and what to do next, without apologising. An empty screen invites the action that fills it.
- A control says exactly what happens: the button that says "Publish" leads to a toast that says "Published".

## The floor

Hold these quietly:
- responsive down to mobile width, in the states pass
- a visible `:focus-visible` ring
- `prefers-reduced-motion` respected
- status never shown by colour alone: add a label, icon or shape too
- `font-variant-numeric: tabular-nums` on columns of figures
- `min-width: 0` plus `text-overflow: ellipsis` or `line-clamp` wherever a value can be long
- never `transition: all`

## Generic-UI tells

If your output shows one of these, you built from a generic default instead of from this app. Revise that part:
- emoji as section markers
- everything centred
- the same large-radius card on every surface
- an accent bar down the side of a card
- gradient blobs and decorative shapes
- cream with terracotta, or near-black with one acid accent
- the generic SaaS card grid
- ALL-CAPS eyebrows above headings, "A · B · C" taglines, trailing "→"

Spend boldness in one place, and cut decoration that doesn't serve the feature.

Sources: Anthropic's `frontend-design` skill (Sep 2026), and RealEstate AI's `ralph-design` skill with its `quality-floor.md`.
