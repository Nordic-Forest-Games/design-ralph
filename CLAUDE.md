Be concise. Never offer information not asked for. Only answer explicitly what is asked.

# DesignRalph

The framework repo for the harness: a Docker service that takes a new Next.js + MySQL app from design to deploy, with a feature chat for the frontend and a Ralph loop for the backend. The plan is `AI-Info/implementation-plans/harness-build-plan.md`, and the target it must reach is `AI-Info/founder-vision.md`.

<layout>

| Path | Holds |
| --- | --- |
| `packages/ui` | The harness web app, made from the template. Its own `CLAUDE.md` covers working in it |
| `packages/design-kit` | `@harness/design-kit`: design mode, stubs, tweaks, `data-src` stamping, the overlay |
| `packages/skills` | Skills and subagents (feature-chat, grill-me, prd-to-slices, frontend-builder), linked into `.claude/` |
| `templates/next-mysql` | The app template every new app starts from |
| `bootstrap/` | The Ralph loop ported from INVICTUS, used until Phase 3. Its `README.md` covers running it |
| `reference-projects/` | Read-only clones of INVICTUS, RealEstate AI and Klara. Name the project and ask before borrowing from one |

</layout>

<commands>

| Command | Does |
| --- | --- |
| `pnpm install` | Run it from the repo root only. Run inside a package, pnpm picks another store and fails |
| `pnpm gate` | Lint, typecheck, unit tests and design tests. CI also runs `pnpm test:e2e`, the design kit's browser checks (about 40 s), which you can run yourself after changing the kit |
| `pnpm --filter @harness/ui dev` | The harness UI in design mode at `http://localhost:$((3000 + RALPH_LOOP_ID))`: the preview for feature chats on the harness itself |
| `PORT=3100 pnpm --filter next-mysql-template dev` | The template, on a port clear of the UI's |

</commands>

<rules>

- **The stack is settled in the plan's _Decisions already made_.** Plain CSS Modules on tokens, Base UI for interactive parts, Biome, Vitest, Playwright. A dependency is worth adding only for behavior agents would get subtly wrong, not to save typing.
- **Next.js is 16.4, newer than your training data.** Each app's `AGENTS.md` (written by `next dev`) points to the bundled docs in `node_modules/next/dist/docs/`; read the relevant one before using a Next API you're unsure of.
- **Commits are conventional** (`feat(design-kit): …`), on main.

</rules>
