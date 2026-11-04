@AGENTS.md

# Harness UI

The harness web app: projects, the feature chat with its preview, the status view, the inbox. It was made from `templates/next-mysql` and is built the way every app is: a feature chat designs it on the real app with stub data and lands it on main, then a Ralph loop builds the backend behind the stubs, one slice at a time. Changes here don't flow back to the template; copy a fix that belongs in every app across by hand.

<commands>

| Command | Does |
| --- | --- |
| `pnpm dev` | The design-mode preview at `http://localhost:$((3000 + RALPH_LOOP_ID))`: overlay, stub outlines, `data-src` stamps |
| `pnpm gate` | Lint (Biome + the raw-colour check), typecheck, unit tests, design tests. It must pass before anything lands on main |
| `pnpm test:design --grep @<slug>-T1` | One design test, in real mode |

Every port is a base plus `RALPH_LOOP_ID`, so sibling clones on one host never collide.

</commands>

<layout>

| Path | Holds |
| --- | --- |
| `src/app/(app)/` | Routes that need a session; its layout redirects to `/sign-in` without one |
| `src/components/ui/` | The shared components, on Base UI. Use them for anything interactive |
| `src/styles/tokens.css` | Every colour, size, shadow and duration. The only file with raw values |
| `src/lib/<area>/` | Server data functions and actions. A stub sits where its real function will go |
| `stubs/<slug>/` | Stub JSON, deleted when the slice that replaces the stub lands |
| `docs/features/<slug>/` | A feature's decisions, design tests (`tests.md`) and PRD |
| `tests/design/` | Playwright design tests: read its `README.md` before writing one |

</layout>

<rules>

- **Design kit: `@harness/design-kit`.** How stubs, tweaks and `data-src` work is in the feature-chat skill's `references/stubs-and-tweaks.md`.
- **Database access only from server code.** Data functions start with `import 'server-only'`, so a client import fails the build instead of shipping queries to the browser.
- **Authorize on the server, in the data function or action.** Hiding a button is not authorization: a server action can be called directly.
- **Style with a CSS Module next to the component, using tokens only.** `pnpm lint` fails on a raw colour; spacing and type drift aren't caught, so match the neighbouring code.

</rules>
