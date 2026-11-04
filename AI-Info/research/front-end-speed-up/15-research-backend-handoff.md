# Frontend-to-backend handoff: keeping the backend correct after a fast UI-first phase

Research notes, 2026-11-04. Builds on `AI-Info/research/front-end-speed-up/` (00, 04, 09), which it verifies and extends. Repo facts are cited by file path; web facts by URL. Nothing in the repo was changed.

## 1. How builders that go beyond the frontend keep the backend correct, and what contract they use

### Takeaway
No hosted builder (Lovable, v0, bolt, Chef) uses an explicit UI↔backend contract or acceptance tests written with the user. They lean on a platform backend (Supabase or Convex), types, and a scan or self-test at the end. The spec-driven tools (Spec Kit, Kiro, BMAD, Tessl, Factory) use written specs and plans as the contract. Only Spec Kit requires the user to approve the tests before implementation, which is DesignRalph's R11.

### Cited Findings
**Lovable (Lovable Cloud / Supabase)**
- Lovable Cloud bundles a database, storage, auth, realtime and functions. Lovable writes and deploys the edge functions as part of building the feature you describe; you don't write them by hand — [Lovable docs: Cloud](https://docs.lovable.dev/integrations/cloud), [Edge functions](https://docs.lovable.dev/features/edge-functions)
- Opening the publish dialog runs a **Quick scan**: database access rules (tables without RLS, rules that let everyone through, leaked-password protection off), an npm dependency audit, and an MCP-server exposure check. A **Deep scan** runs on demand and reviews access control, unauthenticated endpoints, injection, leaked secrets, payments, auth and exposed data. Admins can turn on "Block publishing with critical issues". Auto-fix covers Quick-scan database and dependency findings only. The docs say the tools "cannot guarantee complete security" — [Lovable docs: Security](https://docs.lovable.dev/features/security)
- A trade-news summary says the Quick scan takes 10–15 s and the deep scan 2–4 min, and that Lovable integrated Supabase's Security Advisor. The official security page doesn't mention the Security Advisor, so that claim is unverified — [createwith.com](https://www.createwith.com/tool/lovable/updates/lovable-launches-automatic-security-scanning-before-every-publish); [Lovable docs: Security](https://docs.lovable.dev/features/security)
- Third-party, unverified: Lovable's checker tests whether RLS exists, not whether the policies are correct; one author audited 62 Lovable apps in 2026 and found 63% with critical or high findings — [Medium, jacobp96](https://medium.com/@jacobp96/i-scanned-over-50-lovable-apps-for-security-vulnerabilities-d05b2ad94006). A community scanner cites CVE-2025-48757 (CVSS 9.3, insufficient Supabase RLS in Lovable apps; 170 of 1,645 projects vulnerable) — [vibeward README](https://github.com/JSiapoDEV/vibeward) (secondary source, CVE not checked at NVD)
- I found no Lovable feature that generates or runs backend tests. Testing edge functions goes through outside tools such as Postman or Braintrust — [rapidevelopers (Postman)](https://rapidevelopers.com/lovable-integration/postman), [Braintrust cookbook](https://braintrust.dev/docs/cookbook/recipes/Lovable)

**Convex Chef (typed backend as guardrail)**
- Chef's README: "The 'magic' in Chef is just the fact that it's using Convex's APIs, which are an ideal fit for codegen." `chef-agent/` runs the agent loop; `test-kitchen/` is a test harness for that loop. The README says nothing explicit about types or a typecheck/deploy loop — [get-convex/chef](https://github.com/get-convex/chef)
- A Convex staff Discord post says Chef's Auto mode covers the cost of fixing TypeScript errors, so type-related retries aren't charged (secondary) — [Convex Discord](https://discord-questions.convex.dev/m/1360364645713448960)
- Convex's Series B pitch is that a backend for agent-written apps should refuse malformed writes rather than accept them (trade press; Convex's own figures) — [AI Weekly](https://aiweekly.co/alerts/convex-lands-57m-series-b-to-harden-backends-for-ai-agents)
- General argument, not Convex-specific: type errors are the strongest signal a backend gives an agent, because they come at compile time, point at a line, and state what was expected — [Encore blog](https://encore.dev/blog/type-errors-agents)

**Replit Agent 3 (self-testing in a browser)**
- Agent 3 launched Sep 10, 2025 — [TestingCatalog](https://testingcatalog.com/icymi-replit-launches-agent-3-for-autonomous-workflows-and-testing)
- Replit's post (dated 12/15/25) targets "Potemkin interfaces": features that "may appear to work on first inspection" while event handlers are missing, **data is mocked** or links lead nowhere. Agent 3 runs Playwright as JavaScript in a REPL sandbox, with variables and browser sessions that persist between executions. It sees a stripped DOM (ARIA labels, test attributes), read-only DB queries and fresh client and server logs. Testing runs as a subagent that returns a summary. Median cost $0.20 per session; productive solo work grew "from 20 minutes to over 200 minutes" — [Replit frontier blog](https://frontier.replit.com/automated-self-testing/)
- Agent 3 doesn't test after every message; it decides when testing is worth it, and testing adds to usage cost — [Replit docs: App Testing](https://docs.replit.com/references/agent/app-testing)

**v0 + Vercel**
- v0 defaults to Next.js and uses server actions and API routes to colocate frontend and backend. Marketplace databases are Supabase, Neon, Upstash and Blob; adding one provisions an account and env vars, and v0 can generate and run SQL to create, change and drop tables — [v0 docs: databases (mirror)](https://237.v0.build/docs/databases), [full-stack apps](https://237.v0.build/docs/full-stack-apps)
- AWS databases (Aurora PostgreSQL, DynamoDB, Aurora DSQL) can be provisioned from v0 (May 2026) — [AWS Database Blog](https://aws.amazon.com/blogs/database/ai-native-full-stack-web-apps-with-vercel-and-aws-databases/)
- Third-party, low-quality source: v0 writes raw SQL without migrations and breaks when a database is added mid-session — [vantaige.io](https://vantaige.io/ai-tool/v0-vercel)

**Kiro (spec-driven)**
- Each spec has `requirements.md` (or `bugfix.md`), `design.md` (architecture, sequence diagrams, implementation notes) and `tasks.md`. Variants are Requirements-First and Design-First; Quick Spec writes all three "without approval gates". Running all tasks builds a dependency graph: "Waves execute sequentially; tasks within a wave execute concurrently." "Correctness (property-based testing)" is IDE-only. The page doesn't mention a frontend/backend contract — [Kiro docs: Specs](https://kiro.dev/docs/specs/)
- Requirements use EARS ("WHEN … THE SYSTEM SHALL …"), per third-party guides; the official specs page doesn't mention EARS (conflict) — [Verdent guide](https://www.verdent.ai/guides/agents/kiro-spec-driven-development); [Kiro docs](https://kiro.dev/docs/specs/)
- File-save hooks live in `.kiro/hooks/*.json`; "Run tests for changed files" is a listed use case — [Kiro docs: hook types](https://kiro.dev/docs/hooks/types)

**GitHub Spec Kit**
- Spec Kit is at 1.0 (an Oct 16, 2026 episode discusses 1.0), about 147k stars. Commands are now hyphenated (`/speckit-specify`, `-plan`, `-tasks`, `-implement`, and a new `/speckit-converge`) — [github/spec-kit](https://github.com/github/spec-kit)
- `spec-driven.md`: Article III, "NON-NEGOTIABLE": no implementation code before the tests are written, **the user validates and approves them**, and they are confirmed to fail. Article IX: "Contract tests mandatory before implementation." The plan creates `contracts/` with API specifications first; tests are created "in order: contract → integration → e2e → unit". Ambiguities are marked "[NEEDS CLARIFICATION: specific question]", and a checklist item requires that none remain — [spec-driven.md](https://github.com/github/spec-kit/blob/main/spec-driven.md)

**BMAD, Tessl, Factory (mostly third-party sources)**
- BMAD: the story file is the full handoff package between agents, with a fresh chat per step (create story, then dev story); in v6 the Dev agent does the quality validation that was QA's in v4; an optional Test Architect writes a gate file with PASS/CONCERNS/FAIL/WAIVED (v4/v5-era docs) — [Augment guide](https://www.augmentcode.com/guides/bmad-method-ai-development), [BMAD agents (Mintlify)](https://www.mintlify.com/bmad-code-org/BMAD-METHOD/concepts/agents)
- Tessl: capture intent as specs, generate tests from them, build against that contract. The Framework was still closed beta in mid-2026; spec-as-source is unproven — [Tessl launch post](https://tessl.io/blog/tessl-launches-spec-driven-framework-and-registry), [codemyspec review](https://codemyspec.com/blog/tessl-review)
- Factory Droids' Spec Mode produces acceptance criteria, implementation steps, file changes and a test strategy as Markdown before any code — [sidbharath guide](https://sidbharath.com/blog/factory-ai-guide/), [rywalker research](https://rywalker.com/research/factory-ai)

### Inferences
- The hosted builders check correctness after the fact: Lovable with a scan at publish, Replit with a self-test, Chef with typecheck retries. None has a spec the user wrote that the backend must pass. DesignRalph's frozen design tests are stricter than all of them.
- Replit's "Potemkin interface" is exactly what a stub is. The UI looks done on mocked data. Replit's answer is for the agent to test its own work. DesignRalph's answer is user-confirmed design tests with their own data plus deletion of owned stubs (`bootstrap/design-tests.py`), which R11 needs and Replit lacks.
- Lovable's quick scan is cheap back-pressure DesignRalph lacks: a dependency audit and an access-rule check before landing. With MySQL there is no RLS. The analogue is a check that every server data function starts with its access call (`requireSession()` in `packages/ui/src/lib/features/feature.ts`).
- Spec Kit's Article III is the closest precedent for R11. Its `[NEEDS CLARIFICATION]` gate matches proposal 09's "no slice labelled ready while a decision it cites is open".

### Gaps
- bolt + Supabase, Amp and Devin: I found no primary source on how they keep the backend correct or what contract they use. Not covered.
- Convex: no primary Convex post found that states "types as guardrails" for Chef; only the README line and secondary sources.
- Lovable's backend-correctness story beyond security scanning (for example, any test generation) was not found. That may mean there is none.

## 2. Ralph loop state of the art (2025–2026), compared with `bootstrap/`

### Takeaway
Canonical Ralph is a fresh-context bash loop: one item per iteration, specs and a plan on disk, tests and types as back-pressure. In it the agent writes, and may delete, its own tests. The bootstrap loop matches every core tenet and goes beyond them on test integrity, claims and parallel landing. Its gaps are back-pressure breadth (security, dependencies, contract shape) and a self-updating ops file.

### Cited Findings
**Huntley (originator)**
- "Ralph Wiggum as a 'software engineer'" (Jul 14, 2025): `while :; do cat PROMPT.md | claude-code ; done`. Specs, one per file, come from a long conversation first. `@fix_plan.md` is followed ("choose the most important thing"), often deleted and regenerated. `AGENT.md` "is the heart of the loop": how to build and run, updated by Ralph with learnings. "Only one thing" per loop. Back-pressure: run the tests for the unit changed, type checkers, compilation; "Anything can be wired in as back pressure", including security scanners. Many subagents for search and writing, only one for build and test. "DO NOT IMPLEMENT PLACEHOLDER OR SIMPLE IMPLEMENTATIONS." **Ralph writes its own tests** and documents why each exists, so a later loop can decide to "delete, modify or resolve" a failing test. Nothing on frozen tests — [ghuntley.com/ralph](https://ghuntley.com/ralph/)
- "everything is a ralph loop" (Jan 17, 2026): Ralph is an orchestrator pattern, "a single process that performs one task per loop"; "It's important to _watch the loop_"; "When you see a failure domain – put on your engineering hat and resolve the problem so it never happens again." It links a next post, "don't waste your back pressure", which I didn't read — [ghuntley.com/loop](https://ghuntley.com/loop/)

**Anthropic's plugin**
- `ralph-wiggum` now lives as `ralph-loop` in `anthropics/claude-plugins-official`; the old `plugins/ralph-wiggum` path in `anthropics/claude-code` returns 404 — [claude-plugins-official/ralph-loop](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/ralph-loop), [claude-code/plugins](https://github.com/anthropics/claude-code/tree/main/plugins)
- `/ralph-loop "<prompt>" --max-iterations <n> --completion-promise "<text>"`. A **Stop hook** blocks exit and "feeds the SAME prompt back"; "The loop happens **inside your current session**". The promise is exact string matching, so there can't be separate SUCCESS and BLOCKED endings; "Always rely on `--max-iterations` as your primary safety mechanism" — [ralph-loop README](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/ralph-loop)
- Practitioner critique (secondary): the plugin isn't a proper Ralph loop, because a proper one is orchestrated from outside and can kill and restart the agent; in-session plugins accumulate context — [aminroosta](https://aminroosta.github.io/tools/llm/2026/01/26/the-ralph-loop.html), [t3dotgg summary](https://rosetta.to/u/t3dotgg/we-need-to-talk-about-ralph)

**Loop runners and playbooks**
- ralph-orchestrator's six tenets: Fresh Context Is Reliability; Backpressure Over Prescription ("create gates that reject bad work"); The Plan Is Disposable; Disk Is State, Git Is Memory; Steer With Signals ("add a test, lint rule, or guardrail"); Let Ralph Ralph ("Sit _on_ the loop, not _in_ it"). Keeps the agent in a "smart zone" of 40–60% of tokens; `.ralph/agent/memories.md` and `tasks.jsonl` — [tenets](https://mikeyobrien.github.io/ralph-orchestrator/concepts/tenets)
- "Hats" pass typed events; the code-assist preset is planner → builder → critic → finalizer, and the critic can reject. The loop exits on `LOOP_COMPLETE` or the iteration cap. Created Sep 2025, 3,000+ stars (directory listing, secondary) — [concepts](https://mikeyobrien.github.io/ralph-orchestrator/concepts), [EveryDev](https://www.everydev.ai/tools/ralph-orchestrator)
- The Ralph Playbook (Clayton Farr, Dec 2025) has three phases: JTBD requirements → `specs/`; a PLANNING loop (gap analysis of specs against code into `IMPLEMENTATION_PLAN.md`, no code); a BUILDING loop (one task, validate, update the plan, commit). `AGENTS.md` is kept to about 60 lines with no status. 250–500 read subagents but "only 1 subagent for build/tests". "Acceptance-Driven Backpressure" (tests derived from acceptance criteria during planning) is an enhancement whose value the author is "still determining". "don't assume not implemented" is "the Achilles' heel" — [Ralph Playbook](https://claytonfarr.github.io/ralph-playbook)

**This repo's loop** (from `bootstrap/README.md`, `bootstrap/PROMPT.md`, `packages/skills/ralph-tdd/SKILL.md`)
- Fresh engine session per iteration; one claimed issue per clone (GitHub labels); a resumable `bootstrap/.plan.md` plus local `#ISSUE` commits; a soft deadline with a seam kill and a 2× SIGKILL backstop.
- Separate done and blocked scripts, not a completion string. Done means a clean tree, rebase, gate on the exact tree, push to main, close. Blocked parks commits on `ralph/blocked-N-sha` and posts the question.
- Independent RED and GREEN writers; one `ralph-design-test-writer` per owned spec; the RED commit is frozen by hash (`design-tests.py freeze`); the gate refuses unfrozen owned tests, unowned test additions and leftover owned stub JSON.
- Planning checks with an Explore subagent whether criteria are already met on main; only one e2e browser worker at a time; lessons go to `ralph-loop-log.sh note`, then to `/ralph-loop-retro`.

### Inferences
**Where bootstrap matches or beats the state of the art**
- Fresh context, one item per loop, disk and git as memory, a single build/test worker, "don't assume not implemented" (the Explore check): all match Huntley and the Playbook.
- Ending through scripts beats the plugin's string promise, which can't tell done from blocked. Fresh sessions beat its in-session loop, which accumulates context.
- Frozen, user-confirmed design tests are **stricter than canonical Ralph**, where the agent writes and may delete tests. Spec Kit Article III is the only published method found that also requires the user to approve the tests.
- Parallel clones landing on main with claims, conflict handling and a gate go beyond Huntley's single-process Ralph. Kiro's dependency waves are the nearest analogue.

**Gaps, each with a cost**
1. **Narrow back-pressure (S).** The gate runs lint, typecheck, unit and design tests. Huntley and Lovable add security and dependency checks. Add `pnpm audit --audit-level=critical` and a Biome or grep rule that every `server-only` data function calls its access check first.
2. **Stub JSON isn't checked against the types (S).** `stub()` returns `structuredClone(value) as T` with no validation (`packages/design-kit/src/stub.ts`). A fixture can drift from `types.ts`, so the UI is built on a shape the backend's type doesn't promise. Typecheck each JSON state against its declared return type in the gate.
3. **No self-updating operational file (S).** Huntley's `AGENT.md`, the Playbook's `AGENTS.md` and the orchestrator's `memories.md` let the loop write learnings that the next iteration reads. Bootstrap routes lessons through the retro to a human. That is safer (Steer With Signals) but slower. Option: an append-only `bootstrap/LESSONS.md` read by PROMPT.md and pruned at each retro.
4. **No critic step for the GREEN diff (S/M).** The orchestrator's critic hat and the Playbook's LLM-as-judge are optional. ralph-tdd's orchestrator already reviews the diff between writes, so this is a small gap.
5. **No planning loop over the whole feature (fine at INVICTUS weight).** The Playbook's PLANNING mode is replaced by `prd-to-slices`. Keep it that way, but run proposal 09's background PRD agent as a one-pass gap analysis of stubs against existing code.

### Gaps
- Huntley's "don't waste your back pressure" post was not read; its content is unknown here.
- No published data compares failure rates of in-session (plugin) and fresh-session loops; the critique is qualitative.
- Found no published example of another Ralph setup that freezes tests by hash.

## 3. Contract-first patterns for finishing the frontend on fake data, and the minimum spec the UI phase must lock

### Takeaway
None of the 5 backend answers that reached back into 001's frontend was a shape mismatch, so a stronger type system (zod, tRPC, OpenAPI) would not have prevented any of them. They were states, access rules, runtime facts and test wording. What reduces reach-back is a locked **state matrix plus runtime facts per stub**, checked mechanically. The cheap type fix (fixtures checked against types) prevents a different, silent failure.

### Cited Findings
- This repo's contract: one stub function per data need, placed where the real function will live, so "the call sites never change". "Types are real and final". A `STUB:` note says what the real thing must do. JSON holds one value per state (`success`, `empty`, `partial`, `error`, `null` allowed; `loading` is a kit delay). Action stubs echo their input. Stub data is never test data — `packages/skills/feature-chat/references/stubs-and-tweaks.md`
- 001's reach-backs: D49 overturned by D93 (access); D54 and D62 (preview on its own port is cross-origin); D102 (test named the mechanism); D7 (a hard-coded redirect would 404 with real data). Also four backend answers changed the UI: D92 limits, D94 404, D106, D108 — `AI-Info/research/front-end-speed-up/04-decisions-and-questions.md`
- Next.js 16.4.5's bundled docs recommend a **Data Access Layer**: a `server-only` library that controls fetching and returns minimal DTOs, with only the DAL touching `process.env`, and the same pattern for mutations so `"use server"` actions stay thin. "Validate inputs. Treat `FormData`, query parameters, and headers as untrusted." "Schema validation (zod or similar) only checks the _shape_ of the input. A well-formed `Item` object can still refer to a row the caller does not own." Send an ID plus the change and re-read the rest using the session — `packages/ui/node_modules/next/dist/docs/01-app/02-guides/data-security.md`, `.../server-actions.md`
- MSW couldn't mock App Router server-side calls in Next 14; reports say Next 15 fixed fetch mocking; a 2026 Next 16 + Playwright setup mocks server-side fetch but **not server actions**. Mixed, partly old sources — [msw#1644](https://github.com/mswjs/msw/issues/1644), [dev.to votemike](https://dev.to/votemike/server-side-mocking-for-playwright-in-nextjs-app-router-using-mock-service-worker-2p4i), [SafeDep](https://safedep.io/tag/nextjs)
- Spec Kit makes API contracts (`contracts/`) and contract tests mandatory before implementation, and orders tests contract → integration → e2e → unit — [spec-driven.md](https://github.com/github/spec-kit/blob/main/spec-driven.md)
- Agent-run Playwright "Healer" roles patch or skip failing specs. Generated specs are plain `.spec.ts` files that an agent can edit unless access is restricted — [dev.to himanshuai](https://dev.to/himanshuai/playwright-ai-the-complete-test-automation-playbook-2026-8d2)

### Inferences
**The patterns, for DesignRalph** (cost S/M/L)

| Pattern | Cost | Pros | Cons | Fit (Next 16 + MySQL + Claude Code) |
|---|---|---|---|---|
| Typed stub functions + JSON fixtures (current) | done | Call sites never change; stubs sit where the DAL goes; states visible in the overlay | Fixtures unchecked against types (`as T`); error copy lives only in JSON and prose | Best fit; keep |
| + typecheck fixtures against the declared return type | S | Catches drift at the gate with no new dependency (tsc on a generated file importing each JSON with `satisfies`) | Needs a codegen script mapping stub id → type | High; do it |
| zod schemas shared by stub, DAL and action input | M | One schema validates fixtures, action input and DTO output; agents get input validation subtly wrong, so this meets the repo's bar for a dependency | Duplicates TS types; per the Next docs it checks shape, not ownership | Medium; adopt for action **inputs** only |
| MSW | M | Network-level fakes for fetch | Doesn't cover server actions; this app has no HTTP seam to mock | Poor; skip |
| tRPC / OpenAPI | M/L | Typed RPC or a published API | Server functions already give typed RPC; OpenAPI only pays off for outside consumers | Poor; skip |
| Contract tests per stub (mechanical: the real function, on seeded data, returns a value of the type and the listed error copy) | S/M | Spec Kit Article IX; generated from types and STUB notes, so not the implementing AI's own judgment | Proves shape and copy, not meaning | Medium; generate per slice |
| Playwright design journeys with their own data (current) | done | Only check of meaning; kills Potemkin UIs; frozen by hash | Few (2 for 001); slow | Best fit; keep as the spec |
| Visual regression per stub state (`toHaveScreenshot`) | S/M | Locks the finished UI so a backend slice can't silently change it | Flaky across fonts and OS; noise | Optional, later |
| Storybook | M | Isolated component states | Duplicates the overlay's state switching on the real app | Skip |

**Which reduce reach-back:** none of the type-level patterns would have caught D49/D93, D54/D62, D102 or D7. What would have:
- a state matrix per stub, with copy, decided in the UI phase (D92, D94, D108);
- a runtime-facts list: origin, ports, env (D54, D62);
- "who may see this" asked as a UI question (D49, D93);
- tests that describe behavior without naming the mechanism (D102);
- previewing every stub in `empty` and `null`, as real data would return them (D7).

**Minimum spec the UI phase must lock** (extends proposal 09 §4):
1. `types.ts`: final return types and action input types.
2. One stub per need, with a `STUB:` note giving "Real: …", the access rule, every error with exact copy, and every limit.
3. JSON for every state the backend can cause, including `empty`, `null` and `error`, checked against the type.
4. Runtime facts the frontend depends on.
5. Design tests, confirmed by the user, mechanism-agnostic, with their own data.
6. Direction answers or "Later".
7. A lint that refuses the lock when a stub lacks a note, a typed signature, or an error-state copy.

### Gaps
- No primary MSW doc confirming 2026 server-action support status was found.
- No published measurement found of how often stub or mocked contracts drift from real backends in AI builders.

## 4. Pipeline shape: what happens during the user's wait vs in the background, and deciding without asking (R14)

### Takeaway
Others keep the user's wait to the parts the user must judge, run testing and paperwork in subagents or background passes, and cap questions with a recommended answer to accept. Spec Kit's clarify (at most 5 questions, recommended first, "yes" accepts) is the published precedent for proposal 09's batched round. No vendor ships named decision profiles like R14's; the nearest are autonomy modes and policy toggles.

### Cited Findings
- Spec Kit `/speckit.clarify` asks up to 5 targeted questions. Each puts the recommended "Option [X]" with reasoning first, then a table of options; the user accepts with "yes" or "suggested", picks a letter, or writes a short answer. A PR proposes the native AskUserQuestion picker for Claude Code (merge status unknown) — [tessl registry copy of clarify](https://tessl.io/registry/tessl-labs/spec-kit/0.6.4/files/skills/speckit-02-clarify/SKILL.md), [spec-kit PR 2191 mirror](https://net.nhd.workers.dev/github/spec-kit/pull/2191)
- Kiro: Quick Spec generates requirements, design and tasks "without approval gates"; full specs have a Review step per phase — [Kiro docs](https://kiro.dev/docs/specs/). Autopilot takes a goal and makes the edits; Supervised asks for approval step by step (third-party) — [dev.to AWS builders](https://dev.to/aws-builders/letting-kiro-drive-autopilot-and-hooks-12c0)
- Lovable lets admins set "Block publishing with critical issues", a workspace policy that decides for the user — [Lovable docs: Security](https://docs.lovable.dev/features/security)
- Replit runs testing in a subagent so the main agent stays focused, and decides by itself when testing is worth it — [Replit frontier blog](https://frontier.replit.com/automated-self-testing/), [Replit docs](https://docs.replit.com/references/agent/app-testing)
- BMAD uses a fresh chat per workflow step, so planning artifacts are handed on as files, not context — [Augment guide](https://www.augmentcode.com/guides/bmad-method-ai-development)
- Huntley: specs come from a long conversation up front, then the loop runs unattended; operators "watch the loop" and fix failure domains — [ghuntley.com/ralph](https://ghuntley.com/ralph/), [ghuntley.com/loop](https://ghuntley.com/loop/)
- 001 baseline: the user took the recommended answer 85% of the time; 39 of 55 questions could have been defaults with no corrections; the slices-OK wait alone took 10.0 min — `AI-Info/research/front-end-speed-up/04-decisions-and-questions.md`

### Inferences
- **During the wait:** only the UI, the state matrix and its copy, the access rule, runtime facts, the design-test confirmation, and one batched direction round (≤ 5 questions, recommended preselected, "Accept all" plus "Later"). This matches Spec Kit's cap and confirms proposal 09.
- **In the background:** the backend grill branches the agent can settle, PRD, slices, prior-art checks, contract-test generation, issues. A `[NEEDS CLARIFICATION]`-style marker on a decision keeps its slices unlabelled (Spec Kit's gate).
- **R14 profiles:** the field has autonomy levels (Kiro Autopilot/Supervised, Quick Spec without gates) and policy toggles (Lovable's publish block), not named value profiles. A DesignRalph profile can combine both:
  - (a) default answers per decision class, e.g. "fast and dirty" takes the simplest storage and skips the audit, while "low tech debt" adds zod input schemas and contract tests;
  - (b) which gates run;
  - (c) whether the slices-OK step auto-approves.
  
  The profile never decides direction classes (proposal 09 §2).
- Log every profile-made decision as `_(agent, <profile>)_` and track the overrule rate in the retro, the "steer with signals" tenet applied to decisions.

### Gaps
- No vendor documentation was found for named decision profiles or presets of the "fast and dirty / low tech debt" kind.
- Kiro's autopilot/supervised semantics come from a third-party post only.

## 5. Recommended handoff design, with cost, pros and cons

### Takeaway
Keep the current shape: typed stubs where the DAL goes, frozen user-confirmed design tests, fresh-session loop. Add a mechanically checked "contract pack" at the lock and three cheap back-pressure gates in the loop. Everything else moves to the background agent of proposal 09. Typed RPC layers, MSW and Storybook add cost without fixing the reach-back problem.

### Cited Findings
- Back-pressure is any gate that rejects bad work, security scanners included — [ghuntley.com/ralph](https://ghuntley.com/ralph/), [ralph-orchestrator tenets](https://mikeyobrien.github.io/ralph-orchestrator/concepts/tenets)
- Lovable's pre-publish gate checks access rules, dependencies and exposed endpoints — [Lovable docs: Security](https://docs.lovable.dev/features/security)
- Spec Kit: contracts and contract tests first, user-approved tests, no open clarification markers — [spec-driven.md](https://github.com/github/spec-kit/blob/main/spec-driven.md)
- Next.js DAL: `server-only`, DTOs, validate input, check ownership from the session — `packages/ui/node_modules/next/dist/docs/01-app/02-guides/data-security.md`
- Mocked data is the canonical Potemkin failure — [Replit frontier blog](https://frontier.replit.com/automated-self-testing/)

### Inferences
**Recommended handoff**

| # | Step | Where | Cost | Pros | Cons |
|---|---|---|---|---|---|
| 1 | **Contract pack at the lock**: `types.ts`, stub notes (Real:, access, errors with copy, limits), JSON for every backend-caused state, runtime facts, confirmed mechanism-agnostic tests, direction answers | Chat, during the wait | S (skill text) | Targets all 5 of 001's reach-back types | Adds a few minutes of state questions to stage 1c |
| 2 | **Lock lint**: refuses a stub with no `STUB:`/`Real:`, no typed signature, or an `error` state with no copy; **typechecks every JSON state against its return type** | Gate (`pnpm gate`) | S | No dependency; catches fixture drift and missing states mechanically | Needs a stub id → type map (codegen from the `stub('<id>')` call sites) |
| 3 | **Background paperwork agent** (proposal 09): grill branches by profile, PRD, slices, a `[NEEDS CLARIFICATION]` hold on slices citing open decisions, digest with overrule | Background | M | Takes about 35 min off the user's wait; precedent in Spec Kit clarify and its gates | Agent decisions need overrule tracking |
| 4 | **Generated contract test per stub** in the owning slice: on the slice's seed data, the real function returns a value of the type, and each listed error returns its exact copy | Background (from types and notes) | S/M | Spec Kit Art. IX; mechanical, so R11-safe; catches "right shape, wrong copy" | Shape and copy only; meaning stays with the design tests |
| 5 | **Loop back-pressure additions**: `pnpm audit --audit-level=critical`; a rule that each `server-only` data function calls its access check first; zod (or similar) on server-action **inputs** under the "low tech debt" profile | Loop gate | S (audit, rule), M (zod) | Lovable-style security floor without RLS; Next docs back input validation | Audit noise; zod is a new dependency |
| 6 | **Reach-back rule**: a slice may add fields and change internals, but changing a type field the UI reads or an error copy blocks the slice through `ralph-loop-blocked.sh`, and the chat reopens design as a new commit | Loop | S (skill text) | Keeps R12 ("frontend essentially done") honest | Some slices block late |
| 7 | **Optional**: `bootstrap/LESSONS.md` read by PROMPT.md and pruned at the retro; visual snapshots per stub state | Loop | S each | Closes the AGENTS.md gap; locks the visual output | Lessons can rot; snapshot flakiness |

**Not recommended:** MSW (no server-action coverage, no HTTP seam here), tRPC or OpenAPI (server functions are already typed RPC), Storybook (duplicates the overlay), the in-session `ralph-loop` plugin (context accumulates; a single string promise), and agent-healed Playwright specs (they break R11).

**Expected effect on the 001 baseline:** steps 1–2 move D92/D94/D108-type answers and runtime facts (D54/D62) into stage 1c, where proposal 09 already places them. Step 6 turns any remaining reach-back into an explicit block instead of a silent UI change. The 38.7 min of post-frontend user time falls to the ~3 min estimated in proposal 09. Whether the extra state questions offset part of that saving is unmeasured.

### Gaps
- None of the recommended additions has been measured on a real feature. Proposal 09's ~3 min figure is an estimate, not a measurement.
- Found no external benchmark showing that contract tests or fixture type-checking reduce rework in agent-built backends; the case rests on 001's reach-back taxonomy.
