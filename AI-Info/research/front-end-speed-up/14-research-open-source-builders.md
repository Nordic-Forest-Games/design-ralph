# Open-source Lovable-like builders as sources for DesignRalph: fork, embed, borrow or build

Researched 2026-11-04. Repo metadata (license, stars, last commit, releases) was pulled from the GitHub REST API that day. Code facts come from reading files in each repo over raw.githubusercontent.com: nothing was cloned or run. "Prior research" means `AI-Info/research/front-end-speed-up/06-research-other-builders.md` (same day). The DesignRalph facts it is compared against come from `AI-Info/founder-vision.md`, `AI-Info/implementation-plans/harness-build-plan.md` and `packages/design-kit/src/`.

## Survey and verification: URL, license, stars, last commit, maintainer status (incl. 2026 entrants and v0 Platform API)

### Takeaway
Dyad is the only builder that is large, very active, and close to DesignRalph's engine model. It ships weekly and runs the official `claude` CLI on the user's own subscription. But it is an Electron desktop app, and its most valuable parts (agent mode, visual editing, Turbo Edits) are under the Functional Source License. Onlook has wound down its open-source editor. Srcbook removed its app builder. open-lovable, fragments and LlamaCoder are demos. Chef is tied to Convex. OpenHands has become "Agent Canvas", a control center for agents, not an app builder. The largest 2026 entrant, OpenDesign (about 106k stars in 6 months), is a Claude Design clone that renders HTML prototypes, not the real app.

### Cited Findings

**Verified metadata (GitHub API, 2026-11-04)**

| Project | License | Stars | Last commit on default branch | Latest release | Maintainer status |
|---|---|---|---|---|---|
| [Dyad](https://github.com/dyad-sh/dyad) | Apache-2.0 outside `src/pro/`; `src/pro/` is FSL-1.1-ALv2 ([LICENSE](https://github.com/dyad-sh/dyad/blob/main/LICENSE), [src/pro/LICENSE](https://github.com/dyad-sh/dyad/blob/main/src/pro/LICENSE)) | 22,181 | 2026-11-03 ("fix: queue prompts during undo and codebase restore (#4940)") | v1.22.0, 2026-11-02 | Very active: v1.18.0 (Oct 5) → v1.22.0 (Nov 2), a stable release about weekly plus betas ([releases](https://github.com/dyad-sh/dyad/releases)). Copyright "Dyad Tech, Inc." ([src/pro/LICENSE](https://github.com/dyad-sh/dyad/blob/main/src/pro/LICENSE)) |
| [bolt.diy](https://github.com/stackblitz-labs/bolt.diy) | MIT; uses the WebContainers API, "which has specific commercial licensing terms for enterprise deployment" ([README](https://github.com/stackblitz-labs/bolt.diy/blob/main/README.md)) | 20,030 | 2026-10-14 (changelog merge from `blueberry-llm`) | v1.0.1, 2026-10-12. Previous: v1.0.0, 2025-05-12 ([releases](https://github.com/stackblitz-labs/bolt.diy/releases)) | Community-run. The starter templates now point at the `blueberry-llm` org ([constants.ts](https://github.com/stackblitz-labs/bolt.diy/blob/main/app/utils/constants.ts)). 17 months between v1.0.0 and v1.0.1 |
| [open-lovable](https://github.com/firecrawl/open-lovable) | MIT | 28,856 | 2026-10-09 ("bump next 15.5.27") | none | "An example app made by the Firecrawl team"; points users to Lovable.dev for a complete solution ([README](https://github.com/firecrawl/open-lovable/blob/main/README.md)). Recent commits are dependency bumps |
| [Onlook](https://github.com/onlook-dev/onlook) | Apache-2.0 | 27,114 | 2026-07-22 (IDOR security fix). Before that: README edits Jun–Jul 2026, website copy Feb 2026, CVE fixes Dec 2025 ([commits](https://github.com/onlook-dev/onlook/commits/main)) | v0.2.32, 2025-07-17 | Winding down. The README now says "This is the open-source visual editor that started Onlook (Next.js + Tailwind). The hosted product we're building next … is in early access via the waitlist" ([README](https://github.com/onlook-dev/onlook/blob/main/README.md)) |
| [Chef](https://github.com/convex/chef) (`get-convex/chef` now redirects to `convex/chef`) | Apache-2.0 | 4,598 | pushed 2026-10-28 | none | Led by the Convex team. "Provided as-is, using an authentication configuration specific to Convex's internal control plane". A fork of bolt.diy's `stable` branch ([README](https://github.com/convex/chef/blob/main/README.md)) |
| [OpenHands](https://github.com/OpenHands/OpenHands) | MIT ([LICENSE](https://github.com/OpenHands/OpenHands/blob/main/LICENSE)) | 92,636 | 2026-11-04 | v1.35.0, 2026-11-03 | Very active. The repo is now branded "Agent Canvas: the self-hosted developer control center for coding agents and automations" ([README](https://github.com/OpenHands/OpenHands/blob/main/README.md)) |
| [e2b fragments](https://github.com/e2b-dev/fragments) | Apache-2.0 | 6,409 | 2026-10-13 (bump e2b SDKs) | none | E2B's template/demo app ([README](https://github.com/e2b-dev/fragments/blob/main/README.md)) |
| [LlamaCoder](https://github.com/Nutlope/llamacoder) | MIT | 7,158 | 2026-10-22 ("Harden API routes: rate limiting…") | none | Together AI demo: "generate small apps with one prompt" ([README](https://github.com/Nutlope/llamacoder/blob/main/README.md)) |
| [Srcbook](https://github.com/srcbookdev/srcbook) | Apache-2.0 | 3,436 | 2026-07-30 | none | "Srcbook is not under active development" ([README](https://github.com/srcbookdev/srcbook/blob/main/README.md)). Commit `c7a52cc` "removed the app-builder" ([task 0008, 2026-07-29](https://github.com/srcbookdev/srcbook/blob/main/tasks/0008-cleanup-app-builder-remnants.md)) |
| [vercel/v0-sdk](https://github.com/vercel/v0-sdk) | Apache-2.0 ([LICENSE](https://github.com/vercel/v0-sdk/blob/main/LICENSE); the API reports NOASSERTION) | 517 | 2026-11-02 | v3.0.13, 2026-11-02 | Active, Vercel. The install docs use `v0@canary` ([README](https://github.com/vercel/v0-sdk/blob/main/README.md)) |

**2026 entrants and other open-source names**
- **OpenDesign** ([nexu-io/open-design](https://github.com/nexu-io/open-design)): Apache-2.0, 105,883 stars. Created 2026-04-28, pushed 2026-11-04 (GitHub API). It calls itself "the 1st collaborative AI design agent workspace" and sells paid "OpenDesign Go" credits around a "100K GitHub stars" promotion ([README](https://github.com/nexu-io/open-design/blob/main/README.md)).
- **Claudable** ([anymorph-ai/Claudable](https://github.com/anymorph-ai/Claudable); the README badges still say `opactorai/Claudable`): MIT, 4,057 stars, last push 2026-04-11. It is "a Next.js-based web app builder that combines Claude Code's … agent capabilities with Lovable's simple and intuitive app building experience" ([README](https://github.com/anymorph-ai/Claudable/blob/main/README.md)).
- Smaller projects, from GitHub search on 2026-11-04 (not inspected further):
  - [tinykit](https://github.com/tinykit-studio/tinykit): MIT, 527 stars, pushed 2026-10-30. "Self-hosted Lovable/v0 alternative. Realtime database & storage included".
  - [HeyPuter/builder](https://github.com/HeyPuter/builder): Apache-2.0, 327 stars, pushed 2026-11-04.
  - [micracode](https://github.com/Jamessdevops/micracode): MIT, 295 stars, pushed 2026-09-06.
  - [totalumlabs/ai-app-builder-open](https://github.com/totalumlabs/ai-app-builder-open): MIT, 96 stars, pushed 2026-10-12. "prompt into a full-stack Next.js web app".
  - [libra](https://github.com/nextify-limited/libra): AGPL-3.0, 1,702 stars, last push 2025-09-24, so stale.
- 2026 roundups name Dyad and bolt.diy as the main open-source candidates. They describe open-lovable as narrow ("clones existing websites into React apps"), and also list Creable, Claudable, Dewhale and vue0. These are vendor-written lists ([totalum.app](https://www.totalum.app/blog/open-source-lovable-alternative-2026), [pickyourtech](https://www.pickyourtech.com/alternatives/lovable), [rapidevelopers](https://www.rapidevelopers.com/blog/best-free-lovable-alternatives)).

**v0 Platform API / SDK (hosted component option)**
- **Endpoints:** base URL `https://api.v0.dev`, with Projects (`/v1/projects`), Chats (`POST /v1/chats`, `/v1/chats/:id/messages`) and Deployments (SDK `v0.deployments.create`). Projects can be "Imported from GitHub repositories", and `chats.init()` starts a chat from existing files ([v0 Platform API docs](https://v0.app/docs/api/platform)).
- **Quotas:** 10,000 API requests/day, 1,000 chat messages/day, 100 deployments/day, 50 GitHub imports/day, 1,000 files per chat, 3 MB per file ([v0 Platform API docs](https://v0.app/docs/api/platform)).
- **SDK:** it returns a hosted preview URL through `v0.chats.getPreview`. `v0/browser` exports `createDesignModeBridge` "for customer-owned frontends that embed v0 previews" (selection/layer state, Apply callbacks, screenshots) ([v0-sdk README](https://github.com/vercel/v0-sdk/blob/main/README.md)).
- **Pricing:** Plus is $30/user/month with $30 of credits. Tokens are priced per model: v0 Mini $0.20/$1.20 per M input/output tokens, v0 Pro $2/$10, v0 Max $5/$25, v0 Max Fast $10/$50. The pricing page says nothing about API access ([v0 pricing](https://v0.app/pricing)).

### Inferences
- Dyad is the only project with both momentum and an engine model close to DesignRalph's. Onlook's star count overstates its health: the open-source code is a frozen predecessor of a closed hosted product.
- OpenDesign's growth (about 106k stars in about 6 months, alongside a paid-credits promotion) is unusual. Treat the star count as marketing signal, not proof of adoption.
- v0 is a hosted, metered code generator. It cannot run on the founder's Claude or ChatGPT subscriptions (R5), and it previews on Vercel infrastructure, not on the project's own running app with its local MySQL (R8).

### Gaps
- I could not confirm who maintains bolt.diy today (the `blueberry-llm` org's relation to StackBlitz). The GitHub API rate limit (60/h unauthenticated) was used up before I could pull contributor lists.
- Stars and last-push dates for HeyPuter/builder, micracode, totalumlabs and libra come from GitHub search results; their code was not read.
- The v0 docs page does not say which plan includes Platform API access, or whether the API is still beta.

## How each builder works: stack, preview, edit application, engines (Claude Code / Agent SDK / subscription), Next.js + real DB, multi-project, visual editing, backend correctness

### Takeaway
- **Engine:** only Dyad runs the official, unmodified `claude` CLI on the user's own subscription login, which is the path Anthropic's current terms explicitly allow and the one DesignRalph's plan already chose. Claudable and OpenHands reach Claude through the Agent SDK. Everything else uses API keys.
- **Backend:** none of them pairs Next.js with a server-side MySQL. The backends offered are Supabase, Neon Postgres or Convex.
- **Visual editing:** all of it assumes Tailwind (Dyad, Onlook) and none fits CSS Modules on tokens.
- **Backend correctness:** none has more than "run the build, typecheck and tests as agent tools". Nothing resembles design tests written before the code plus a test-driven loop.

### Cited Findings

**Dyad**
- **Stack:** an Electron 40 desktop app built with Vite, using the Vercel AI SDK (`ai` ^6.0.202) and about 10 `@ai-sdk/*` providers ([package.json](https://github.com/dyad-sh/dyad/blob/main/package.json)). The README pitches it as "Local", "Bring your own keys" and "Cross-platform … Mac or Windows" ([README](https://github.com/dyad-sh/dyad/blob/main/README.md)).
- **Preview:** three runtime modes: "Local (default)", "Docker (experimental)" and "Cloud Sandbox (Pro)" ([RuntimeModeSelector.tsx](https://github.com/dyad-sh/dyad/blob/main/src/components/RuntimeModeSelector.tsx)).
  - The cloud mode uses the Vercel Sandbox SDK. It proxies the sandbox URL "through local server (reuse `start_proxy_server.ts`) for script injection (component selector, visual editing, console capture)".
  - Cloud mode auto-hibernates after 15 min and allows 1 concurrent sandbox per user in v1. Its planning doc lists "Server-side rendering or backend API routes in sandbox" as out of scope ([plans/cloud-sandboxes.md](https://github.com/dyad-sh/dyad/blob/main/plans/cloud-sandboxes.md), dated 2026-02-12).
- **Applying edits:**
  - Build mode still uses XML tags in the reply. `<dyad-write>` (whole file) appears 29 times in the prompt, alongside `<dyad-edit>`, `<dyad-rename>`, `<dyad-delete>`, `<dyad-add-dependency>` and `<dyad-command>` ([system_prompt.ts](https://github.com/dyad-sh/dyad/blob/main/src/prompts/system_prompt.ts)).
  - Agent mode ("local agent") uses tool calls instead: `write_file`, `search_replace`, `run_build`, `run_type_checks`, `run_tests`, `execute_sql`, `git`, `generate_test_assertions` and more. All of them live under FSL `src/pro/` ([tools dir](https://github.com/dyad-sh/dyad/tree/main/src/pro/main/ipc/handlers/local_agent/tools)). Turbo Edits v2 is also FSL ([turbo_edits_v2_prompt.ts](https://github.com/dyad-sh/dyad/blob/main/src/pro/main/prompts/turbo_edits_v2_prompt.ts)).
- **Claude Code engine:** verified in the code; it sits behind the `enableClaudeCodeSubscription` experiment.
  - The UI text says: "Use the official local Claude Code CLI with your Claude subscription. Agent mode with Dyad Pro also uses Dyad credits" ([ClaudeCodeSubscriptionExperimentSwitch.tsx](https://github.com/dyad-sh/dyad/blob/main/src/components/ClaudeCodeSubscriptionExperimentSwitch.tsx)).
  - It spawns `claude` with `-p --restricted --disable-slash-commands --strict-mcp-config --mcp-config <file> --settings {disableAllHooks…} --tools "" --permission-mode manual --model <m> (--resume|--session-id) <id> --input-format stream-json --output-format stream-json --verbose --include-partial-messages`.
  - It requires "Claude Code 2.1.259 or later" and checks `claude auth status` for `authMethod === "claude.ai"`. The UI says "Dyad never collects subscription credentials". All of this is in [src/ipc/services/claude_code/runtime.ts](https://github.com/dyad-sh/dyad/blob/main/src/ipc/services/claude_code/runtime.ts), which is Apache-2.0 because it sits outside `src/pro`.
  - The architecture doc says: "Claude Code owns reasoning and conversation; Dyad owns tools, permissions, presentation". The CLI starts with an empty native tool set, and Dyad's tools reach it through a host-owned MCP bridge. Sessions are fingerprinted by "app path, instructions, and tool schemas". Plan acceptance is bound to "the exact displayed version" ([docs/claude-code-shared-runtime.md](https://github.com/dyad-sh/dyad/blob/main/docs/claude-code-shared-runtime.md)).
- **ChatGPT subscription:** Dyad runs its own PKCE OAuth flow and calls the Codex Responses endpoint directly: "a transport for Dyad's existing agent, not the Codex CLI's agent loop" ([docs/codex-subscription.md](https://github.com/dyad-sh/dyad/blob/main/docs/codex-subscription.md)).
- **Next.js:** an official Next.js template (Next.js + shadcn + Tailwind) ([templates.ts](https://github.com/dyad-sh/dyad/blob/main/src/shared/templates.ts)) pins `next` 15.5.28. It tags components with a webpack loader added in `next.config.ts` → `webpack()` ([nextjs-template](https://github.com/dyad-sh/nextjs-template/blob/main/next.config.ts)). The loader adds `data-dyad-id="path:line:column"` and `data-dyad-name` in development only ([tagger README](https://github.com/dyad-sh/dyad/blob/main/packages/@dyad-sh/nextjs-webpack-component-tagger/README.md)). The default template is React + Vite ([templates.ts](https://github.com/dyad-sh/dyad/blob/main/src/shared/templates.ts)).
- **Database:** Supabase and Neon Postgres. A Feb 2026 plan made Neon "first-class" for Next.js, with `execute_sql` and schema tools ([plans/neondb-integration.md](https://github.com/dyad-sh/dyad/blob/main/plans/neondb-integration.md)). v1.22.0 reverted Neon as the default: "restore Supabase as the default database provider" ([releases](https://github.com/dyad-sh/dyad/releases)). No MySQL path showed up in the 1,792 source paths I scanned (tree listing).
- **Multi-project and visual editing:** many apps, a custom apps folder, and import of existing apps (`CustomAppsFolderSelector.tsx`, `ImportAppDialog.tsx` in [src/components](https://github.com/dyad-sh/dyad/tree/main/src/components)). The visual editing write-back parses JSX with Babel + recast and applies `classes`/`prefixes` (Tailwind) and text changes. It lives in FSL code ([visual_editing_utils.ts](https://github.com/dyad-sh/dyad/blob/main/src/pro/main/utils/visual_editing_utils.ts)).
- **FSL terms:** Permitted Purpose is "any purpose other than a Competing Use". Competing Use means "making the Software available to others in a commercial product or service that … offers the same or substantially similar functionality". "Internal use" is explicitly permitted ([src/pro/LICENSE](https://github.com/dyad-sh/dyad/blob/main/src/pro/LICENSE)).

**bolt.diy and Chef**
- **bolt.diy runtime:** WebContainers run Node in the browser. The UI can be hosted with Docker compose or as an Electron app ([README](https://github.com/stackblitz-labs/bolt.diy/blob/main/README.md)).
- **bolt.diy edits:** the model writes whole files in `<boltAction type="file|shell|start|supabase">` blocks. The `supabase` action supports `migration|query` ([message-parser.ts](https://github.com/stackblitz-labs/bolt.diy/blob/main/app/lib/runtime/message-parser.ts)).
- **bolt.diy providers:** 23 providers, including `anthropic.ts`, but no Claude Code or CLI provider ([providers dir](https://github.com/stackblitz-labs/bolt.diy/tree/main/app/lib/modules/llm/providers)).
- **bolt.diy projects:** history is kept in the browser's IndexedDB (`indexedDB.open('boltHistory', 2)`) ([db.ts](https://github.com/stackblitz-labs/bolt.diy/blob/main/app/lib/persistence/db.ts)). There is a "NextJS Shadcn" starter ([constants.ts](https://github.com/stackblitz-labs/bolt.diy/blob/main/app/utils/constants.ts)).
- **Chef:** a Convex-only backend inside a WebContainer, with agent tools `deploy`, `edit`, `view`, `npmInstall` and `lookupDocs` ([chef-agent/tools](https://github.com/convex/chef/tree/main/chef-agent/tools)). The prompt makes the model loop "[Deploy the app and get type errors] … [Deploy the app successfully]". The deploy tool pushes `convex/` and then starts Vite ([outputInstructions.ts](https://github.com/convex/chef/blob/main/chef-agent/prompts/outputInstructions.ts)).

**Onlook**
- **Scope:** Next.js + Tailwind only. "Support non-NextJS projects" and "Support non-Tailwind projects" are both still unchecked ([README](https://github.com/onlook-dev/onlook/blob/main/README.md)).
- **Sandboxes:** a CodeSandbox provider and a `nodefs` provider ([code-provider](https://github.com/onlook-dev/onlook/tree/main/packages/code-provider/src/providers)).
- **Edits:** search/replace tools ([search-replace-edit.ts](https://github.com/onlook-dev/onlook/blob/main/packages/ai/src/tools/classes/search-replace-edit.ts)) and fast-apply through Morph (`morph-v3-large`) or Relace ([apply/client.ts](https://github.com/onlook-dev/onlook/blob/main/packages/ai/src/apply/client.ts)).
- **Visual editing:**
  - A preload script in the iframe exposes DOM, style, text, move, insert and remove APIs ([preload/script/api](https://github.com/onlook-dev/onlook/tree/main/apps/web/preload/script/api)).
  - Elements are identified by a `data-oid` JSX attribute that is added through the AST ([parser/src/ids.ts](https://github.com/onlook-dev/onlook/blob/main/packages/parser/src/ids.ts), [constants/editor.ts](https://github.com/onlook-dev/onlook/blob/main/packages/constants/src/editor.ts)).
  - AST write-back modules exist for style, move, insert, remove, group and image ([parser/src/code-edit](https://github.com/onlook-dev/onlook/tree/main/packages/parser/src/code-edit)).
- **Claude Code "support":** a marketing page only, "Claude Code for Designers: Add a Visual Canvas…" with "Coming Soon: Onlook MCP for Claude Code" ([workflows/claude-code/page.tsx](https://github.com/onlook-dev/onlook/blob/main/apps/web/client/src/app/workflows/claude-code/page.tsx)). There is no engine integration.

**open-lovable, fragments, LlamaCoder**
- **open-lovable:**
  - The host app is Next.js 15.5.27 ([package.json](https://github.com/firecrawl/open-lovable/blob/main/package.json)). The app it generates is a Vite React app in a Vercel Sandbox (`runtime: 'node22'`, `ports: [5173]`, `timeout: 300000`) or in E2B ([vercel-provider.ts](https://github.com/firecrawl/open-lovable/blob/main/lib/sandbox/providers/vercel-provider.ts)).
  - The model writes whole files as `<file path="…">`. When the request is an edit and `MORPH_API_KEY` is set, it uses Morph Fast Apply instead ([apply-ai-code-stream/route.ts](https://github.com/firecrawl/open-lovable/blob/main/app/api/apply-ai-code-stream/route.ts)).
  - It needs a Firecrawl key and works with API keys only ([README](https://github.com/firecrawl/open-lovable/blob/main/README.md)).
- **fragments:**
  - The host runs on Next.js 14. Each generation is one structured fragment: template, dependencies, port and `file_path`/code ([schema.ts](https://github.com/e2b-dev/fragments/blob/main/lib/schema.ts)).
  - Its `nextjs-developer` E2B template runs `create-next-app@14.2.33 … --no-app` (pages router) with shadcn and starts `npx next --turbo` ([template.ts](https://github.com/e2b-dev/fragments/blob/main/sandbox-templates/nextjs-developer/template.ts)).
  - It now ships a Morph apply route ([morph-chat](https://github.com/e2b-dev/fragments/blob/main/app/api/morph-chat/route.ts)).
- **LlamaCoder:** one file per app, rendered by esbuild-wasm + esm.sh in a sandboxed iframe, with Llama on Together AI. Neon Postgres stores only the tool's own data ([README](https://github.com/Nutlope/llamacoder/blob/main/README.md)).

**OpenHands Agent Canvas, OpenDesign, Claudable**
- **OpenHands Agent Canvas:** runs "OpenHands, Claude Code, Codex, Gemini, Pi, OpenCode, or any ACP-compatible agent across local, remote, and cloud backends", including multiple Docker sandboxes and scheduled or webhook "automations" ([README](https://github.com/OpenHands/OpenHands/blob/main/README.md)).
  - Claude Code runs as `npx -y @agentclientprotocol/claude-agent-acp`. Its auth reuses "A Claude Code login (Pro/Max) … `~/.claude/.credentials.json` on Linux", or an `ANTHROPIC_API_KEY` ([docs/ACP_AGENTS.md](https://github.com/OpenHands/OpenHands/blob/main/docs/ACP_AGENTS.md)).
  - That adapter depends on `@anthropic-ai/claude-agent-sdk` 0.3.318 ([claude-agent-acp package.json](https://github.com/agentclientprotocol/claude-agent-acp/blob/main/package.json)).
  - I found no app preview or visual editing in the README.
- **OpenDesign:** "Single-page HTML artifacts that read your `DESIGN.md` and render in a sandboxed iframe". Live dashboards use a tweaks panel: "The agent emits a manifest, and the iframe re-renders without a reload" ([README](https://github.com/nexu-io/open-design/blob/main/README.md)).
  - Coding agents connect through "skills, CLI, and MCP" (`od mcp install claude`) or through native runtime adapters in `apps/daemon/src/runtimes/defs/`, with the contract in `docs/agent-adapters.md`. A BYOK proxy is the fallback ([README](https://github.com/nexu-io/open-design/blob/main/README.md)).
- **Claudable:** Next.js ^15.5.6 + Electron + Prisma. It drives Claude through `@anthropic-ai/claude-agent-sdk` ^0.2.68 ([package.json](https://github.com/anymorph-ai/Claudable/blob/main/package.json)). It also supports the Codex CLI, Cursor CLI, Qwen Code and GLM, uses Supabase for the database and Vercel for deploys, and says "There is no additional subscription cost" ([README](https://github.com/anymorph-ai/Claudable/blob/main/README.md)).

**Subscription terms that decide which engine paths are usable (current Anthropic page)**
- Hosting the CLI is allowed under conditions: "preinstalling or running Claude Code in your products or services … requires agreeing to our Commercial Terms". Also: "The Claude Code binary must not be modified" and "Each end user must authenticate with their own … Claude subscription plan credentials" ([Claude Code legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)).
- The Agent SDK is not: "Developers building products … including those using the Agent SDK, should use API key authentication … Anthropic does not permit third-party developers to offer Claude.ai login into their own applications". But the page "does not … prevent an end user from signing in to the unmodified Claude Code binary with their own Claude subscription, including where a platform hosts Claude Code" ([same page](https://code.claude.com/docs/en/legal-and-compliance)).
- Background: in Feb 2026 Anthropic clarified that third-party harnesses may not use Claude subscriptions. Reports name OpenCode, Cline, RooCode and OpenClaw as affected ([The Register, 2026-02-20](https://www.theregister.com/2026/02/20/anthropic_clarifies_ban_third_party_claude_access), [falcao.org](https://falcao.org/posts/anthropic-claude-access-crackdown-ecosystem-fallout/)).

**Corrections and extensions to prior research (06)**
- **Dyad, outdated:** 06 has it as "Local Vite preview in an iframe; whole files via `<dyad-write>`". Dyad now also has a Next.js template, Docker and Vercel Cloud Sandbox runtimes, a tool-calling Agent mode with `search_replace`, typecheck and test tools, and a Claude Code CLI engine ([RuntimeModeSelector.tsx](https://github.com/dyad-sh/dyad/blob/main/src/components/RuntimeModeSelector.tsx), [tools dir](https://github.com/dyad-sh/dyad/tree/main/src/pro/main/ipc/handlers/local_agent/tools), [runtime.ts](https://github.com/dyad-sh/dyad/blob/main/src/ipc/services/claude_code/runtime.ts)).
- **Dyad, licensing:** 06 did not mention that Turbo Edits, Select Component's write-back and the agent tools are FSL, not Apache ([README License](https://github.com/dyad-sh/dyad/blob/main/README.md)).
- **bolt.diy, confirmed:** 06's links to the parser and runner are correct (`app/lib/runtime/message-parser.ts` and `action-runner.ts` exist), and bolt.diy is still MIT and whole-file ([message-parser.ts](https://github.com/stackblitz-labs/bolt.diy/blob/main/app/lib/runtime/message-parser.ts)).
- **fragments:** "each edit regenerates and reruns" still holds, since one fragment carries one file ([schema.ts](https://github.com/e2b-dev/fragments/blob/main/lib/schema.ts)). It now also has a Morph apply route ([morph-chat](https://github.com/e2b-dev/fragments/blob/main/app/api/morph-chat/route.ts)).
- **Plan, confirmed:** the plan's line "Agent SDK only on the API-key lane; subscription only through the official claude CLI" matches the current Anthropic page ([legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)). The page adds that hosting the unmodified CLI on a platform, with each user signing in to their own subscription, is allowed under the Commercial Terms.

### Inferences
- **Engine:** Dyad's Claude Code integration is close to DesignRalph's planned chat transport (`claude -p --input-format stream-json` per chat). Dyad goes further by turning off native tools and routing every tool through its own MCP server, which keeps control of permissions and the UI.
  - DesignRalph wants Claude Code's native Edit/Bash in the preview container, so the useful part to copy is the flag set and the session/resume handling, not the empty tool set.
  - Claudable and OpenHands both reach Claude through the Agent SDK. Using a Pro/Max login through them falls in the category Anthropic says developers must not offer, so they are poor engine models for R5.
- **Next.js 16:** Dyad's Next.js tagger is a webpack loader on Next 15.5. Next 16 runs `next dev` on Turbopack by default (per the CLAUDE.md note on Next 16.4), so the loader would not apply as written. DesignRalph's `jsx-dev-runtime`-based `data-src` stamping (`packages/design-kit/src/jsx-dev-runtime.ts`) already avoids this problem.
- **Fit gaps:** every builder's visual editing writes Tailwind classes, so none fits CSS Modules on tokens. None runs MySQL server-side. None separates stub data from test data or has a design-test → RED → GREEN loop (R11, R17, R18). The closest thing to backend correctness is Chef's "deploy until types pass" and Dyad's run_type_checks/run_tests tools.

### Gaps
- I did not read Dyad's `src/ipc/utils/start_proxy_server.ts`, `preview_cookie_isolation.ts` or `preview_origin.ts`; I only confirmed they exist and are outside `src/pro`. Their exact behavior is unverified.
- Not verified:
  - Whether Onlook writes `data-oid` into the user's source files on disk or only into an in-memory AST.
  - Whether bolt.diy's WebContainer can run `next dev` for its Next.js starter (WebContainer limits on Next were not checked).
  - Which framework bolt.diy itself is built on.
- No public statement from Dyad announcing the Claude Code subscription experiment turned up. The evidence is code only, so whether it has shipped to users is unknown.
- Whether Dyad's Docker runtime could serve a browser-based multi-user deployment is unknown. The remote-transport work in `plans/prompts/wave_4/pr_b3_remote_transport.md` covers Electron IPC between windows, not a web server mode ([pr_b3_remote_transport.md](https://github.com/dyad-sh/dyad/blob/main/plans/prompts/wave_4/pr_b3_remote_transport.md)).

## Measured or reported speeds (time to first preview, time per edit)

### Takeaway
There are no independent, like-for-like timings for any open-source builder. The figures are vendor claims or sandbox-provider numbers. They are measured in seconds for a sandbox to start and do not cover how long the model takes per edit. Model time is where DesignRalph's minutes went (prior research: a 17.3 min first box against sub-second HMR), so these numbers barely bear on DesignRalph's bottleneck.

### Cited Findings
- I found no 2026 head-to-head speed test covering bolt.diy, Dyad and Lovable. Dyad's own comparison page claims better performance because it runs Node locally ([Dyad vs bolt.diy, vendor](https://www.dyad.sh/docs/comparison/bolt-diy)).
- **Vercel Sandbox** (used by open-lovable and Dyad Cloud): starting from a snapshot took 2.31 s, against 10.24 s for a cold dependency install ([Vercel KB](https://examples.vercel.com/kb/guide/how-to-use-snapshots-for-faster-sandbox-startup)). Vercel otherwise says only "milliseconds" ([techplained](https://www.techplained.com/best-ai-agent-sandboxes)).
- **E2B:** third-party pages quote ~150 ms cold start. One comparison says E2B does not publish a fresh cold-start figure, only about 1 s to resume ([techplained](https://www.techplained.com/best-ai-agent-sandboxes)). Prior research's ~150 ms comes from a 2024 interview and is still unverified for 2026.
- **open-lovable:** sandboxes time out after 5 min (`timeout: 300000`) ([vercel-provider.ts](https://github.com/firecrawl/open-lovable/blob/main/lib/sandbox/providers/vercel-provider.ts)).
- **Dyad Cloud Sandbox (plan):** hibernates after 15 min idle and allows 1 sandbox per user. "Warm sandbox pools for faster cold-start" are listed as follow-up work ([plans/cloud-sandboxes.md](https://github.com/dyad-sh/dyad/blob/main/plans/cloud-sandboxes.md)).
- **Carried over from prior research (06), not re-verified today:**
  - bolt: snapshot restore takes "hundreds of ms", HMR "tens of ms", and some boots over 30 s.
  - Dyad Turbo Edits are "up to 50% faster" (v0.6.0, an older vendor note).
  - Relace: ~900 ms per file at 4,300 tok/s.
  - Morph: 10,500 tok/s (vendor).

### Inferences
- **Speed is not the gap:** DesignRalph already has a warm `next dev` inside the preview container, which is equal to or faster than any sandbox above. The open-source builders offer no speed technique the prior research had not already listed: a fast-apply model, whole-file streaming, and no-model visual edits.
- **Implication for each option:** forking or embedding would not cut the 17–27 min per-box times by itself. Those come from model effort, cold builders and asking before showing (prior research).

### Gaps
- No measured time-to-first-preview or time-per-edit exists for Dyad, bolt.diy, Onlook, Claudable or OpenDesign. Running the same prompt in each would be the only way to get one.
- A third-party "Bolt ~30 s vs Lovable 60 s generation" figure appeared in search snippets without a method or a clear source, so it is excluded.

## Strategic options for DesignRalph: fork, run beside, borrow, or build own

### Takeaway
Recommendation: keep building DesignRalph's own harness (option 4) and borrow a short list of permissively licensed pieces (option 3), mainly Dyad's Apache-2.0 Claude Code CLI runtime recipe and Onlook's Apache-2.0 iframe-editing and AST write-back code as a reference for no-model overlay edits. No builder is a good fork base:
- **Dyad:** a desktop app with FSL-licensed core features, built on Tailwind and Supabase/Neon.
- **bolt.diy and Chef:** run in the browser on WebContainers, with Supabase or Convex.
- **Onlook:** Tailwind-only and no longer developed.

Running one beside the harness would split R4 and R7's "one product, one chat" in two, while still not giving stubs, tweaks or design tests.

### Cited Findings
- **Founder requirements that filter the options** ([founder-vision.md](../../../AI-Info/founder-vision.md)):
  - R1: "Runs as a Docker service, deployable locally or on a remote server".
  - Settled: "Not a Mac app".
  - R5: Claude Code or Pi on existing subscriptions.
  - R8: the real app at the latest main, with stub JSON shown as an overlay.
  - R11: design tests that the implementing AI does not write.
  - R16: slices in MySQL.
- **Settled stack** ([harness-build-plan.md](../../../AI-Info/implementation-plans/harness-build-plan.md)): "Plain CSS: a CSS Module per component … No Tailwind or shadcn", Next.js + MySQL, and "One long-lived `claude -p --input-format stream-json` process per chat".
- **What the design kit already has:** `jsx-dev-runtime.ts`, `overlay.tsx`, `pick.ts`, `tweaks.tsx`, `tweaks-file.ts`, `stub.ts`, `stub-states.ts` and `stubbed.tsx` (`packages/design-kit/src/`, local repo). That covers `data-src` stamping, click-to-select, tweaks and stubs.
- **Dyad:**
  - Electron desktop app ([package.json](https://github.com/dyad-sh/dyad/blob/main/package.json)).
  - Agent mode, Turbo Edits and visual editing are FSL, and "Competing Use" excludes offering "substantially similar functionality" commercially ([src/pro/LICENSE](https://github.com/dyad-sh/dyad/blob/main/src/pro/LICENSE)).
  - Its templates are Tailwind + shadcn ([templates.ts](https://github.com/dyad-sh/dyad/blob/main/src/shared/templates.ts)).
  - 4,331 files in the tree (GitHub tree API), with ongoing state-machine rewrites planned in waves ([plans/prompts](https://github.com/dyad-sh/dyad/tree/main/plans/prompts)).
- **bolt.diy:** state lives in browser IndexedDB ([db.ts](https://github.com/stackblitz-labs/bolt.diy/blob/main/app/lib/persistence/db.ts)). WebContainers carry commercial licensing terms ([README](https://github.com/stackblitz-labs/bolt.diy/blob/main/README.md)).
- **Onlook:** Tailwind-only and no longer developed in the open ([README](https://github.com/onlook-dev/onlook/blob/main/README.md)).
- **Chef:** Convex-only, with Convex-specific auth ([README](https://github.com/convex/chef/blob/main/README.md)).
- **v0 and OpenDesign:** v0 is metered, hosted, and previews in a sandbox on Vercel's infrastructure ([v0 Platform API docs](https://v0.app/docs/api/platform), [pricing](https://v0.app/pricing)). OpenDesign renders HTML prototypes in an iframe ([README](https://github.com/nexu-io/open-design/blob/main/README.md)).

**Option comparison** (cost ratings are my estimates, labelled as inferences below)

| Option | Build effort | Licensing risk | Maintenance | Pros | Cons | Fit to founder vision |
|---|---|---|---|---|---|---|
| 1a. Fork Dyad as the harness UI | L: rewrite the Electron main process into a web server, replace Tailwind visual editing, replace Supabase/Neon with MySQL, add stubs, tweaks, design tests and slices | Medium–high: the valuable parts are FSL; internal use is fine, but distributing as npm + OCI and later offering an enterprise mode risks "Competing Use" | High: about weekly upstream releases and big refactors in flight | Mature chat, preview, undo, versions; Claude Code CLI engine; ChatGPT subscription transport; multi-app; Next.js template; e2e suite | Wrong form factor (R1), wrong UI stack, wrong DB, no Ralph integration | Poor |
| 1b. Fork bolt.diy (MIT) | L | Low for the code; WebContainers need a commercial license for enterprise | Medium (slow upstream) | MIT, streaming file-by-file preview, Docker-hostable UI | In-browser runtime can't host MySQL or the real app; browser-only state; no Claude Code engine | Poor |
| 1c. Fork Onlook (Apache-2.0) | L | Low | High (abandoned upstream; CodeSandbox and Supabase dependencies) | Next.js-specific visual editor, layers, AST write-back | Tailwind-only; dead upstream; no Claude Code engine | Poor |
| 2a. Run Dyad beside, then hand off to the Ralph loop | S–M (repo hand-off, conventions) | Low for personal use (FSL allows internal use) | Medium (two tools to keep in sync) | Instant visual editing and select-component for free; uses the Claude subscription via the official CLI | Two UIs, breaks R4/R7 "one chat"; desktop-only, so no server or overnight; its agent ignores stubs, tweaks and design tests; Tailwind-oriented editing won't touch CSS Modules; webpack tagger vs Turbopack | Poor–moderate |
| 2b. v0 Platform API as a hosted UI generator | M | Low (Apache SDK) but code goes to Vercel | Medium | Mature generation, Design Mode bridge, GitHub import | Not on the founder's subscriptions (R5); previews on Vercel, not on the real app with local MySQL (R8); daily quotas; Tailwind/shadcn output (per prior research) | Poor |
| 2c. OpenHands Agent Canvas as the loop control center | M | Low (MIT) | Medium | Docker backends, ACP to Claude Code/Codex/Pi, automations | Claude through an Agent SDK adapter (terms risk on subscriptions); no MySQL slice queue; duplicates the ported Ralph loop | Poor for the UI, weak for the loop |
| 3. Borrow specific modules and protocols (list below) | S–M per item | Low if limited to Apache/MIT files; avoid copying Dyad `src/pro/**` | Low (copied code becomes ours) | Saves edge cases already solved (CLI flags, auth checks, session fingerprinting, iframe RPC, AST write-back) | Each piece needs adapting to CSS Modules, Docker previews and MySQL | Good |
| 4. Keep building own | M for what remains (prior research: no-model overlay edits M/L) | None | Own | Matches every settled decision; design kit already has the stamping, overlay, tweaks and stubs; real app on main | Must build visual write-back, multi-project UI and status view ourselves | Best |

**Option 3, the concrete borrow list (paths in the upstream repos)**
- **Dyad, Apache-2.0 parts:**
  - [`src/ipc/services/claude_code/runtime.ts`](https://github.com/dyad-sh/dyad/blob/main/src/ipc/services/claude_code/runtime.ts): the `claudeArguments()` flag recipe (stream-json in and out, `--include-partial-messages`, `--resume`/`--session-id`, `--strict-mcp-config`, `--settings {disableAllHooks, autoMemoryEnabled:false}`); the minimum CLI version check; `claude auth status` → `authMethod === "claude.ai"`; usage-limit and OAuth-refresh error diagnostics; and `CLAUDE_MCP_TOOL_TIMEOUT_MS` for MCP tools that wait on a human.
  - [`docs/claude-code-shared-runtime.md`](https://github.com/dyad-sh/dyad/blob/main/docs/claude-code-shared-runtime.md): fingerprint sessions by path, instructions and tool schemas. Persist questionnaire requests before parking and answers before returning. Accept plans by exact version. These match the feature chat's grill rounds and finish step.
  - [`src/ipc/utils/start_proxy_server.ts`](https://github.com/dyad-sh/dyad/blob/main/src/ipc/utils/start_proxy_server.ts), [`src/ipc/services/preview_cookie_isolation.ts`](https://github.com/dyad-sh/dyad/blob/main/src/ipc/services/preview_cookie_isolation.ts) and [`preview_origin.ts`](https://github.com/dyad-sh/dyad/blob/main/src/ipc/services/preview_origin.ts): a reference for the plan's "preview proxy" and for several projects' previews sharing one host (content not read).
  - [`docs/codex-subscription.md`](https://github.com/dyad-sh/dyad/blob/main/docs/codex-subscription.md): a reference if the Pi lane on a ChatGPT login is ever replaced with a direct Codex transport.
- **Onlook (Apache-2.0)**, a reference for the "next" lever in prior research, no-model overlay edits:
  - [`apps/web/preload/script/api/`](https://github.com/onlook-dev/onlook/tree/main/apps/web/preload/script/api): an in-iframe API for text, style, insert, move and remove, driven over [`packages/penpal`](https://github.com/onlook-dev/onlook/tree/main/packages/penpal).
  - [`packages/parser/src/code-edit/`](https://github.com/onlook-dev/onlook/tree/main/packages/parser/src/code-edit): Babel AST write-back for those edits.
  - The style write-back would need rewriting to target `.module.css` and `tokens.css` instead of Tailwind classes.
- **Chef (Apache-2.0):** [`chef-agent/prompts/outputInstructions.ts`](https://github.com/convex/chef/blob/main/chef-agent/prompts/outputInstructions.ts) and [`chef-agent/tools/deploy.ts`](https://github.com/convex/chef/tree/main/chef-agent/tools). The pattern: "deploy" is one tool that pushes the backend, typechecks and returns only errors, and the model loops until clean. This matches prior research's lever "deterministic fixers instead of model checks".
- **OpenDesign (Apache-2.0):** `docs/agent-adapters.md` and `apps/daemon/src/runtimes/defs/` as a pattern for a per-engine adapter registry (R5: Claude Code + Pi). Also its tweaks manifest, which re-renders the iframe without a reload ([README](https://github.com/nexu-io/open-design/blob/main/README.md)), as a cross-check on `tweak-spec.ts`.
- **OpenHands (MIT):** the ACP provider table in [`docs/ACP_AGENTS.md`](https://github.com/OpenHands/OpenHands/blob/main/docs/ACP_AGENTS.md) and `examples/acp-docker/`. Use these only for the Pi lane (`pi-acp`); avoid ACP for Claude on a subscription.
- **v0-sdk (Apache-2.0):** the `createDesignModeBridge` message shapes (selection and layer state, Apply callbacks) as a protocol reference for the overlay ↔ chat messages ([README](https://github.com/vercel/v0-sdk/blob/main/README.md)).
- **Do not copy:** Dyad `src/pro/**`, which includes [`visual_editing_utils.ts`](https://github.com/dyad-sh/dyad/blob/main/src/pro/main/utils/visual_editing_utils.ts), `search_replace_processor.ts`, `turbo_edits_v2_prompt.ts` and the local-agent tools. All are FSL ([src/pro/LICENSE](https://github.com/dyad-sh/dyad/blob/main/src/pro/LICENSE)).

### Inferences
- **Recommendation: option 4 plus a targeted option 3.**
  1. Adopt Dyad's CLI runtime recipe (S) when building the Phase 1 chat transport spike.
  2. Use Onlook's preload/parser split as the design reference for no-model text and token edits, rewritten for CSS Modules (M).
  3. Copy Chef's "deploy tool returns only errors" pattern into the gate hook (S).
- **Why not fork:** each fork candidate fails at least two settled decisions: form factor, UI stack, DB, or engine terms. The parts DesignRalph is distinctive for (stubs vs test data, design tests before code, the Ralph loop, MySQL slices, trunk-only gate) exist in none of them, so a fork saves the commodity parts and forces a rewrite of the rest.
- **When running beside makes sense:** only as a benchmark. Installing Dyad locally and timing the same small edit there and in the feature chat gives the missing measured comparison for the speed question. Even so, it competes with the founder's attention, not with the harness.
- **Licensing:** stay on the permissive (MIT/Apache) files and cite them in commit messages. FSL code is fine to read for ideas, but should not be copied into a harness that will ship as npm + OCI and later as an enterprise mode.
- **Engine terms:** the current Anthropic page explicitly allows a platform that hosts the unmodified CLI while each user signs in with their own subscription. That keeps DesignRalph's and Dyad's CLI approach viable. Tools built on the Agent SDK (Claudable, OpenHands' Claude ACP adapter) are not models to follow for R5.

### Gaps
- The S/M/L effort ratings are judgments from file counts and architecture, not measured estimates.
- Whether DesignRalph's future distribution and enterprise mode (plan: after v1.0) would count as "Competing Use" under FSL is a legal question I could not settle. It matters only if FSL code were copied.
- Whether Anthropic would treat a multi-user DesignRalph server (enterprise mode) as "offering Claude Code in your products" that needs Commercial Terms is not settled here. The plan already routes other users to API keys.
- Not read: Dyad's preview proxy and cookie-isolation code, Onlook's `penpal` package, and OpenDesign's `docs/agent-adapters.md`. How much code each would save is unmeasured.
