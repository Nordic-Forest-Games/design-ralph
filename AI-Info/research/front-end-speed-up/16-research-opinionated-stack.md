# Opinionated stack and template: do in-distribution stacks make AI app builders faster, and how DesignRalph could be "very opinionated"

Research notes, 2026-11-04. Builds on `AI-Info/research/front-end-speed-up/` (00, 03, 05, 06), which is not repeated here. Repo facts are cited by path; web facts by URL. Flags: [older] = before 2025-07; [unofficial] = leaked or third-party; [vendor] = the vendor's own claim with no method published.

## 1. Why Lovable, v0, bolt and others standardized on React + Tailwind + shadcn/ui (+ Supabase), and is there evidence LLMs do better on in-distribution stacks?

### Takeaway
No vendor publishes a measured "why". The stated reasons are that models are trained on shadcn defaults (v0) and that open, consistent code is easy for models to read (shadcn). The research evidence is real but indirect: Python libraries, whole languages and backend stacks, not CSS approaches. It shows large gaps for niche languages and frameworks, but only weak links to popularity among similar libraries. No benchmark compares Tailwind with CSS Modules. Notably, every Tailwind-based builder adds token rules on top of Tailwind to stop drift.

### Cited Findings
**What the vendors say**
- v0's own docs say: "v0 is specifically trained on the default implementations of the `shadcn/ui` components" and may struggle with customized versions. Customizing the primitives "can produce unexpected generations" — [v0 Design systems (legacy) docs](https://v0.app/docs/design-systems)
- v0 calls the shadcn registry "a distribution specification designed to pass context from your design system to AI Models". The same page says v0 "is still capable of generating code using other component libraries, styling tools, and even frameworks", but its setup assumes Tailwind and shadcn's CSS variable names — [v0 docs](https://v0.app/docs/design-systems)
- The shadcn docs' fifth principle is "AI-Ready: Open code for LLMs to read, understand, and improve". "Its open code and consistent API allow AI models to read, understand, and even generate new components" — [shadcn/ui docs](https://ui.shadcn.com/docs)
- v0's engineering post does not explain the stack choice. It says LLM code "can have errors as often as 10% of the time" and that its stream fixers give a "double-digit increase in success rates". Models "rely on outdated internal knowledge (their 'training cutoff')", so v0 injects version-specific knowledge and "hand-curated code samples in a read-only filesystem". lucide-react updates weekly, so models name icons that don't exist; v0 rewrites those imports in under 100 ms — [Vercel: How we made v0 an effective coding agent](https://vercel.com/blog/how-we-made-v0-an-effective-coding-agent)
- Lovable has published no stack rationale that I could find. Its Jan 2025 design-system post says Lovable "handles 90% of the design decisions" and that "Set global styles, and Lovable applies them coherently across buttons, titles, and checkboxes", with consistency coming from a base UI kit — [Lovable blog, 2025-01-24](https://lovable.dev/blog/2025-01-24-reinventing-design-systems) [older]
- Third-party sources describe Lovable's stack as React + Vite + Tailwind + shadcn/ui + Supabase, "an opinionated selection" with "no framework selection, no database choice" — [LowCode Agency](https://www.lowcode.agency/blog/lovable-tech-stack) [unofficial]
- Lovable's leaked agent prompt fixes the stack and then imposes a token discipline on Tailwind: "CRITICAL: The design system is everything."; "Start with the design system. This is CRITICAL."; "All styles must be defined in the design system."; "Never use explicit classes like text-white, bg-white in the `className` prop of components!"; "CRITICAL: USE SEMANTIC TOKENS FOR COLORS, GRADIENTS, FONTS, ETC."; "Create custom variants for shadcn components if needed, using the design system tokens." — [Lovable Agent Prompt (leak)](https://raw.githubusercontent.com/x1xhlol/system-prompts-and-models-of-ai-tools/main/Lovable/Agent%20Prompt.txt) [unofficial]
- The WebDev Arena system prompt forces one stack: "Use Tailwind classes for styling. DO NOT USE ARBITRARY VALUES (e.g. 'h-[600px]')", "include all necessary code in one file", Next.js only, recharts only for charts, and "You may also use shadcn/ui charts". 18% of votes were "both bad", often from hallucinated or unimported libraries, code that didn't compile and failed dependency installs — [LMArena: WebDev Arena](https://arena.ai/blog/webdev-arena) [older: Mar 2025, updated Jun 2025]

**Research on in-distribution effects**
- "Matthew effect" paper: popular languages beat niche ones by 34–50 points of mean Pass@1, e.g. DeepSeek-V3 79.81% in Python vs 24.31% in Erlang. On 17 CRUD tasks with agents (Cursor and CodeBuddy on Claude-4-Sonnet, Copilot on GPT-5), React+Express, Vue+Spring Boot and Django "consistently solved the majority", often in 1–3 attempts; Svelte+FastAPI and SolidJS+Actix failed more often. Mainstream stacks converged in about 1–2 correction rounds, middle-ground stacks in 2–3, niche stacks in 5–10. The framework results are qualitative and give no per-framework rates — [arXiv 2509.23261](https://arxiv.org/html/2509.23261v2)
- "AI coding proficiency" paper: 170 Python libraries, 6 models, 25,500 responses. The headline "up to 84%" gap rests on a single GPT-4o case (Shapely 48.83 vs GDAL 90.28). Only 11.17% of competing pairs differ significantly, and 86.17% of pairs have different winners across models. Popularity predicts quality only weakly (concordance 0.574, Cohen's d 0.15); in 80 pairs the library with more stars scored lower. Few-shot examples gave the biggest improvement (+5.38% on GPT-4o) and cut the gap by up to 44.93% (Qwen3-Coder-Plus). Python only — [arXiv 2509.11132](https://arxiv.org/html/2509.11132v1)
- ReadMe.LLM argues that code for niche libraries often fails even when the model has the knowledge, and proposes documentation written for LLMs (search abstract only, not read in full) — [arXiv 2504.09798](https://arxiv.org/pdf/2504.09798)
- Web-Bench (ByteDance, May 2025): 50 projects × 20 sequential tasks. It covers CSS frameworks (Sass, Less, Stylus, Tailwind, UnoCSS), and its best model, Claude 3.7 Sonnet, scored 25.1% Pass@1. I found no per-framework breakdown — [Web-Bench paper](https://arxiv.org/pdf/2505.07473v1), [alphaXiv](https://www.alphaxiv.org/benchmarks/bytedance/web-bench) [older]

**Practitioners on token counts and colocation**
- Opinion: plain CSS makes the LLM "juggle two separate mental models", while Tailwind keeps everything in one chunk. No measurement — [DEV Community](https://dev.to/marcus_reynolds_96/why-llms-are-addicted-to-tailwind-and-how-to-feed-the-addiction-in-react-native-4g72)
- daisyUI claims a form iteration takes 15,000 tokens without its Blueprint tool and 1,500 with it — [daisyUI](https://daisyui.com/pages/tailwind-agent/) [vendor]
- Spatie moved a project from Tailwind to StyleX (2026-10-22): "LLMs seem perfectly capable of writing Tailwind", but "With an LLM, I've found that fewer options can be useful". With tokens in a file, the LLM can "find the token file and use what's already there". A hard-coded `zIndex: 40` still slipped through. "If I'm writing an interface by hand, I still find Tailwind faster" — [Spatie: From Tailwind to StyleX](https://spatie.be/blog/from-tailwind-to-stylex)
- Anthropic (2025-11-12): models "converge toward generic, 'on distribution' outputs"; "Without direction, Claude samples from this high-probability center". A ~400-token design prompt loaded as a skill fixes much of it, and includes "Use CSS variables for consistency". It also warns "too many tokens in the context window can result in degradation of performance" — [Claude blog: Improving frontend design through Skills](https://claude.com/blog/improving-frontend-design-through-skills)

### Inferences
- The strongest evidence for in-distribution stacks is at the level of languages and frameworks: React/Next.js and plain CSS are both deep in distribution. At the level of a styling approach within React, the evidence is anecdotal on both sides.
- The vendors' main reason for standardizing is less about the model writing Tailwind better. A fixed template, a fixed component set and fixed tokens remove choices, and v0 tunes its model and fixers to that one setup. That is opinionation, and it can be done without Tailwind.
- Lovable and WebDev Arena both had to forbid raw Tailwind values (`text-white`, `h-[600px]`). Tailwind's familiarity brings a drift problem that needs the same token discipline DesignRalph already enforces with `check:css`.
- Tailwind's main proven benefit for speed is one edit per styling change, with no second file. No one has measured what the second file costs an agent. In the 001 data, reading took 2.6 min against 25.1 min of thinking (`front-end-speed-up/03-subagents.md`), so a second small file is unlikely to dominate.
- The "on distribution" sameness Anthropic describes cuts the other way: the stack with the most training data also has the most generic default look.

### Gaps
- No official Lovable or bolt statement of why they chose Tailwind and shadcn.
- No benchmark comparing Tailwind with CSS Modules (or any styling approach) for LLM correctness or token cost. Design Arena (designarena.ai) results by stack were not found.
- No Web-Bench per-framework score (Tailwind vs Sass etc.) found without reading the full appendix.

## 2. Evidence for and against CSS Modules + design tokens + Base UI with agents

### Takeaway
Base UI is now mainstream: v1 since about Feb 2026, the default primitive in shadcn since July 2026, 6M+ weekly downloads. It ships LLM docs (llms.txt, "Working with LLMs"). The weak point is not CSS Modules, which are plain CSS. It is that models have seen fewer Base UI examples, many of them written against beta APIs that later changed. DesignRalph's wrappers in `components/ui` already hide most of that. Lovable's own design-system feature reads tokens from a `src/styles/tokens.css` file, exactly the template's layout, and checks adherence much as `check:css` does.

### Cited Findings
- Base UI v1 is "production-ready" after two years, with 35 components and "improved integration with popular styling solutions such as Tailwind CSS, CSS Modules, and CSS-in-JS libraries" (article dated 2026-02-06; exact release day not stated) — [InfoQ](https://www.infoq.com/news/2026/02/baseui-v1-accessible)
- Pre-v1 churn: v1.0.0-beta.5 (2025-11-17) renamed `trackAnchor` to `disableAnchorTracking` and `loop` to `loopFocus`; v1.0.0-rc.0 (2025-12-04) removed Combobox `keepHighlight`. The package was renamed from `@base-ui-components/react` to `@base-ui/react` — [Base UI rc.0 notes](https://deploy-preview-4929--base-ui.netlify.app/react/overview/releases/v1-0-0-rc-0.md), [beta.5 notes](https://deploy-preview-4929--base-ui.netlify.app/react/overview/releases/v1-0-0-beta-5.md)
- The Base UI site has a "Working with LLMs" section and an llms.txt link; the npm badge reads 1.9.0 — [base-ui.com overview](https://base-ui.com/react/overview). The template pins `@base-ui/react` 1.9.0 — `templates/next-mysql/package.json`
- shadcn/ui: in Dec 2025, `npx shadcn create` began offering a choice of Radix or Base UI. Jan 2026 brought full Base UI docs, where the components "look and behave the same" with either library. July 2026: "New projects now use Base UI by default"; "Base UI is stable. It's at 1.6.0 with 6M+ weekly downloads" — [shadcn changelog Jan 2026](https://ui.shadcn.com/docs/changelog/2026-01-base-ui), [shadcn changelog Jul 2026](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default)
- Lovable design systems read tokens from "CSS custom properties in files like `src/index.css` or `src/styles/tokens.css`", or from a tailwind config. Adherence checks flag "raw colors, one-off values, inline style overrides, and local reimplementations of design system components" and retry before finishing. The FAQ lists "custom CSS" as supported — [Lovable docs: Design systems](https://docs.lovable.dev/features/design-systems.md), [Lovable FAQ](https://lovable.dev/faq/design/systems-and-libraries)
- Arguments for constraint: "fewer options can be useful" with an LLM, and typed or explicit styles make the LLM's changes easier to review — [Spatie](https://spatie.be/blog/from-tailwind-to-stylex). Anthropic's skill: "Use CSS variables for consistency" — [Claude blog](https://claude.com/blog/improving-frontend-design-through-skills)
- The template's state: 12 UI primitives (button, checkbox, combobox, dialog, field, menu, popover, select, switch, tabs, toast, tooltip) plus icons, each with its own `.module.css`; all but button and icons wrap `@base-ui/react`. The kit is 49,504 bytes including `tokens.css` (3,466 bytes, 91 lines: colours in oklch `light-dark()`, a 4px space scale, type sizes). The token file's header says "`pnpm lint` fails on a raw colour anywhere else" — `templates/next-mysql/src/components/ui/`, `templates/next-mysql/src/styles/tokens.css`
- The template has no blocks or page patterns (list, detail, form, dashboard, settings). `app/` holds only `(app)`, `design-kit`, `sign-in` and `ui-gallery` — `templates/next-mysql/src/app/`
- Prior DesignRalph research found CSS Modules map from source to overlay edit more cleanly than v0's Tailwind class lists (`front-end-speed-up/06-research-other-builders.md`, technique 2)

### Inferences
- CSS Modules are plain CSS: the CSS itself is as in-distribution as it gets. What is less familiar is the house conventions (the token names, one module per component) and Base UI's part APIs. A model trained mostly on 2025 data has seen beta-era Base UI names, which is the outdated-API failure v0 describes. Wrapping Base UI in `components/ui`, and telling builders to import only those wrappers, removes most of this risk.
- Tokens plus a lint that rejects raw values give the same guarantee Lovable reaches through prompt rules and adherence retries, and get it deterministically.
- Base UI risk is now low. shadcn's switch to it as the default makes it the primitive under the most common AI-builder kit, so its share of training data will grow.
- The cost of this stack is real but small. An agent writes two files per new component, and models trained on shadcn will reach for shadcn imports and Tailwind classes. Both are cheap to catch with lint (`check:css`, plus an import rule).

### Gaps
- No measured comparison of how correctly LLMs write Base UI vs Radix vs shadcn code.
- The content of Base UI's llms.txt and its "Working with LLMs" page was not read (only their existence confirmed).
- The exact v1.0.0 stable release date was not confirmed from a primary source.

## 3. Opinionated approaches that give Lovable-like speed without Tailwind

### Takeaway
The mechanisms that make Lovable and v0 fast and consistent are mostly independent of Tailwind: a fixed template, a design system handed to the model on every generation, "don't re-read what's in context", curated examples and adherence checks. Lovable's design systems even support custom CSS. The shadcn registry format is styling-agnostic enough to ship any files, CSS Modules included. Deterministic generators are a reasonable fit but have no evidence base for agents.

### Cited Findings
- shadcn registry: "distribute your custom components, hooks, pages, config, rules and other files to any project"; it "works with any project type and any framework, and is not limited to React" — [shadcn registry docs](https://ui.shadcn.com/docs/registry)
- Registry item types include `registry:base` ("entire design systems"), `registry:block` ("complex components with multiple files"), `registry:page` ("page or file-based routes"), `registry:file` ("miscellaneous files", with a required `target` such as `~/foo.config.js`), `registry:theme` and `registry:style`. Items carry `cssVars`, `css`, `docs`, npm `dependencies` and `registryDependencies` (bare names, `@namespace/item`, GitHub, URLs, local paths). `.module.css` is not named explicitly — [registry-item.json docs](https://ui.shadcn.com/docs/registry/registry-item-json)
- shadcn's docs sidebar lists an "MCP Server" and "Open in v0" under Registry (body not read). "Open in v0" sends the item's metadata, file contents and styles to v0 — [shadcn registry docs](https://ui.shadcn.com/docs/registry), [Open in v0](https://ui-v4.shadcn.com/docs/registry/open-in-v0)
- Lovable design systems: a design system is its own project. Connecting it generates `design-system.json`, `rules/components.md`, `rules/design-tokens.md`, `rules/library-guidelines.md` and `system.md`: "rendered documentation Lovable reads on every generation". `system.md` "carries everything the schema can't infer: design philosophy, narrative usage rules, and installation quirks". Components are copied to `src/design-system/<slug>/` and found from a barrel file (`src/index.ts`) or `src/components/`. Only one design system per project — [Lovable docs](https://docs.lovable.dev/features/design-systems.md)
- Lovable's FAQ treats templates (starter projects with full layouts) and design systems (reusable components and rules) as complementary: you start with a template and layer a design system on top — [Lovable FAQ](https://lovable.dev/faq/design/systems-and-libraries)
- Lovable's prompt: "CHECK USEFUL-CONTEXT FIRST: NEVER read files that are already provided in the context."; "Start with the design system." — [leaked prompt](https://raw.githubusercontent.com/x1xhlol/system-prompts-and-models-of-ai-tools/main/Lovable/Agent%20Prompt.txt) [unofficial]
- v0 serves "hand-curated code samples in a read-only filesystem" and injects version-specific knowledge chosen by embeddings and keyword matching — [Vercel](https://vercel.com/blog/how-we-made-v0-an-effective-coding-agent)
- Few-shot examples were the most effective way to raise LLM code quality on a given library (+5.38%) and to close gaps between libraries (up to 44.93%); chain of thought gained under 1 point — [arXiv 2509.11132](https://arxiv.org/html/2509.11132v1)
- A ~400-token frontend skill measurably changed Claude's output. Skills deliver "specialized context on demand without permanent overhead" and can encode "your company's design system, specific component patterns" — [Claude blog](https://claude.com/blog/improving-frontend-design-through-skills)
- Generators: Hygen keeps its templates as plain files in the repo; Plop is simpler to set up — [best-of-web](https://best-of-web.builder.io/library/jondot/hygen). One tutorial proposes templates for "structure" and the AI agent for "context-aware logic", with generator rules written in AGENTS.md — [antigravitylab](https://antigravitylab.net/en/articles/tips/antigravity-custom-code-generator-template-pipeline) [vendor-adjacent]. `@kindkitchen/plopper` ships an Agent Skill so Claude Code can drive it — [plopper](https://gitea.com/kindkitchen/plopper)
- gpt-engineer's preprompts and Lovable's edit tools are covered in `front-end-speed-up/05-research-lovable.md` (not repeated)

### Inferences
- "Very opinionated" in Lovable's sense means five things, none of which needs Tailwind. One template, never chosen per app. One design system, its rules sent with every generation. Tokens only, enforced. A fixed component set that the agent extends with variants rather than new components. Templates for whole screens.
- For DesignRalph that maps to a `system.md`-style design brief and a component catalogue inlined into `frontend-builder.md`. Each builder then starts with what Lovable calls "useful-context" instead of reading `design-rules.md`, `stubs-and-tweaks.md`, `stub.ts` and the rest.
- The registry format is worth copying for structure (block = several files, page = route, file = any target), whether or not the `shadcn` CLI is used. Using it would make DesignRalph's kit installable with `npx shadcn add` and usable from shadcn's MCP. Whether the CLI handles `.module.css` imports cleanly is untested.
- A deterministic scaffolder fits the design kit's existing conventions (`data-src` stamping, stub functions reading `.json`, one CSS Module per component). Those are the parts a builder must get exactly right, so scripting them is "correctness, not typing", in line with the founder's rule.

### Gaps
- Not researched here: Claude Design's design-system import, Figma MCP, v0 Design Systems 2.0 (the current docs; only the legacy page was read).
- No evidence on how reliable or fast generator-plus-agent pipelines are compared with pure agent authoring.
- Not verified: whether the `shadcn` CLI correctly installs items that ship `.module.css` files and relative imports.

## 4. Could a box be filled by composition rather than authoring, with few file reads?

### Takeaway
Yes, and the 001 data shows where it would help. The builders' 37–63 file reads cost little wall time (2.6 min in total); the 25.1 min of thinking after them cost a lot. Most of the reads were process documents and the decision log, not components. Composition from a fixed kit plus screen patterns cuts the number of choices a builder makes, which is what drives that thinking. Lovable's design (docs on every generation, never re-read context, adherence retries) is the closest proof that it works at scale. No one has published a measurement of the reads or thinking saved.

### Cited Findings
- In feature 001, the 7 large builders each made 10–18 read calls (37–63 file reads, 64k–164k characters) before their first edit. Reading took 2.6 min across all builders and the thinking that followed 25.1 min. Re-read by most: the decision log (8 of 9 builders), `stubs-and-tweaks.md` (8), and `design-rules.md`, `stub.ts`, `stubbed.tsx`, `page.tsx` and `get-preview.json` (7 each). About 830 kB was re-read (roughly 208k tokens). Thinking at `xhigh` effort was 33.2 min, 67% of builder time — `AI-Info/research/front-end-speed-up/03-subagents.md`
- The worst builder (a60ee8) changed 4 UI files and spent the rest of its time on 6 design-kit files, 12 lib or stub files and a skill doc — `front-end-speed-up/03-subagents.md`
- Lovable reads its design-system documentation "on every generation", with components found from a barrel file. Its adherence checks flag "local reimplementations of design system components" — [Lovable docs](https://docs.lovable.dev/features/design-systems.md). Its agent is told "NEVER read files already in 'useful-context'" — [leaked prompt](https://raw.githubusercontent.com/x1xhlol/system-prompts-and-models-of-ai-tools/main/Lovable/Agent%20Prompt.txt) [unofficial]
- The template's whole UI kit, tokens included, is 49,504 bytes — `templates/next-mysql/src/components/ui/`, `src/styles/tokens.css`
- Anthropic: "too many tokens in the context window can result in degradation of performance" — [Claude blog](https://claude.com/blog/improving-frontend-design-through-skills)

### Inferences
- A catalogue of the kit (each export's props, its variants and one usage line) would be a small fraction of the 49.5 kB source. At roughly 4 characters per token (an estimate, not measured), it could sit in `frontend-builder.md` and be cached as part of the prompt prefix. The 7-of-9 re-reads of `design-rules.md`, `stubs-and-tweaks.md`, `stub.ts` and `stubbed.tsx` would then disappear.
- Screen patterns are the bigger lever. If the box is one of a list, detail, form, empty/error/loading state, settings section or dashboard tile, the builder copies a known-good file and fills slots. It no longer has to choose layout, spacing, states and stub shape. That removes decisions, the cause of the long thinking, more than it removes reads.
- The decision log is the largest single read (38k characters by the end of 001). Composition does not fix it; briefing each builder with only its box's decisions does (proposal 1, item 4, in `front-end-speed-up/00-synthesis.md`).
- The effort setting must be fixed first (`xhigh` → medium per the prior research). Otherwise any measurement of composition is drowned out by thinking at maximum effort.

### Gaps
- No published measurement, from any vendor or paper, of how much a component catalogue or pattern library in context cuts file reads or thinking tokens. DesignRalph would have to measure it itself (see section 5).
- The catalogue's real token size was not measured; the 4-characters-per-token figure is a rough rule.

## 5. Options (A–D) with cost, pros and cons; recommendation; how to measure

### Takeaway
The evidence does not show that switching to Tailwind + shadcn would remove the 001 bottlenecks (effort, cold starts, decision log, asking before showing). It would cost a rewrite of the template, the UI and the overlay's source mapping. Option B, opinionation on the current stack in Lovable's own shape (design brief in context, a fixed kit, screen patterns, a scaffolder, adherence lint), has more supporting evidence per unit of build effort. A cheap Tailwind spike is the honest way to test option A rather than argue it.

### Cited Findings
- shadcn now defaults to Base UI (July 2026), so a switch to shadcn would keep Base UI underneath — [shadcn changelog](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default)
- v0 is tuned to unmodified shadcn components and struggles with customized ones — [v0 docs](https://v0.app/docs/design-systems). So a customized shadcn kit loses part of the in-distribution advantage.
- Tailwind builders still need token rules (Lovable's ban on `text-white`, WebDev Arena's ban on arbitrary values) — [leaked prompt](https://raw.githubusercontent.com/x1xhlol/system-prompts-and-models-of-ai-tools/main/Lovable/Agent%20Prompt.txt) [unofficial], [WebDev Arena](https://arena.ai/blog/webdev-arena) [older]
- StyleX is a single-file, typed-token option. Its author doesn't know whether it is better for LLMs, found it slower by hand, and still saw a hard-coded value slip through — [Spatie](https://spatie.be/blog/from-tailwind-to-stylex)
- Few-shot examples are the best-supported prompt lever (+5.38% quality, up to 44.93% of the gap closed) — [arXiv 2509.11132](https://arxiv.org/html/2509.11132v1)
- Mainstream stacks converge in 1–2 correction rounds, niche ones in 5–10 — [arXiv 2509.23261](https://arxiv.org/html/2509.23261v2). React + Next.js + CSS is mainstream at this level.

### Inferences

All options are open-source (MIT) with no licence cost; the only money is model tokens. Build effort: S ≈ under a day, M ≈ a few days, L ≈ a week or more of agent-plus-review time.

| Option | What | Build | Pros | Cons |
| --- | --- | --- | --- | --- |
| **A. Tailwind v4 + shadcn (on Base UI)** | Replace CSS Modules with utilities; take the shadcn components; tokens move to `@theme` | **L**: rewrite the 12 primitives and their CSS, `packages/ui`, the `check:css` lint, and the design kit's tweaks and overlay, which map `data-src` to CSS rules and would have to edit class lists instead | Most in-distribution for v0/Lovable-style output; one file per styling edit; registry and blocks ecosystem (shadcn blocks, v0); Base UI stays | Against the founder's rule and memory note; overlay edit-to-source gets harder; still needs token bans; v0 says customized shadcn loses the advantage; defaults to the generic "on distribution" look; no evidence it fixes 001's bottlenecks |
| **B. Keep the stack; add opinionation** | (1) `design-system.md` brief + kit catalogue inlined in `frontend-builder.md` (Lovable's `system.md` + `rules/components.md`); (2) 6–10 screen patterns in the template (list, detail, form, settings, empty/error/loading, dashboard tile, master-detail), each a working route in `ui-gallery`; (3) "compose only" rule: new components only as variants of the kit or in `components/<feature>/`, never a new primitive; (4) extend `check:css` into an adherence lint (raw values, imports from `@base-ui/react` outside `components/ui`, shadcn or Tailwind imports) | **M** in total: (1) S, (2) M, (3) S, (4) S | Matches how Lovable actually keeps output consistent; deterministic checks instead of prompt hope; keeps the overlay advantage; few-shot via patterns is the best-supported lever; cuts both reads and decisions | Patterns take upfront design work and upkeep; a box that fits no pattern falls back to authoring; models trained on shadcn will still reach for it until the lint catches it |
| **C. Single-file styling with tokens** (StyleX, or inline `style` objects on `var(--token)`) | Styles live in the `.tsx` | **M–L**: build plugin (StyleX), rewrite kit styles, new overlay mapping | One file per edit; typed tokens (StyleX) | Less in-distribution than both Tailwind and plain CSS; a new build dependency for typing speed, which fails the founder's rule; inline styles lose `:hover`, media queries and container queries; weak evidence (one blog, whose author is unsure) |
| **D1. Ship the kit as a shadcn-format registry** | `registry.json` with the wrappers, blocks and patterns as `registry:block`/`registry:file` items carrying `.module.css` | **S–M** | New apps and other agents install patterns with one command; shadcn MCP and "Open in v0" compatible; the format is already familiar to models | Unverified that the CLI handles `.module.css` well; only worth it once there are several apps |
| **D2. Deterministic box scaffolder** | `pnpm new:box <pattern> <name>` (own script, or Plop/Hygen) writes the component, its `.module.css`, the stub function plus JSON and the `data-src` wiring | **S** | The exact-convention parts become correct by construction; no model time for boilerplate; fits "correctness, not typing" | Another thing to keep in step with the design kit; no outside evidence of its benefit for agents |
| **D3. Variant-first kit growth** | The chat adds a variant to a kit component instead of a new component (Lovable: "Create custom variants for shadcn components… using the design system tokens") | **S** (rule plus review) | Keeps the kit small and the catalogue stable | Variants can pile up |

**Recommendation:** B, plus D2 and the adherence lint now; D1 once there is a second app. Don't switch to A on present evidence. If the founder wants the A question settled, run the spike below rather than relying on argument. Do the effort fix and per-box briefs from `front-end-speed-up/08` first, or neither change can be measured.

**How to measure** (same feature brief, same model and effort, 3 boxes, three runs each):
1. Baseline: today's template at medium effort with per-box briefs.
2. B: the same with the design brief and catalogue in context, patterns and the scaffolder.
3. Optional A-spike: a throwaway copy of the template with Tailwind v4 + shadcn on Base UI, the same 3 boxes, overlay ignored.

Metrics, all taken from the subagent transcripts with the existing `data/*.py` scripts:
- read calls and bytes before the first edit
- time to first edit
- thinking tokens
- wall time per box
- lines written
- lint and adherence violations per box
- new components created vs kit components reused
- fix loops to green
- user revision rounds per box

B wins if reads before the first edit fall by half or more and time to first edit falls, with no rise in violations. A is worth a switch only if it beats B by a wide margin on wall time and violations once the overlay rewrite is counted.

### Gaps
- No outside data to estimate the size of B's or A's effect; the numbers must come from the experiment above.
- Build sizes are judgments from the repo layout, not estimates checked against a task list.
- Not evaluated: vanilla-extract, Panda CSS, UnoCSS or other token-first CSS tools as variants of C.
