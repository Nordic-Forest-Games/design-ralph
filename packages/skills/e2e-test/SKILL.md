---
name: e2e-test
description: Verify UI behavior in the real app with existing Playwright tests and browser evidence. Use for a Ralph slice with UI criteria, to run an owned design test, or to inspect a render during development. Do NOT invent or rewrite confirmed design specs or frozen design tests; their RED writer is a separate role.
---

# E2E verification

Keep INVICTUS's evidence loop: observe, act, assert, report. There is no carried-over reader login, route map, Supabase seed or screenshot gate.

## Setup

1. Read the brief's URL, test paths and acceptance criteria. Read the app's package.json, Playwright config and CLAUDE.md for start, seed and test commands. A preview uses `http://localhost:$((3000 + RALPH_LOOP_ID))`; :3000 may be another clone.
2. Arrange the concrete data from `docs/features/<slug>/tests.md` through the UI or the app's test seed step. Never read stub JSON to get an expected value. Seed only the local test database.
3. Run the named executable tests in real mode. UI inspection is additional evidence, not a substitute for their passing exit code.

## Browser evidence

If Playwright MCP is configured, use `browser_navigate`, `browser_snapshot`, `browser_click`, `browser_fill_form` and `browser_evaluate`. Take a fresh snapshot before using element refs. Prefer assertions on accessible roles, visible labels, values and order. Save optional screenshots under `.playwright-mcp/`, read them before describing them, and keep them for critique only.

If MCP is unavailable, use the project's Playwright CLI tests. Missing browser tooling or a failed navigation is a failure to verify: report it rather than describing a render you did not see. One browser worker runs at a time.

## Report

For each criterion: PASS or FAIL, the exact command or observed DOM evidence, and any console errors. Include screenshot paths only if captured and inspected. Edit no application code, test spec or frozen test to get a pass.
