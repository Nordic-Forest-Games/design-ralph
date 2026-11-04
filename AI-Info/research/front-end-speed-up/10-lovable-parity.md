# Match Lovable by removing model turns

DesignRalph can reach Lovable's front-end experience without forking an open-source builder or switching to Tailwind. The gap is neither the preview nor the stack. It is how much model work each edit costs. In feature 001 the warm `next dev` re-rendered in under a second, yet the first real box took **17.3 minutes** and the chat **102.5 minutes**, and **96% of builder time was the model generating**. Lovable's own speed work maps onto DesignRalph's existing design kit at **$0 in licences** and small-to-medium build effort per piece: a pre-loaded design system, "never re-read context" prompt rules, cache-affine routing, a main agent that writes while helpers only research, and edits that need no model at all. The backend half is already stricter than Lovable's, which has no backend tests and relies on a publish-time security scan. What DesignRalph lacks there is a mechanically checked contract at the hand-off and a few cheap back-pressure gates. "gptengineer.js" is not Lovable's open-source repo. It was a closed, minified bridge script on Lovable's CDN and is now an empty file. The open-source ancestor is the archived Python CLI `gpt-engineer`, whose opinions were about the LLM workflow, not a web stack. DesignRalph should be as opinionated as Lovable, but on its own stack: one template, a design brief in every generation, a fixed kit extended by variants, screen patterns, enforced tokens, and building by default. Rebuilding the Docker image did take the builders off `xhigh`, but the main chat, Explore subagents and Pi still run there. On the user's subscriptions, every recommended lever costs no extra cash except optional fast mode.

## Feature 001 lost its minutes to model turns, not to the preview

The one feature measured end to end, `001-feature-chat-screen`, took **102.5 minutes** in the feature chat. A first attempt that was reset added another **48.5 minutes**. The wireframe appeared at 4.3 minutes and the first real box at 17.3. Each box took 8.8 to 27.5 minutes from question to finished build. The time went to three places:

| Where the 102.5 minutes went | Minutes |
| --- | --- |
| The user answering 55 questions in 27 rounds (the recommended answer was taken 85% of the time) | 40.8 |
| The main agent idle while nine builders ran strictly one at a time | 33.6 |
| The main agent writing | 25.9 |

Lint, typecheck, unit and e2e runs, which might look like the slow part, took **1.95 minutes in total** ([01-findings](01-findings.md), [03-subagents](03-subagents.md)).

The new cost analysis explains why the builders were slow. They emitted 401,473 output tokens. At Sonnet 5.5's measured rate of about 140 tokens per second at medium effort, that comes to 47.8 minutes, against 49.6 minutes of builder wall time ([Artificial Analysis](https://artificialanalysis.ai/models/claude-sonnet-5-5-medium)). Generation alone accounts for nearly all of it, and most of that was thinking at `xhigh` effort before the first edit. The preview is not the bottleneck: in Next 16.2, Turbopack's server fast refresh cut a sample site's refresh from 59 ms to 12.4 ms ([Next.js](https://nextjs.org/blog/next-16-2-turbopack)).

Lovable publishes no per-edit latency, so no number Lovable stands behind can define parity. What it does publish shows where it spends engineering. Its Rust dev server, OJ, cut median open-to-usable time from **17.4 to 8.0 seconds** and sandbox acquisition from 14.5 to 3.0 seconds across about a million sandboxes a day ([Lovable](https://lovable.dev/blog/faster-previews-oj)). That is a cold-start problem a single warm `next dev` does not have.

The rest of Lovable's 2026 speed work is about the model:

- **Fewer steps.** On Opus 5.5, Lovable finishes "in a third to half fewer steps", with 37–64% fewer output tokens on iterative work ([Lovable](https://lovable.dev/blog/opus-5-5-now-in-lovable)).
- **Trusting the context.** When one model "kept re-reading files that were already in context", Lovable's model team rewrote its instructions to "trust the context, trust the edit result, and skip the redundant tool calls" ([Lovable](https://lovable.dev/blog/the-model-picker-is-a-dead-end)).
- **A warm cache.** The model router keeps each project on one provider chain "for the next few minutes" so the prompt cache stays warm ([Lovable](https://lovable.dev/blog/routing-billions-of-tokens-per-minute)).

The only outside timing is one tester's 30–90 seconds per change on Lovable, which is low confidence ([dev.to](https://dev.to/pickuma/boltnew-vs-lovable-two-ai-app-builders-two-very-different-philosophies-jhk)). DesignRalph's main agent already made a small edit in about 40 seconds in feature 001. The minutes came when a change waited in line for a builder, which took 7–19 minutes.

The open-source builders do not change this picture. Their published figures are sandbox start times, such as a Vercel Sandbox starting from a snapshot in 2.31 seconds against 10.24 seconds cold ([Vercel](https://examples.vercel.com/kb/guide/how-to-use-snapshots-for-faster-sandbox-startup)). None of them has a like-for-like per-edit timing. Forking one would not shorten a 17-minute box. Parity is a matter of making each edit cost fewer model tokens, or none.

### The rebuild freed the builders, but the chat still thinks at xhigh

The rebuild did what commit `8f11156` intended. That commit removed `ENV CLAUDE_CODE_EFFORT_LEVEL=xhigh` from the Dockerfile, because the variable "overrides every subagent's effort frontmatter". It also moved `xhigh` onto the `cdv` alias as `--effort xhigh`, which sets only the main session. Two facts show the fix took:

- The running container's PID 1 now carries only `CLAUDE_CODE_DISABLE_ADAPTIVE_THINKING=1` ([Dockerfile](../../../Dockerfile)).
- A probe `frontend-builder` run today sent its requests as `claude-sonnet-5-5` with `"effort":"medium"`. **Builders now keep the `effort: medium` in their frontmatter** ([frontend-builder.md](../../../packages/skills/agents/frontend-builder.md)).

This matches Claude Code's documented precedence. The environment variable beats everything, then a level picked in the session, then `--effort`, then settings, then the model default. Frontmatter `effort` "overrides the session effort level, but not the `CLAUDE_CODE_EFFORT_LEVEL` environment variable" ([model config](https://code.claude.com/docs/en/model-config)).

One correction to how the fix is checked: **`CLAUDE_EFFORT` is an output, not an input.** Claude Code exports it to Bash and hooks to report the current turn's level. The earlier check in [08-proposal-instant-chat](08-proposal-instant-chat.md) and [00-synthesis](00-synthesis.md), "after the rebuild, `env | grep EFFORT` is empty", therefore always fails; this report's own shell shows `CLAUDE_EFFORT=xhigh`. The correct check is that `CLAUDE_CODE_EFFORT_LEVEL` is absent.

Four places still run at `xhigh` or above the default:

| What | Level | Why |
| --- | --- | --- |
| The main feature chat | `xhigh` | The `cdv` alias passes `--effort xhigh` ([setup-shell.sh](../../../docker_setup/setup-shell.sh)) |
| Subagents on the main model with no `effort` of their own (Explore, general-purpose) | `xhigh` | They run "at the level you pick in the session or set with `--effort`" ([model config](https://code.claude.com/docs/en/model-config)). Every research agent in this session showed `xhigh` |
| The Pi engine | `xhigh` | `.pi/settings.json` sets `defaultThinkingLevel: xhigh` on `gpt-6.1-sol` ([.pi/settings.json](../../../.pi/settings.json)) |
| The Ralph loop's Claude engine | `high` | It launches `claude --dangerously-skip-permissions` with no `--effort` ([ralph-loop.sh](../../../bootstrap/ralph-loop.sh), line 184), so it falls through to `/home/app/.claude/settings.json`, which sets `modelSettings."claude-opus-5-5".effortLevel` to `high`. Found by a check made for this report |

The loop's Sonnet workers (`ralph-tdd-worker`, `ralph-e2e-worker`, `ralph-design-test-writer`) declare no `effort` and do not run on the main model, so they should run at Sonnet's default of medium. No probe has confirmed it. The one remaining Dockerfile setting does nothing: disabling adaptive thinking "has no effect on … Sonnet 5 and later, Haiku 5.5, or Opus 4.7 and later" ([env vars](https://code.claude.com/docs/en/env-vars)).

The next step is one line. Change the alias to `--effort medium`, or run `/effort medium` at the start of a feature chat, which keeps the prompt cache on Opus 5.5 ([prompt caching](https://code.claude.com/docs/en/prompt-caching)). Then give Explore an explicit effort. The earlier estimate puts the saving at about 5 minutes of main-agent thinking per feature.

The builders' saving is still unmeasured. The cost model assumes medium effort cuts builder thinking by 60%, which no source states, and no feature chat has run since the rebuild. Summing `output_tokens` across the next chat's builder transcripts would settle it.

## gptengineer.js was a bridge script; Lovable's opinions lived in its template and prompt

**gptengineer.js was never a repository, never open source, and never opinionated about code.** It was a small, minified, unlicensed script served from `cdn.gpteng.co/gptengineer.js`. Lovable placed it in every generated project's `index.html`, ahead of `/src/main.tsx`, as the template inside the December 2024 leaked prompt shows ([leaked prompt, Dec 2024](https://github.com/Tolga1452/ai-prompts/blob/main/Lovable/prompt.txt)). Its job was plumbing between the preview iframe and the editor, which DesignRalph's overlay already does in miniature. Its history, in brief:

| When | What it was |
| --- | --- |
| Oct 2024 | 3.4 KB. Ran only inside a frame and posted URL changes, failed fetches with their bodies, runtime errors and unhandled rejections to the editor's fixed origins ([Wayback, Oct 2024](https://web.archive.org/web/20241006134547id_/https://cdn.gpteng.co/gptengineer.js)) |
| Feb 2025 | 20.5 KB. Added Visual Edits plumbing: element clicks, text updates, injected stylesheets and a component tree, read from the tagger's `data-component-*` attributes ([Wayback, Feb 2025](https://web.archive.org/web/20250201013110id_/https://cdn.gpteng.co/gptengineer.js)) |
| About Jun 2025 | Emptied. The URL now returns HTTP 200 with zero bytes, and its etag is the MD5 of an empty string ([CDX index](https://web.archive.org/cdx/search/cdx?url=cdn.gpteng.co/gptengineer.js)) |

Its successor, `cdn.gpteng.co/lovable.js`, is a **435,251-byte** bridge ([lovable.js](https://cdn.gpteng.co/lovable.js)). It has an origin allowlist and a connection handshake. It captures console output and network requests, detects a blank page, and reports web vitals and a "hot update applied" signal. It also handles multi-select, inline text editing, attribute edits that refuse `on*` and `javascript:` values, drawn annotations, live design-token snapshots, and a route that previews one component in isolation.

The open-source ancestor the user has in mind is **`gpt-engineer`**, a Python command-line tool Anton Osika published in spring 2023. It is MIT-licensed, has **54,984 stars**, and was archived after a last push in May 2025. GitHub describes it as a "CLI platform to experiment with codegen. Precursor to: https://lovable.dev" ([GitHub API](https://api.github.com/repos/AntonOsika/gpt-engineer)).

The phrase "very opinionated" most likely comes from its README, which sends readers elsewhere: "If you are looking for the evolution that is an opinionated, managed service – check out gptengineer.app. If you are looking for a well maintained hackable CLI for – check out aider" ([README](https://raw.githubusercontent.com/AntonOsika/gpt-engineer/main/README.md)). The opinionated thing was the managed service, not the repo. `gptengineer.app` now redirects to lovable.dev. The rebrand was announced on December 3, 2024, together with click-to-edit and Supabase ([Lovable](https://lovable.dev/blog/2025-01-13-rebranding-gpt-engineer-to-lovable)).

gpt-engineer's own opinions were about the LLM workflow, written as plain-text "preprompts" the user could override ([preprompts](https://github.com/AntonOsika/gpt-engineer/tree/main/gpt_engineer/preprompts), [steps.py](https://github.com/AntonOsika/gpt-engineer/blob/main/gpt_engineer/core/default/steps.py)):

- Ask at most one clarifying question, or else state "Nothing to clarify".
- Generate the whole codebase in one response, in a strict file format, starting from the entrypoint, with "No placeholders".
- Apply later edits as unified diffs, keep the hunks that apply, and retry the rest twice.

Osika's own history, published today, says what survived into Lovable ([Osika, Nov 4 2026](https://lovable.dev/blog/how-we-built-lovable-and-why-we-keep-rebuilding-it)):

- **A narrow scope.** Lovable focused on greenfield apps and "an opinionated stack, dropping an early selector that let users choose between frontend stacks".
- **A predictable chain instead of open loops.** Less-constrained agents "would get stuck in technical rabbit holes", so the team "deleted almost all agent code" and went back to one request producing a predictable chain of tools.
- **Context picked ahead of time.** Fine-tuned tiny models picked the files each change depended on.
- **Notes instead of training.** Plans to train models gave way to **knowledge files**: short notes written from the chat logs of broken apps, such as "Never invent an icon name". An early version cut the rate at which users got stuck by 5%.

The knowledge files became Lovable Skills in May 2026, in Anthropic's SKILL.md format ([Lovable](https://lovable.dev/blog/introducing-skills)). The line runs straight from preprompts to knowledge files to skills: opinions kept as text and selected by relevance.

Agent loops returned only once models could carry them. Since December 2025, Lovable "still jumps straight into building from your initial prompt" and asks "when Lovable needs clarification" ([Lovable](https://lovable.dev/blog/chat-mode-and-questions)). The mode that never edits code is now called Plan mode and costs one credit per message ([docs](https://docs.lovable.dev/introduction/plans-and-credits)).

Lovable's opinions sit in three places.

**The template.** Until mid-2026 it was Vite, React and TypeScript, with **49 shadcn/ui components** over 26 Radix packages, plus Tailwind, react-router, react-query and the tagger, with Supabase as the backend ([user export](https://github.com/ghostwriternr/vite_react_shadcn_ts)). On June 1, 2026, new projects moved to TanStack Start, with server rendering and server functions. One stated reason was "end-to-end type safety, giving clearer guardrails for the AI" ([Lovable](https://lovable.dev/blog/building-apps-using-tanstack-start)).

**The prompt.** As leaked in September 2025, it reads as a contract for speed and taste ([leaked prompt](https://github.com/x1xhlol/system-prompts-and-models-of-ai-tools/blob/main/Lovable/Agent%20Prompt.txt)):

- Call independent tools at the same time.
- "NEVER READ FILES ALREADY IN CONTEXT".
- Prefer line-range search-and-replace to rewriting files.
- Answer in under two lines.
- "WRITE FILES AS FAST AS POSSIBLE".
- Start the first message with the design system.
- "CRITICAL: The design system is everything … never use explicit classes like text-white, bg-white … USE SEMANTIC TOKENS".

**`lovable-tagger`.** This is an MIT Vite plugin whose source sits in a private monorepo ([npm](https://www.npmjs.com/package/lovable-tagger)). Up to version 1.1.11 it used Babel to stamp `data-lov-id="path:line:col"` into every JSX element. Since version 1.1.13 in December 2025 it replaces `react/jsx-dev-runtime` with a wrapper. The wrapper stores `{fileName, lineNumber, columnNumber}` on each DOM node under a Symbol, keeps a reverse map, writes no attributes, and skips server rendering.

These findings correct the earlier analysis in [05-research-lovable](05-research-lovable.md) on four points:

- Its link for `lovable-tagger`, `ghostwriternr/vite_react_shadcn_ts`, points to one user's exported Lovable project, not the tagger's source.
- Lovable's "stable component IDs" are source locations, not stored IDs, and have not been DOM attributes since December 2025.
- TanStack Start arrived on June 1, 2026, not in May.
- "Chat mode" is now called Plan mode.

### DesignRalph should copy the shape of Lovable's opinions, not its stack

Lovable, v0 and bolt standardized on React, Tailwind and shadcn, but none publishes a measured reason. v0's docs say its model "is specifically trained on the default implementations of the `shadcn/ui` components", and that customizing them "can produce unexpected generations" ([v0](https://v0.app/docs/design-systems)). The training advantage belongs to *unmodified* shadcn, not to any kit built on it.

The research on familiar stacks is real at the level of languages and whole stacks. Popular languages beat niche ones by 34–50 points of Pass@1, and mainstream web stacks converged in 1–2 correction rounds against 5–10 for niche ones ([arXiv 2509.23261](https://arxiv.org/html/2509.23261v2)). It is weak among similar libraries. Only 11.17% of competing Python library pairs differed significantly, and popularity barely predicted quality (concordance 0.574) ([arXiv 2509.11132](https://arxiv.org/html/2509.11132v1)). **No benchmark compares Tailwind with CSS Modules.**

React, Next.js and plain CSS are all well represented in training data. What a model knows less well is DesignRalph's house conventions and Base UI's component APIs. Base UI has been the default under shadcn itself since July 2026, with more than 6M weekly downloads ([shadcn](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default)).

Tailwind builders also had to add token rules back on top. Lovable's prompt bans `text-white`, and WebDev Arena's bans arbitrary values like `h-[600px]` ([WebDev Arena](https://arena.ai/blog/webdev-arena)). DesignRalph gets the same guarantee deterministically from `check:css`. Lovable's own design-system feature also fits this stack:

- It reads tokens from "CSS custom properties in files like `src/index.css` or `src/styles/tokens.css`" and supports custom CSS ([Lovable docs](https://docs.lovable.dev/features/design-systems.md)).
- It runs adherence checks that flag raw colours and local copies of design-system components before it finishes.
- The template's tokens already live at exactly `src/styles/tokens.css` ([tokens.css](../../../templates/next-mysql/src/styles/tokens.css)).

Being "very opinionated" bought Lovable fewer choices per generation. Feature 001's data says choices, not reads, are what cost DesignRalph time: its builders spent **2.6 minutes reading** 37–63 files each and **25.1 minutes thinking** afterwards ([03-subagents](03-subagents.md)). The library study's best-supported prompt lever was few-shot examples, which raised quality by 5.38% and closed up to 44.93% of the gap between libraries ([arXiv 2509.11132](https://arxiv.org/html/2509.11132v1)). Anthropic found that a design skill of about 400 tokens measurably moved Claude off its generic default look ([Claude blog](https://claude.com/blog/improving-frontend-design-through-skills)).

DesignRalph's template has 12 primitives backed by Base UI, 49.5 KB with tokens, against Lovable's 49 components. It has **no screen patterns at all**: no list, detail, form, settings page or dashboard tile ([components/ui](../../../templates/next-mysql/src/components/ui/)). DesignRalph is strict about its stack but loose about what Lovable is strict about: what the agent is handed, how many questions it asks, and what it builds from.

| Option | What it means | Build | Pros | Cons |
| --- | --- | --- | --- | --- |
| A. Tailwind v4 + shadcn on Base UI | Replace CSS Modules with utility classes and move tokens to `@theme` | **L**: rewrite the 12 primitives, `packages/ui`, `check:css`, and the overlay's source mapping | Closest to what v0 and Lovable output; one file per styling edit; shadcn blocks ecosystem | Against the founder's settled stack; still needs token bans; customized shadcn loses v0's training advantage; generic default look; no evidence it fixes any measured bottleneck |
| **B. Keep the stack, add opinions** | A `system.md`-style design brief and kit catalogue inlined in `frontend-builder.md`; 6–10 screen patterns as working routes in `ui-gallery`; a "compose only, extend with variants" rule; `check:css` grown into an adherence lint (raw values, `@base-ui/react` outside `components/ui`, Tailwind or shadcn imports) | **M** in total | Matches how Lovable keeps output consistent; checks are deterministic; keeps the overlay's advantage; patterns are few-shot examples | Patterns take design work and upkeep; boxes that fit no pattern fall back to authoring |
| C. Styles in the same file (StyleX or inline `var(--token)`) | Move styles into the `.tsx` | M–L | One file per edit | A new build dependency to save typing, against the founder's rule; inline styles lose hover and media queries; weakest evidence ([Spatie](https://spatie.be/blog/from-tailwind-to-stylex)) |
| D1. Kit as a shadcn-format registry | `registry:block` and `registry:file` items carrying `.module.css` ([shadcn registry](https://ui.shadcn.com/docs/registry)) | S–M | One-command install in new apps; works with the format's MCP server and "Open in v0" | Unverified whether the shadcn CLI handles `.module.css`; pays off only with several apps |
| D2. Deterministic box scaffolder | `pnpm new:box <pattern> <name>` writes the component, its CSS Module, the stub function, its JSON and the wiring | **S** | The parts that must follow exact conventions come out right by construction | One more thing to keep in step with the kit |

**The recommendation is option B, plus the scaffolder (D2) and the adherence lint now.** Add the registry (D1) once a second app exists. Do not switch to Tailwind on present evidence.

Being opinionated also means opinions about process. Build the recommended option by default, ask at most one clarifying question per box in gpt-engineer's manner, and log the assumptions made.

If the founder wants the Tailwind question settled, a spike answers it better than argument:

- **Setup:** the same feature brief, model and effort; three boxes; three runs each of today's template, option B, and a throwaway Tailwind v4 + shadcn copy.
- **Measures**, from the subagent transcripts with the existing scripts in `data/`: reads and bytes before the first edit, time to first edit, thinking tokens, wall time per box, lint violations, kit reuse, fix loops, and the user's revision rounds.
- **Verdict:** B succeeds if reads before the first edit fall by half or more with no rise in violations. Tailwind earns a switch only if it beats B by a wide margin once the overlay rewrite is counted.

Fix effort first, or thinking noise will drown out either result.

## Every open-source builder breaks a settled decision, so borrow pieces instead

Twelve candidates were checked against the GitHub API on November 4, 2026.

**Dyad** is the only one that is large, very active and close to DesignRalph's engine model ([Dyad](https://github.com/dyad-sh/dyad), [runtime.ts](https://github.com/dyad-sh/dyad/blob/main/src/ipc/services/claude_code/runtime.ts)):

- Apache-2.0 outside `src/pro/`, with 22,181 stars and a stable release roughly every week (v1.22.0 on November 2).
- A Next.js template, and local, Docker and Vercel Cloud Sandbox runtimes.
- Behind an experiment flag, the official `claude` CLI running on the user's own subscription.

Dyad does not fit as a base:

- It is an Electron desktop app.
- Its templates are Tailwind and shadcn, and its databases are Supabase or Neon.
- Its most valuable parts (agent mode, Turbo Edits, writing visual edits back to code) are under the Functional Source License. That licence forbids "making the Software available to others in a commercial product or service that … offers the same or substantially similar functionality" ([src/pro/LICENSE](https://github.com/dyad-sh/dyad/blob/main/src/pro/LICENSE)).

The rest fit even less well.

| Project | Verified state (Nov 4, 2026) | Why it fails as a base |
| --- | --- | --- |
| [bolt.diy](https://github.com/stackblitz-labs/bolt.diy) | MIT, 20,030 stars; v1.0.1 came 17 months after v1.0.0 | In-browser WebContainers (commercial terms for enterprise) cannot host MySQL or the real app; state lives in browser storage; no Claude Code engine |
| [open-lovable](https://github.com/firecrawl/open-lovable) | MIT, 28,856 stars; recent commits are dependency bumps | "An example app made by the Firecrawl team"; Vite in a Vercel or E2B sandbox; API keys only |
| [Onlook](https://github.com/onlook-dev/onlook) | Apache-2.0, 27,114 stars; last commit Jul 22, 2026 | Winding down for a closed hosted product; Next.js + Tailwind only |
| [Chef](https://github.com/convex/chef) | Apache-2.0, 4,598 stars | Convex-only backend with Convex-specific auth |
| [OpenHands](https://github.com/OpenHands/OpenHands) | MIT, 92,636 stars, v1.35.0 | Now "Agent Canvas", a control center for agents with no app preview; reaches Claude through an Agent SDK adapter |
| [Srcbook](https://github.com/srcbookdev/srcbook) | Apache-2.0, 3,436 stars | "Not under active development"; the app builder was removed |
| [e2b fragments](https://github.com/e2b-dev/fragments), [LlamaCoder](https://github.com/Nutlope/llamacoder) | Apache-2.0 / MIT demos | One-fragment or one-file apps |
| [OpenDesign](https://github.com/nexu-io/open-design) | Apache-2.0, 105,883 stars since Apr 2026 | A Claude Design clone rendering HTML prototypes, not the real app |
| [Claudable](https://github.com/anymorph-ai/Claudable) | MIT, 4,057 stars, last push Apr 2026 | Drives Claude through the Agent SDK; Supabase |
| [v0 Platform API](https://v0.app/docs/api/platform) | Hosted; Plus is $30/user/month ([pricing](https://v0.app/pricing)) | Metered, so it cannot run on the founder's subscriptions; previews run on Vercel, not the real app with local MySQL |

None of these pairs Next.js with a server-side MySQL. All of their visual editing writes Tailwind classes. None has anything like design tests written before the code followed by a test-driven loop. The closest is Chef, whose loop deploys until typecheck passes.

Anthropic's terms decide which engine paths are usable. The current legal page "does not … prevent an end user from signing in to the unmodified Claude Code binary with their own Claude subscription, including where a platform hosts Claude Code." It also says that "developers building products … including those using the Agent SDK, should use API key authentication" ([legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)). The consequences:

- **DesignRalph's plan is compliant.** It runs the unmodified CLI as one long-lived stream-json process per chat on the founder's own login. Dyad uses the same approach.
- **Claudable and OpenHands are poor models** for running on subscriptions, because they reach Claude through the Agent SDK.
- **Offering the harness to other people** would need the Commercial Terms, and each user would have to sign in with their own credentials.
- **Pi should stay on the ChatGPT login the repo already uses.** Pi's own docs say Claude-subscription use "draws from extra usage and is billed per token, not against Claude plan limits" ([Pi providers](https://app.unpkg.com/@earendil-works/pi-coding-agent@0.83.0/files/docs/providers.md)). That conflicts with a June 2026 Help Center note that "third-party app usage still draw[s] from your subscription limits" ([Help Center](https://support.claude.com/en/articles/15036540)), and the conflict is unresolved.

| Strategy | Build | Cash | Licence risk | Verdict |
| --- | --- | --- | --- | --- |
| Fork Dyad as the harness UI | L: Electron to web server, Tailwind to CSS Modules, Supabase to MySQL, plus stubs, tweaks, design tests and slices | $0 | Medium–high once shipped (FSL "Competing Use") | Poor: wrong form factor, styling, database; weekly upstream churn |
| Fork bolt.diy or Onlook | L | $0 | Low (WebContainer terms aside) | Poor: in-browser runtime, or Tailwind-only with a dead upstream |
| Run Dyad beside DesignRalph and hand off to the loop | S–M | $0 | Low for personal use | Poor–moderate: two UIs break "one chat per feature"; desktop-only; ignores stubs, tweaks and design tests |
| v0 Platform API as a UI generator | M | Metered, plus $30/user/month | Low | Poor: off-subscription, not the real app |
| OpenHands Agent Canvas as the loop's control center | M | $0 | Low | Poor: Agent SDK path on subscriptions; duplicates the ported loop |
| **Build own, borrow permissive pieces** | M for what remains | $0 | None if `src/pro/**` is not copied | **Best**: matches every settled decision |

The borrow list is short and specific:

- **Dyad's Apache-2.0 CLI runtime recipe** ([runtime.ts](https://github.com/dyad-sh/dyad/blob/main/src/ipc/services/claude_code/runtime.ts), [shared-runtime doc](https://github.com/dyad-sh/dyad/blob/main/docs/claude-code-shared-runtime.md)). Take it into the Phase 1 chat transport (size S). It covers the stream-json flags with partial messages, `--resume` and `--session-id` handling, the minimum-version check, the `claude auth status` check, usage-limit diagnostics, and fingerprinting sessions by path, instructions and tool schemas.
- **Onlook's Apache-2.0 in-iframe editing API and Babel write-back** ([preload API](https://github.com/onlook-dev/onlook/tree/main/apps/web/preload/script/api), [code-edit](https://github.com/onlook-dev/onlook/tree/main/packages/parser/src/code-edit)). Use it as the design reference for no-model edits, rewritten for CSS Modules.
- **Chef's "deploy returns only errors" pattern** ([outputInstructions.ts](https://github.com/convex/chef/blob/main/chef-agent/prompts/outputInstructions.ts)), for the gate hook.
- **v0-sdk's `createDesignModeBridge` message shapes** ([v0-sdk](https://github.com/vercel/v0-sdk)), as a protocol reference for messages between the overlay and the chat.

Nothing under Dyad's `src/pro/` should be copied.

This also corrects the earlier survey ([06-research-other-builders](06-research-other-builders.md)), which described Dyad as a local Vite preview that writes whole files. Dyad now has the Next.js template, the Docker and cloud runtimes, a tool-calling agent mode and the Claude Code engine. The earlier survey also missed that the valuable parts are under the FSL.

## Free agent levers come first, then an editor that needs no model

### Six free levers cut the cost of each agent turn

The cheapest levers cost no cash on a subscription, and several are one-line changes.

1. **Effort.** Covered above.
2. **Parallel builders that each own separate files.** These would have finished 001's three boxes 16.1 minutes sooner and its three states builders 12.6 minutes sooner ([01-findings](01-findings.md)). The tokens are the same whether builders run one after another or together.
3. **Warm builders.** A `SendMessage` to a finished subagent "resumes in the background" and "can keep reading the prompt cache the original run warmed" ([subagents](https://code.claude.com/docs/en/sub-agents)). On a subscription, though, the main conversation gets a 1-hour cache and subagents get 5 minutes. Feature 001 shows exactly that: its main session wrote only 1-hour cache and its builders only 5-minute cache. A user who thinks for more than five minutes lets a builder's cache go cold. `subagentPromptCacheTtl: 1h` (v2.1.242+) fixes that globally ([prompt caching](https://code.claude.com/docs/en/prompt-caching)). This corrects the earlier analysis ([07-research-claude-code-levers](07-research-claude-code-levers.md)), which named only the per-agent `cacheTtl`.
4. **Show, then ask.** 39 of 001's 55 questions were defaults the user then accepted, worth 14–24 minutes of the user's time. Lovable itself now builds first by default.
5. **The main agent makes small edits itself.** Lovable works this way: its subagents "can't … change your code" ([Lovable](https://lovable.dev/blog/subagents-in-lovable)). A small edit by the main agent costs about $0.18 and 25–40 seconds at API prices, against 7–19 minutes for a change waiting in line for a builder.
6. **A context pack and a prompt contract.** This attacks the roughly 208k tokens of repeated reading in feature 001. It has three parts:
   - Lovable's verified rules: don't re-read what is in the brief, call tools in parallel, prefer Edit, keep components small, use tokens only, reply in two lines, ask at most one clarifying question.
   - A kit catalogue and design brief inlined in `frontend-builder.md`, so they sit in the cached prompt prefix.
   - Briefs that carry only the box's decision IDs instead of the whole 38k-character decision log.

Four other levers cost money or quality and should stay optional or be dropped.

- **Fast mode.** It runs Opus up to 2.5× faster at $8/$40 per million input/output tokens on Opus 5.5. But "for Claude Code users on subscription plans … fast mode is available via usage credits only", even with plan usage left, and switching it on mid-chat bills the whole context again without the cache ([fast mode](https://code.claude.com/docs/en/fast-mode)). For a 001-sized chat that is roughly $10 more for 10–15 minutes saved.
- **Haiku 5.5.** It cuts a subagent's cost about 20×, but runs only 1.3–1.7× faster than Sonnet 5.5 at medium. Its first token takes 6–11 seconds, which cancels that edge on small edits ([Artificial Analysis](https://artificialanalysis.ai/models/claude-haiku-5-5-low/providers)). It suits mechanical jobs, not work on shared components. This corrects the earlier analysis ([07-research-claude-code-levers](07-research-claude-code-levers.md)), which put Sonnet at 99–127 tokens per second.
- **Fast-apply models.** Morph, for example, costs $0.80/$1.20 per million input/output tokens and claims 10,500 tokens per second, and installs into Claude Code ([Morph](https://docs.morphllm.com/guides/claude-code), [OpenRouter](https://openrouter.ai/morph/morph-v3-fast)). But Claude's Edit already sends only the changed text. Fast apply could shave at most part of 001's 9-minute writing time, under 3 minutes, for a separate API bill.
- **Diffusion and wafer-scale coders** (Mercury 3, Cerebras Code). These would replace Claude rather than speed it up, and they fall outside the subscriptions. One independent test measured Mercury 2 at 324 tokens per second against a claimed 1,009 ([lavx](https://news.lavx.hu/article/mercury-2-the-1-000-token-per-second-reasoning-llm-that-could-transform-production-ai)).

### The existing `data-src` stamp already matches Lovable's tagger

DesignRalph already copied Lovable's core trick. Apps set `jsxImportSource` to the design kit, whose `jsxDEV` wrapper reads the source location the compiler passes and stamps `data-src="file:line"` on host elements in design mode ([jsx-dev-runtime.ts](../../../packages/design-kit/src/jsx-dev-runtime.ts)). Alt-click then posts a pick to one configured parent origin, never to `'*'` ([pick.ts](../../../packages/design-kit/src/pick.ts)).

This keeps working under React 19. React removed `_debugSource`, and its maintainers warn that fiber internals "will break between any release" ([React #29092](https://github.com/facebook/react/issues/29092)). But SWC under Turbopack in Next 16.4.5 still passes `{fileName, lineNumber, columnNumber}` as the fifth argument, and the kit's passing e2e suite proves it. Lovable's current tagger uses the same technique.

DesignRalph's attribute even beats Lovable's ref-based approach for the App Router. A prop set at element creation is serialized into server-rendered HTML for Server Components, which a ref cannot reach and which Lovable's tagger skips.

Two gaps remain, each small (S):

- **The column is dropped.** Two elements on one line, or a `.map` row and its parent, are ambiguous, so a write-back would have to refuse or guess.
- **Only host elements are stamped.** A click on the text inside `<Button>Save</Button>` lands in `components/ui/button.tsx`, not in the page that owns "Save". Lovable tags the call site of composite components. A client-side map recorded in `jsxDEV` covers most cases.

The pick payload should also grow to react-grab's level: column, opening tag, text, the CSS Module file and class, the owner chain and the viewport. In react-grab's vendor-run benchmark, Claude Code found the right file in **20.7 seconds** with file:line context, against 45.1 seconds alone ([react-grab benchmarks](https://react-grab.com/benchmarks)).

### Text and token edits can be written back with no model in about a second

Only two builders save visual edits to code with no model:

- **v0 Design Mode:** adjustments in its Design Panel "do not consume any of your v0 tokens" ([Vercel community](https://community.vercel.com/t/introducing-design-mode-on-v0/13225)).
- **Lovable Visual Edits:** its inline text edits are free, 100 per account per rolling 24 hours ([Lovable docs](https://docs.lovable.dev/features/visual-edit)).

Cursor's visual editor previews without a model but saves when you "tell the agent to apply it" ([Cursor](https://cursor.com/blog/browser-visual-editor)). Claude Design's knobs likewise end in "ask Claude to apply your changes" ([Anthropic](https://www.anthropic.com/news/claude-design-anthropic-labs)). This corrects the earlier synthesis ([00-synthesis](00-synthesis.md)) and survey ([06-research-other-builders](06-research-other-builders.md)), which grouped Cursor and Claude Design with the no-model editors.

**No vendor saves edits back to CSS Modules; all of them target Tailwind classes.** That makes it a differentiator for DesignRalph rather than a handicap.

The safest no-model write-back is "parse for positions, splice the exact span":

- **Text edits.** Parse the file at `data-src` with `@babel/parser` or `oxc-parser`. Find the element at line:column. Require exactly one direct text child equal to the old text, splice in the new text, and write the file atomically. If the text came from a stub, edit the stub's JSON instead and call `router.refresh()`. Otherwise refuse and fall back to sending the pick to the agent. Splicing preserves formatting better than reprinting with recast or Babel's generator ([recast](https://github.com/benjamn/recast)), which is how Onlook loses formatting.
- **Style edits** take two hops: element, to `className={styles.x}` in the TSX, to the `.x` rule in the imported `.module.css`. PostCSS can then change one declaration and keep the file byte-for-byte the same elsewhere ([PostCSS](https://postcss.org/api/#node-raws)). Dev class names keep the file stem and local name, such as `pane-module__lYq1-q__panel`. Next 16.4 shortens them only in production builds ([Vercel KB](https://vercel.com/kb/guide/optimize-turbopack-css)).
- **Token edits** are the simplest. To preview, Lovable needs a client-side Tailwind generator and an exported theme file. DesignRalph's tokens are CSS custom properties, so a preview is one injected style and needs no rebuild.

Sizes: text edits are M, token preview and variants S–M, and declaration edits M–L. The two parser dependencies, `@babel/parser` (or oxc) and PostCSS, both MIT, meet the repo's bar for adding a library: they prevent edits an agent would get subtly wrong.

The rest of Lovable's bridge is worth copying in reduced form:

- **A health bridge (S–M).** In design mode, post runtime errors, console warnings, failed fetches (status and URL only, since bodies can carry secrets), URL changes and blank-page detection to the chat as one note per turn.
- **An isolated component-and-state route** for the states pass.
- **Drawn annotations sent as a screenshot (M).**

The hot-reload path needs a few safeguards:

- Write atomically, so Turbopack never sees a half-written file.
- Refresh after stub JSON edits.
- Avoid route handlers, which still use the old reload path ([Next.js](https://nextjs.org/blog/next-16-2-turbopack)), and files that also export non-component values.
- Apply the change in the DOM first, so hot reload confirms the change rather than revealing it.

**Variants** fit the founder's requirement R9 (variants are select options in the overlay, not side-by-side prototypes) in two forms:

- **With no model:** token axes such as radius scale, density or accent, set as CSS variables on a subtree and kept only on "keep".
- **Made by the model:** builders running in parallel write 2–4 layouts as branches of one `select` tweak.

Keep to a few axes. Reviewers found Claude Design's knobs buggy and conflicting at launch ([Builder.io](https://www.builder.io/blog/claude-design)).

Several tools should be avoided:

- **stagewise:** its toolbar is deprecated and the code is AGPL ([stagewise](https://github.com/stagewise-io/stagewise)).
- **code-inspector's AI mode:** it spawns a second Claude Code with `bypassPermissions` ([docs](https://inspector.fe-dev.cn/en/guide/feature/ai.html)).
- **Babel inside Turbopack:** it runs on every app file.
- **Onlook-style IDs written into the source files:** they churn the diffs the Ralph loop builds on.

## The Ralph backend already outclasses Lovable's; harden the seam

No hosted builder keeps its backend correct with a contract or with tests the user approved:

- **Lovable** writes and deploys Supabase edge functions itself. At publish it runs a Quick scan (missing or permissive access rules, a dependency audit, MCP exposure) and an on-demand Deep scan. Its docs concede the tools "cannot guarantee complete security" ([Lovable docs](https://docs.lovable.dev/features/security)). No Lovable feature that generates or runs backend tests turned up. A third-party audit of 62 Lovable apps found 63% with critical or high findings; it is unverified ([Medium](https://medium.com/@jacobp96/i-scanned-over-50-lovable-apps-for-security-vulnerabilities-d05b2ad94006)).
- **Replit** names the failure DesignRalph's stubs invite: "Potemkin interfaces" that look finished while the data is mocked. Its answer is an agent that tests its own work in a browser, at a median $0.20 per session ([Replit](https://frontier.replit.com/automated-self-testing/)).
- **GitHub Spec Kit** is the only published method found that matches the founder's requirement R11 (the implementing AI does not write the design tests). Its Article III, "NON-NEGOTIABLE", requires that the user validate and approve the tests and that they fail before any implementation code exists ([Spec Kit](https://github.com/github/spec-kit/blob/main/spec-driven.md)).

DesignRalph's frozen, user-confirmed design tests, with their own data and with owned stubs deleted, are stricter than every hosted builder.

The Ralph loop in `bootstrap/` matches or beats the current state of the art. Geoffrey Huntley's original is a fresh-context bash loop with one item per iteration and tests and types as back-pressure. In it, Ralph writes its own tests and may later "delete, modify or resolve" them ([Huntley](https://ghuntley.com/ralph/)). Anthropic's `ralph-loop` plugin runs inside one session through a Stop hook, and its exact-string completion promise cannot tell done from blocked ([plugin](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/ralph-loop)). Bootstrap goes further on four counts:

- A fresh session for every iteration.
- Separate scripts for done and blocked.
- Separate writers for RED and GREEN, with the RED commit frozen by hash.
- Parallel clones landing on main through a gate.

Its gaps are cheap to close (S each):

- **Narrow back-pressure.** Add `pnpm audit --audit-level=critical`, and a rule that every `server-only` data function calls its access check first. With MySQL there is no row-level security, so this is the analogue of Lovable's scan.
- **Stub fixtures are not checked against their types.** `stub()` returns `structuredClone(value) as T` without validation ([stub.ts](../../../packages/design-kit/src/stub.ts)).
- **No file the loop updates with its own lessons.** Huntley's `AGENT.md` and ralph-orchestrator's memories are examples ([tenets](https://mikeyobrien.github.io/ralph-orchestrator/concepts/tenets)). Bootstrap routes lessons through the retro to a human, which is safer but slower.

The most useful new finding concerns the seam itself. **None of the five backend answers that reached back into 001's frontend was a shape mismatch.** They were an access rule (D49, overturned by D93), cross-origin runtime facts (D54, D62), a test that named its mechanism (D102), and a redirect that would 404 on real data (D7) ([04-decisions](04-decisions-and-questions.md)). zod, tRPC, OpenAPI or MSW would have prevented none of them. MSW cannot mock server actions anyway, and server functions are already typed calls.

What would have prevented them is a **contract pack** locked at the end of the frontend phase:

- Final types.
- One stub per data need, with a note giving the real behaviour, the access rule, every error with its exact copy, and every limit.
- JSON for every state the backend can cause, including `empty`, `null` and `error`, typechecked against the declared type.
- The runtime facts the frontend depends on (origin, ports, environment variables).
- Design tests that describe behaviour without naming the mechanism.
- Direction answers, or "Later".

Next 16's bundled docs back the backend half of this. They recommend a `server-only` data access layer, warn that "schema validation … only checks the _shape_ of the input", and say ownership must be checked from the session ([data-security.md](../../../packages/ui/node_modules/next/dist/docs/01-app/02-guides/data-security.md)).

The user's wait should contain only what the user must judge:

- The UI.
- The state matrix and its copy.
- The access rule.
- The runtime facts.
- The design-test confirmation.
- One batched round of direction questions.

Spec Kit's clarify step is the precedent for that batched round. It asks at most five questions, puts the recommended option first, and accepts with "yes" ([Spec Kit clarify](https://tessl.io/registry/tessl-labs/spec-kit/0.6.4/files/skills/speckit-02-clarify/SKILL.md)). A `[NEEDS CLARIFICATION]` marker keeps dependent slices unlabelled.

The founder's requirement R14 (named decision profiles such as "fast and dirty" or "low tech debt") has no vendor precedent. The closest are Kiro's autonomy modes ([Kiro](https://kiro.dev/docs/specs/)) and Lovable's "block publishing with critical issues" policy. A DesignRalph profile can combine three things: default answers per decision class, which gates run, and whether approving the slices is automatic. It should never decide direction questions.

| Hand-off step | Where | Build | Pros | Cons |
| --- | --- | --- | --- | --- |
| Contract pack at the lock | Chat, end of the frontend phase | S (skill text) | Targets all five of 001's reach-back types | A few more state questions in the states pass |
| Lock lint: notes, typed signatures, error copy, fixture typecheck | `pnpm gate` | S | Catches fixture drift with no new dependency | Needs a generated map from stub ID to type |
| Background paperwork agent: profile-decided grill branches, PRD, slices, issues, a digest that can be overruled | Background | M | Moves about 35 minutes out of the user's wait | Overrule rate must be tracked |
| Generated contract test per stub in the owning slice | Background | S–M | Mechanical, so it keeps R11; catches right shape with wrong copy | Checks shape and copy, not meaning |
| Loop back-pressure: audit, access-check rule, zod on server-action inputs under the "low tech debt" profile | Loop gate | S (audit, rule); M (zod) | A security floor without row-level security | Audit noise; a new dependency |
| Reach-back rule: a slice that changes a field the UI reads blocks, and design reopens | Loop | S | Keeps "frontend essentially done" honest | Some slices block late |

## Parity takes four stages, nearly all free on a subscription

The money side is simple, with one caveat. At API list prices, feature 001's chat cost **$20.03**: $9.89 for the main Opus session, $8.93 for the Sonnet builders and $1.21 for Explore. With the reset attempt the total was $28.34 ([Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing), applied to the usage fields in session `734477d4`).

On the founder's subscription, the marginal cash cost is **$0** until the 5-hour or weekly cap is hit. Running the unmodified CLI on the founder's own login draws on plan limits, including `claude -p`, now that an announced change for Agent SDK and `-p` usage is paused ([Help Center](https://support.claude.com/en/articles/15036540)).

The caveat is the cap, which Anthropic publishes in no tokens or hours. A heavy day of feature chats would cost about $90–100 at API-equivalent prices, against Anthropic's average of about $13 per developer per active day, with 90% of users below $30 ([costs](https://code.claude.com/docs/en/costs)). Whether that fits under Max's weekly Opus limit is unknown. Keeping builders on Sonnet and the main chat at medium effort is what stretches it.

Max and Ultra plans now include $100 and $200 a month in API credits for Console-key use ([Help Center](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans)). That money could fund fast mode or a Morph lane with no extra cash, but whether it covers interactive Claude Code is unsettled.

| Lane, for a feature the size of 001 | API-equivalent cost | Model time | Cash on a subscription |
| --- | --- | --- | --- |
| As measured, builders at `xhigh` | $20.03 | 47.8 min of builder generation | $0 |
| Builders at medium (now active) | ~$18.2 | ~31 min | $0 |
| Plus three builders in parallel | ~$18.2 | ~10–12 min wall | $0 |
| Main agent fills every box | ~$33.5 | ~39 min, one thread | $0, all on the Opus allowance |
| Main agent fills every box, fast mode | ~$63 | ~24 min | ~$63 from usage credits |
| Haiku builders | ~$11.6 | ~22 min | $0; craft risk |
| Fast-apply on top of any lane | adds cents | saves under 3 min | separate API bill |

Reaching parity means closing each row below. The DesignRalph-side numbers are estimates from the earlier proposals ([08](08-proposal-instant-chat.md), [09](09-proposal-delegate-backend.md)) and the new notes (`11`–`16`), not yet measured.

| Lovable capability | DesignRalph now | What parity takes | Build | Cash |
| --- | --- | --- | --- | --- |
| Warm live preview | Warm `next dev`, sub-second hot reload | Nothing; already at parity | – | $0 |
| Builds from the first prompt, asks only when needed | Wireframe, then 27 question rounds | Show then ask, at most one question per box, profile defaults, one batched direction round | S (profile M) | $0 |
| Context injected, parallel tools, no re-reads | Builders read 37–63 files cold | Prompt contract, catalogue and brief in `frontend-builder.md`, briefs per box | S–M | $0 |
| Main agent writes, helpers only read | One builder at a time, main agent idle | Main agent makes small edits; parallel builders own separate files; warm builders with a 1-hour subagent cache | S–M | $0 |
| Select an element into the chat | Alt-click pick with `file:line` | Pick payload v2 with column and call site | S | $0 |
| Inline text edits with no model | None | Parse-and-splice route, stub JSON fallback | M | $0 |
| Live tokens and themes | `tokens.css`, tweaks | Token preview and token-axis variants in the overlay | S–M | $0 |
| Style edits | Tweaks only | CSS Module declaration edits through PostCSS, tokens only | M–L | $0 |
| Errors and console reach the agent | Next's error overlay, Playwright | Health bridge in the overlay | S–M | $0 |
| Draw on the preview | None | Annotation, screenshot, chat | M | vision tokens |
| 49 preinstalled components | 12 primitives, no patterns | 20–30 wrappers, 6–10 screen patterns, scaffolder, adherence lint | M–L | $0 |
| Knowledge files from failures | `ralph-loop-retro` | Retro rules into skills; optional `LESSONS.md` | S | $0 |
| Publish-time security scan | Lint, types, unit, design tests | Audit and access-check rule | S | $0 |

The order follows cost and dependency.

**Stage 0** is all S and all free, and can start now:

- Set the alias to medium, and give Explore an explicit effort.
- Run builders in parallel, each owning separate files.
- Set `subagentPromptCacheTtl: 1h`.
- Show, then ask, with one batched direction round.
- Brief each builder on its own box.
- Add the prompt contract.
- Write the decision log once per box.

The earlier estimate for this stage is a frontend of about **20 minutes** instead of 63.8. That is an estimate to verify on the next feature, not a promise.

**Stage 1** builds the editor:

- The main agent makes small edits in steps that hot-reload as they land.
- Stamp and pick payload v2.
- The health bridge.
- Token preview and variants.
- Text edits with no model.

The targets are tens of seconds for an edit by the agent and about a second for an overlay edit.

**Stage 2** adds the opinions: the design brief and catalogue, screen patterns, the scaffolder and the adherence lint. Measure it with the spike protocol above.

**Stage 3** hardens the seam: the contract pack, the lock lint, the background paperwork agent, generated contract tests and the loop's extra gates. It aims to cut the user's wait after the frontend from 38.7 to about 3 minutes. That figure is also an estimate.

**Later:** CSS declaration write-back, annotations, the isolated component route, the shadcn-format registry, and Dyad's CLI recipe when the Phase 1 chat transport is built.

Several gaps limit confidence in these estimates:

- Lovable's real per-edit latency is unknown.
- How to hook Turbopack's "update applied" event from client code is unverified.
- Whether dev CSS Module class names map reliably back to their source rules is unverified.
- Whether the shadcn CLI handles `.module.css` is unverified.
- Plan caps in tokens or hours are unpublished.
- None of the targets above has been measured in this repo.

## Conclusion

Lovable parity looks like a gap DesignRalph must close upward, but it is mostly one it must close by subtraction. DesignRalph is already ahead where Lovable spent its infrastructure money, on a warm real-app preview, and where Lovable is weakest, on backend correctness: user-confirmed tests against hash-frozen RED commits beat a publish-time scan. It is behind only in how many model tokens and questions each change costs. Lovable's own history points the same way: it deleted agent code, narrowed the stack, wrote knowledge files from failures, and taught models to trust their context. The cheapest path to parity is fewer choices, fewer reads, fewer questions and fewer model calls, not more machinery.

Two implications follow. First, the founder's stack choice is an asset for no-model editing. CSS custom properties preview natively, and no vendor writes edits back to CSS Modules, so the overlay can do what Tailwind builders need a browser-side class generator for. Second, the next feature chat is the experiment that decides how much of stages 2 and 3 matters. With effort fixed and builders parallel and warm, its transcripts will show whether the remaining minutes are decisions (patterns fix them), questions (profiles fix them) or the seam (the contract pack fixes it). That evidence, not further research, should set the order of what comes next.
