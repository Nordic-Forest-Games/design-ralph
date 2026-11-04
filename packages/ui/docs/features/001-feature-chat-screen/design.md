# Feature chat screen
`001-feature-chat-screen` · start 1dd297b74267831f4000e98d9187bf5fad565395 · session 734477d4-7d9d-4ea0-b297-17be48b9e665 · 2026-11-04

As the developer, when I open a feature in one of my projects, I want a chat beside the live preview of my app, so that I design the feature on the real app and finish with its frontend on main and its backend slices queued.

## Screens and components
- `packages/ui/src/app/(app)/p/[project]/[feature]/`: the chat screen. Left pane with tabs Preview, Decisions, Tests, PRD (`pane/`); chat column with the transcript (`chat/`) and the composer (`composer/`); a Chat | App switch below 48rem (`screen-views.tsx`).
- `packages/ui/src/app/(app)/page.tsx`: `/` redirects to the latest active feature, or shows "No features yet".
- `packages/ui/src/app/(app)/not-found.tsx`: "No feature here".
- `packages/ui/src/app/(app)/layout.module.css`: the shell is fixed to the viewport height and `main` scrolls; error and loading pages centre themselves.
- `packages/ui/src/components/ui/`: new shared `Badge`, `Spinner`, `Skeleton`; icons exported from the index; `Textarea` typed as a textarea. Gallery sections for each.
- `packages/ui/src/lib/features/`: types, stubbed data functions and actions, `limits.ts`, `access.ts`.
- `packages/design-kit/src/pick.ts`, `overlay.tsx`, `server.tsx`: Alt-click in a framed preview posts the pick to the parent at `DESIGN_KIT_PARENT_ORIGIN`.
- `packages/skills/prd-to-slices/scripts/create-slices.py`: reads a feature inside a package and writes repo-relative paths.

## Records
Decisions: decisions.md (D1–D115). Stubs: 13, in prd.md's stub table. Design tests: tests.md (T1–T2). Slices: #1–#10.
