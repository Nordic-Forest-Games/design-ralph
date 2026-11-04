# Lovable lineage and internals: gpt-engineer, gptengineer.js, lovable-tagger, template and prompts, current architecture, and what DesignRalph can copy

Research date 2026-11-04. Primary artifacts were downloaded and read directly: the live CDN bridge script `cdn.gpteng.co/lovable.js` (435,251 bytes today), two archived versions of `cdn.gpteng.co/gptengineer.js` (Oct 2024 and Feb 2025, from the Wayback Machine), the `lovable-tagger` npm tarballs 1.3.5 (current) and 1.1.9 (old), the gpt-engineer repo's preprompts and step code, the leaked Lovable prompt and tools (Sep 2025) and an older leaked prompt (Dec 2024), and 20+ Lovable blog and docs pages. I also read DesignRalph's `packages/design-kit/src/{pick.ts,jsx-dev-runtime.ts}` so the "copy" list matches what the kit already has.

**Corrections to the prior notes (`front-end-speed-up/05-research-lovable.md`):**
- That file links `lovable-tagger` to `github.com/ghostwriternr/vite_react_shadcn_ts`. That is wrong. That repo is one user's exported Lovable project: its README is "Welcome to your Lovable project" and gives a `lovable.dev/projects/…` URL. The tagger's source ships only in the npm tarball, which names a private monorepo, `lovablelabs/lovable`, directory `npm-packages/tagger`.
- "Stable component IDs" are not stored IDs. They are source locations (`file:line:col`). Since Dec 2025 the tagger has not written them into the DOM at all.
- TanStack Start came to new projects in a post dated **June 1, 2026**, not May.
- "Chat mode" is now called **Plan mode** in the docs.
- Not re-verified in this pass: the Relace/Morph fast-apply figures.

---

# Lovable lineage and internals

## Q1. What exactly is "gptengineer.js"? How do the gpt-engineer repo, gptengineer.app and Lovable relate?

### Takeaway
The user's belief is wrong and mixes two things up. **gptengineer.js is not a repo and not "opinionated" about code.** It was a small, minified, unlicensed, closed-source script served from Lovable's CDN and injected into every project's `index.html`. It was the bridge between the preview iframe and the editor: it reported errors, network failures and URL changes, and from early 2025 also handled select-to-edit. Today the URL returns an empty file, and its successor `lovable.js` is a ~435 KB bridge. **The open-source "initial repo" is `gpt-engineer`**, a Python CLI from 2023 (MIT, archived). Its opinions were about the LLM workflow (preprompts, generate the whole codebase, a strict file format), not about a web stack. The "very opinionated" thing the user has in mind is **Lovable's template plus its system prompt**: Vite/React/shadcn/Tailwind/Supabase and the design-system rules. Neither is open source, but the template ships in every exported project and the prompts have leaked.

### Cited Findings
**The gpt-engineer repo**
- The repo is `AntonOsika/gpt-engineer`; `gpt-engineer-org/gpt-engineer` now resolves to it. Created 2023-04-29, **archived**, last push 2025-05-14, **54,984 stars**, 7,266 forks, MIT. Its description reads "CLI platform to experiment with codegen. Precursor to: https://lovable.dev" — [GitHub API](https://api.github.com/repos/AntonOsika/gpt-engineer)
- Last PyPI release: 0.3.1 on 2024-06-06 — [PyPI](https://pypi.org/pypi/gpt-engineer/json)
- The README says: "If you are looking for the evolution that is an opinionated, managed service – check out gptengineer.app. If you are looking for a well maintained hackable CLI for – check out aider." It also says "gptengineer.app is a commercial project for the automatic generation of web apps. It features a UI for non-technical users connected to a git-controlled codebase" — [README](https://raw.githubusercontent.com/AntonOsika/gpt-engineer/main/README.md)

**gptengineer.app and the rebrand**
- `https://gptengineer.app` now answers HTTP 301 → `https://lovable.dev/` — verified with `curl -I` on 2026-11-04 ([gptengineer.app](https://gptengineer.app))
- The rebrand from GPT Engineer to Lovable was published **December 3, 2024**. In the same release: click-to-edit of selected components, templates, and a full Supabase integration (auth, DB, Edge Functions) — [Lovable blog](https://lovable.dev/blog/2025-01-13-rebranding-gpt-engineer-to-lovable)
- Anton Osika: "In the spring of 2023, I put an open-source project called [GPT Engineer] on GitHub. You described the software you wanted, it asked clarifying questions, and then it wrote the whole codebase. Later that year I wrote down [a plan]: people who couldn't code would create, deploy, and improve software through chat and instantly see the result." Published **Nov 4, 2026** — [How we built Lovable, and why we keep rebuilding it](https://lovable.dev/blog/how-we-built-lovable-and-why-we-keep-rebuilding-it)

**What gptengineer.js was**
- Older Lovable projects had `<script src="https://cdn.gpteng.co/gptengineer.js" type="module"></script>` in `index.html`, before `/src/main.tsx`. The tag appears in the template inside the Dec 2024 leaked prompt — [old leaked prompt, Tolga1452/ai-prompts, added 2024-12-15](https://github.com/Tolga1452/ai-prompts/blob/main/Lovable/prompt.txt). It also appears in exported user projects, e.g. [fstandhartinger/generative-chat-ui index.html](https://github.com/fstandhartinger/generative-chat-ui/blob/main/index.html). GitHub code search finds ~34.7k files mentioning the URL.
- **The Oct 2024 version** was 3.4 KB unminified, read in full — [Wayback 2024-10-06](https://web.archive.org/web/20241006134547id_/https://cdn.gpteng.co/gptengineer.js)
  - It runs only when framed (`window.top !== window.self`).
  - A `MutationObserver` on `body` detects URL changes and posts `URL_CHANGED` to `https://run.gptengineer.app` and `http://localhost:3000`.
  - It monkey-patches `window.fetch`. Non-2xx responses (including the response body) and fetch TypeErrors are posted as `FETCH_ERROR`.
  - `window.onerror` posts `RUNTIME_ERROR`, deduplicated for 5 s by message|file|line|col. `unhandledrejection` posts `UNHANDLED_PROMISE_REJECTION`.
  - Messages go only to the fixed origins `https://gptengineer.app` and `http://localhost:3000`.
- **The Feb 2025 version** (20.5 KB) added Visual Edits plumbing — [Wayback 2025-02-01](https://web.archive.org/web/20250201013110id_/https://cdn.gpteng.co/gptengineer.js):
  - Outgoing: `ELEMENT_CLICKED`, `ELEMENT_DOUBLE_CLICKED`, `ELEMENT_TEXT_UPDATED`, `CONSOLE_OUTPUT`, `COMPONENT_TREE`, `SELECTOR_SCRIPT_LOADED`.
  - Incoming handlers: `TOGGLE_SELECTOR`, `UPDATE_SELECTED_ELEMENTS`, `SET_ELEMENT_CONTENT`, `SET_ELEMENT_ATTRS`, `SET_STYLESHEET` (injects CSS generated in the editor), `REQUEST_COMPONENT_TREE`, `EDIT_TEXT_REQUESTED`, `GET_SELECTOR_STATE`.
  - It reads the tagger's `data-component-path/line/file/content` attributes and marks state with `data-lov-selected` and `data-lov-hovered`.
- **Its retirement:** Wayback shows gptengineer.js shrinking to empty bodies by about Jun 2025. Today `https://cdn.gpteng.co/gptengineer.js` returns HTTP 200 with `content-length: 0`; the etag `d41d8cd98f00b204e9800998ecf8427e` is the MD5 of an empty string — [CDX index](https://web.archive.org/cdx/search/cdx?url=cdn.gpteng.co/gptengineer.js); live `curl` 2026-11-04.
- **Its successor:** `cdn.gpteng.co/lovable.js` was first archived 2025-05-30 (~31 KB compressed) and was ~97 KB compressed by Oct 2026 — [CDX index](https://web.archive.org/cdx/search/cdx?url=cdn.gpteng.co/lovable.js). Today it is 435,251 bytes uncompressed, with `cache-control: max-age=10, stale-while-revalidate=86400` — [live file](https://cdn.gpteng.co/lovable.js)

**What today's `lovable.js` does** (minified, read by string and code extraction) — [live file](https://cdn.gpteng.co/lovable.js)
- **Origin allowlist:**
  - Fixed origins: `https://gptengineer.app`, `https://lovable.dev`, `https://beta.lovable.dev`.
  - Patterns: `*.beta.lovable.dev`, `*.dwl.lovable.dev`, `*.sandcastle.lovable.net`, and `http://(*.)localhost(:port)`.
- **Connection handshake:** `CONNECTION_HELLO`, `CONNECTION_INIT_ACK`, `CONNECTION_HEARTBEAT`, `CONNECTION_GOODBYE`, `EDITOR_HELLO`, `EDITOR_DECLARE`, `APP_READY`.
- **App health:**
  - `RUNTIME_ERROR`, `UNHANDLED_PROMISE_REJECTION`.
  - `CONSOLE_OUTPUT`: wraps `console.log/warn/error`, keeps a stack for warn/error, serializes arguments up to depth 5, batches every 250 ms.
  - `NETWORK_REQUEST` and `NETWORK_REQUEST_CHUNK`: wraps fetch, including streamed bodies.
  - `BLANK_DOM_DETECTED`: checks `#root` presence, body text length and whether FCP was observed.
- **Web vitals:** `APP_TTFB`, `APP_FCP`, `APP_LCP`, `APP_INP`.
- **Navigation and viewport:** `URL_CHANGED` (patches `history.pushState/replaceState`), `SCROLL_POSITION`, `VIEWPORT_CHANGED`, `DOCUMENT_HEIGHT`, `PAGE_METADATA`, `PREVIEW_THEME_INFO`.
- **HMR:** `HMR_UPDATE_APPLIED` is sent 3 animation frames after Vite's `vite:afterUpdate`. The selection is re-resolved after each HMR update.
- **Visual edits:**
  - Element selection: `TOGGLE_SELECTOR`, `ELEMENT_CLICKED`, `ELEMENTS_SELECTED` (multi-select), `SELECTED_ELEMENT_BOUNDS_UPDATED`.
  - Inline text editing: `EDIT_TEXT_REQUESTED` → `ELEMENT_TEXT_UPDATED` with `{id, content, textNodeIndex}`.
  - `SET_ELEMENT_ATTRS` applies attributes optimistically. It refuses `on*`, `srcdoc`, `javascript:` and `data:text/html|javascript` values.
  - `DELETE_ELEMENT`; `ELEMENT_SNAPSHOT` (DOM-to-image via the bundled `snapdom` library).
- **Annotations:** freehand, line, arrow, rectangle and ellipse drawing → `DRAWING_SCREENSHOT_CAPTURED` and `ANNOTATION_*`.
- **Design systems:**
  - `DS_TOKEN_SNAPSHOT` takes a map of CSS custom properties, validates each with `style.setProperty`, injects them as one `<style>` and acknowledges with `DS_TOKEN_SNAPSHOT_ACK` (revision, applied/rejected). It is active only with `?lov-design-system=true` or on design-system paths.
  - An isolated-component route `/__component/preview/` renders `[data-lovable-component-preview-root]` on a transparent background.
- **Other:**
  - `COOKIE_RESPONSE`, `LOCALSTORAGE_RESPONSE`, `PROJECT_AUTH_REFRESH_RESULT`, `KEYBIND` forwarding.
  - `APP_CHAT_SEND`: a running app can send a message into the Lovable chat, gated on a user action, with `busy` and `unavailable` results.
  - A dynamic import of `cdn.gpteng.co/editor-playground.js` when `?lov-editor-playground=true`.
- **Element identity:**
  - Format: `${filePath}:${lineNumber}:${col}:${instanceId}`. The instanceId comes from a per-node `WeakMap` counter, so a `.map()` render of one JSX line still gives distinct elements.
  - Source is resolved from a `data-tsd-source` attribute, else from `node[Symbol.for("__jsxSource__")]`, walking up parents.
  - Reverse lookup goes through `window.sourceElementMap`.
  - The legacy `data-lov-*` and `data-component-*` attribute names are still in its ignore list.

### Inferences
- The "opinion" in Lovable never lived in a script the user could fork. It lived in the template, the system prompt, the knowledge files, and the hosted bridge plus tagger pair. The bridge is pure plumbing, and a self-hosted builder can rebuild every part of it.
- `data-tsd-source` is very likely the source attribute of TanStack Devtools' Vite source inspector, used by the new TanStack Start template (inferred from the name and the June 2026 switch; not verified).
- The bridge grew from about 3 KB to 435 KB as Lovable moved editing into the preview: selection, inline text, annotations, tokens, component previews.

### Gaps
- No official Lovable documentation of the postMessage protocol exists. The message names above come from reading minified code, and payload shapes beyond what I quoted are not verified.
- Could not confirm how `lovable.js` gets injected today. The mid-2025 exported template's `index.html` no longer contains a script tag, which suggests the sandbox or dev server injects it.

## Q2. gpt-engineer's opinionated design: what it was, what worked, and what Lovable abandoned

### Takeaway
gpt-engineer was a fixed pipeline. It ran an optional single clarifying question, generated the **whole codebase in one response** in a strict `FILENAME + fenced code` format, wrote a `run.sh` entrypoint and executed it. "Improve" mode used unified diffs, salvaging the hunks that applied and retrying the rest twice. Its opinions lived in plain-text **preprompts** that users could override ("editing the preprompts is how you make the agent remember things between projects"). Lovable kept four ideas:
- an opinionated, controlled environment
- text instructions instead of training (knowledge files)
- a strict output format the platform parses
- a live preview to close the loop

It abandoned three:
- arbitrary stacks
- the one-shot "write everything" approach
- early autonomous agents

Agent loops came back only once models were good enough ("match the agent's freedom to the model's ability").

### Cited Findings
**The preprompts and the pipeline** — [preprompts](https://github.com/AntonOsika/gpt-engineer/tree/main/gpt_engineer/preprompts), [steps.py](https://github.com/AntonOsika/gpt-engineer/blob/main/gpt_engineer/core/default/steps.py)
- The preprompts folder holds: `clarify`, `entrypoint`, `file_format`, `file_format_diff`, `file_format_fix`, `generate`, `improve`, `philosophy`, `roadmap`.
- `philosophy`: "Almost always put different classes in different files… For NodeJS, you always create an appropriate package.json… Always add a comment briefly describing the purpose of the function definition… Python toolbelt preferences: pytest, dataclasses."
- `generate`: "Think step by step… First lay out the names of the core classes, functions, methods… You will start with the 'entrypoint' file, then go to the ones that are imported by that file… The code should be fully functional. No placeholders… Before you finish, double check that all parts of the architecture is present… finish with 'this concludes a fully working implementation'."
- `clarify`: "determine if anything needs to be clarified, do not carry them out. You can make reasonable assumptions, but if you are unsure, ask a single clarification question. Otherwise state: 'Nothing to clarify'."
- `file_format_diff`: "A program will apply the diffs you generate exactly to the code, so diffs must be precise and unambiguous!… KEEP THE NUMBER OF RETAIN LINES SMALL… EACH LINE IN THE SOURCE FILES STARTS WITH A LINE NUMBER… NEVER TRANSFER THESE LINE NUMBERS… ENSURE ALL CHANGES ARE PROVIDED IN A SINGLE DIFF CHUNK PER FILE."
- `entrypoint`: "Do not install globally. Do not use sudo. Do not explain the code, just give the commands."
- `steps.py` pipeline:
  - `gen_code` → `chat_to_files_dict`, then `gen_entrypoint` → `execute_entrypoint`.
  - The improve path is `improve_fn` → `salvage_correct_hunks` (validate and correct each hunk, apply the good ones). It retries failing diffs with the error text up to `MAX_EDIT_REFINEMENT_STEPS = 2` ("Only rewrite the problematic diffs…").
- CLI flags: `--improve`, `--lite`, `--clarify`, `--self-heal`, `--use-custom-preprompts`, `--llm-via-clipboard`, `--skip-file-selection`, `--azure`, `--model`, `--temperature` — [main.py](https://github.com/AntonOsika/gpt-engineer/blob/main/gpt_engineer/applications/cli/main.py)
- The README covers: an image directory for vision models; `bench` with APPS and MBPP datasets plus a `gpte-bench-template` repo; preprompts as the agent's "identity" and memory between projects — [README](https://github.com/AntonOsika/gpt-engineer)

**What Lovable kept and what it dropped** — [Anton Osika, Nov 4 2026](https://lovable.dev/blog/how-we-built-lovable-and-why-we-keep-rebuilding-it)
- Scope: "Focusing on greenfield projects… We narrowed the problem further by choosing an opinionated stack, dropping an early selector that let users choose between frontend stacks… The principle was simple: constrain the problem, control execution, and learn from the results."
- Autonomy, first try: "less-constrained agents would get stuck in technical rabbit holes… with no predictable finish time… We deleted almost all agent code and went back to one user request resulting in a rather predictable chain of tools… By late 2024, the main editing flow was a single response containing the requested file changes. Native tool calling wasn't reliable enough for us then, so we had the model wrap code in XML-like tags… no open-ended loop."
- Context selection: "We used fine-tuned tiny LLMs to identify the code each change depended on, including files that wouldn't need editing, and passed that context to the coding model."
- Training replaced by notes: "We planned to train models. Knowledge files + RAG worked better… engineers inspected chat logs from broken apps and wrote short notes explaining recurring mistakes… 'Never invent an icon name. If unsure, pick a generic one.' A retrieval step selected the relevant notes…" An early retrieval version "reduced the rate at which users got stuck by 5%". Anton called knowledge files a "scaling law".
- Speed: "sandboxes that retained each project's files and kept its development server running… Separate incremental TypeScript checks reused work from earlier checks… A coding agent's speed depends on how quickly it can check and correct its work."
- Later: "stateful sandboxes checkpoint the machine's memory, CPU state and disk", via "Camille: our framework for forking and merging entire running computers".
- **The late-2024 format, as leaked (Dec 2024):** "Use only ONE `<lov-code>` block to wrap ALL code changes… Use `<lov-write>` for creating or updating files (entire files MUST be written). Try to create small, focused files", with `// ... keep existing code (…)` placeholders. `<lov-add-dependency>` is "the only way you can modify package.json". The prompt embeds the whole template codebase with per-file nudges, e.g. "IMPORTANT: src/index.css is 101 lines long… consider asking you to refactor it" — [old leaked prompt](https://github.com/Tolga1452/ai-prompts/blob/main/Lovable/prompt.txt)

### Inferences
- The lineage runs straight from gpt-engineer's preprompts → Lovable's knowledge files → Lovable Skills (May 2026). Each step keeps "plain text, not training" and adds selection by relevance.
- gpt-engineer's `clarify` (at most one question, else "Nothing to clarify") is the opposite of feature 001's 27 rounds and 55 questions. It supports the prior "show, then ask" proposal.
- Diff salvage with retries was abandoned in favour of whole-file writes with `keep existing code` (merged by a model), and later line-range search/replace (`lov-line-replace`). Claude Code's `Edit` is already the modern form, so this part needs no copying.

### Gaps
- No primary source gives benchmark results for gpt-engineer itself on APPS or MBPP.
- No primary source says why the CLI was archived in May 2025, beyond the README pointing to aider and gptengineer.app.

## Q3. Lovable's opinionated template, lovable-tagger, knowledge, and the system prompt

### Takeaway
The template (until mid-2026) was Vite + React + TS with 49 shadcn/ui components over Radix, plus Tailwind, react-router, react-query and the tagger, with Supabase for the backend. Since June 2026, new projects use TanStack Start (SSR and server functions). **`lovable-tagger` changed design in Dec 2025.**
- **Before:** a Babel/magic-string transform stamped `data-lov-id="path:line:col"` and legacy `data-component-*` attributes into every JSX element.
- **Now (≥1.1.13):** it swaps `react/jsx-dev-runtime` for a wrapper. The wrapper attaches a callback ref that stores `{fileName, lineNumber, columnNumber, displayName}` on the DOM node under a Symbol, plus a `WeakRef` reverse map. It leaves no DOM attributes and skips SSR.
- It also exports the resolved Tailwind theme to `src/tailwind.config.lov.json`, which feeds the editor's client-side Tailwind generator.

The leaked Sep 2025 prompt constrains output for speed with these rules:
- never re-read files in "useful-context"
- batch every independent tool call
- prefer line-range search-replace with `...` ellipsis
- `// ... keep existing code` in writes
- small focused components
- "WRITE FILES AS FAST AS POSSIBLE"
- answers under 2 lines

It constrains the look with an extremely strict "design system is everything, never raw colors" rule.

### Cited Findings
**The template**
- An exported mid-2025 template (`vite_react_shadcn_ts`) has 49 files in `src/components/ui`. Its `vite.config.ts` uses `@vitejs/plugin-react-swc`, `server: {host: "::", port: 8080}`, `mode === 'development' && componentTagger()` and an `@` alias. Dependencies include 26 `@radix-ui/*` packages, `@tanstack/react-query`, `react-router-dom`, `class-variance-authority`, `tailwind-merge`, `tailwindcss-animate`, `lucide-react`, `sonner`, `zod`, `react-hook-form`, `recharts`, `vaul`, `cmdk`, `embla-carousel-react` and `next-themes`. Dev dependencies include `lovable-tagger` — [ghostwriternr/vite_react_shadcn_ts (a user export, not official)](https://github.com/ghostwriternr/vite_react_shadcn_ts)
- **Since June 2026:** "Previously we created Single-Page Apps (SPAs) built with React + Vite… Anything resembling backend logic… had to live in a separate edge function." New projects use TanStack Start, with "SSR, SSG, CSR per route, with integrated server functions". It was picked for being React, open, deployable anywhere, SSR for SEO, and having "end-to-end type safety, giving clearer guardrails for the AI". Published June 1, 2026 — [Lovable blog](https://lovable.dev/blog/building-apps-using-tanstack-start)
- The leaked Sep 2025 prompt still says: "Lovable projects are built on top of React, Vite, Tailwind CSS, and TypeScript… not possible… Next.js… Lovable also cannot run backend code directly… native integration with Supabase" — [x1xhlol/system-prompts-and-models-of-ai-tools, Lovable/Agent Prompt.txt](https://github.com/x1xhlol/system-prompts-and-models-of-ai-tools/blob/main/Lovable/Agent%20Prompt.txt). That repo is unofficial (GPL-3.0, 144k stars); its Lovable folder was last updated 2025-09-16, and the prompt itself says "Current date: 2025-09-16".

**lovable-tagger (npm)** — [npm registry](https://registry.npmjs.org/lovable-tagger), [1.3.5 tarball](https://registry.npmjs.org/lovable-tagger/-/lovable-tagger-1.3.5.tgz), [1.1.9 tarball](https://registry.npmjs.org/lovable-tagger/-/lovable-tagger-1.1.9.tgz)
- **Package facts:** MIT, author Emil Fagerholm, 59 versions. First release 2024-10-25; latest 1.3.5 on 2026-09-25. Peer dependency `vite >=5 <9`; dependencies `esbuild`, `tailwindcss@3`. The repository field points at the private monorepo `lovablelabs/lovable`, directory `npm-packages/tagger`. The README is stale (it still claims `data-component-id` and `npm install @test/plugin`).
- **Old design, ≤1.1.11 (Oct 2025):** depends on `@babel/parser`, `estree-walker` and `magic-string`, and transforms `.jsx/.tsx` files outside `node_modules`.
  - Each element gets `data-lov-id="${relativePath}:${line}:${col}" data-lov-name="${elementName}"`.
  - Legacy attributes: `data-component-path`, `-line`, `-file`, `-name`, and `-content`. The content one is URI-encoded JSON `{text, placeholder, className}` taken from static JSX.
  - It skips Fragments and three.js fiber/drei elements.
- **New design, ≥1.1.13 (Dec 2025):** the plugin `resolveId`s `react/jsx-dev-runtime` to a virtual module that wraps `jsxDEV`.
  - On the server (`typeof window === "undefined"`) it passes through untouched.
  - For host elements it injects a callback `ref` that sets `node[Symbol.for("__jsxSource__")] = {fileName, lineNumber, columnNumber, displayName}`. It registers `WeakRef(node)` in `window.sourceElementMap` under `file:line:col`, then chains to the user's ref.
  - For custom components it tags the rendered root node with the call site, but only if nothing tagged it first.
  - It cleans sandbox path prefixes (`dev_server`, `sandbox-scheduler/sandbox`).
- **Second feature:** `tailwindConfig`. For Tailwind v3 it bundles `tailwind.config.ts` with esbuild and runs `resolveConfig`. For v4 it loads `@tailwindcss/node` `__unstable__loadDesignSystem` and reads the namespaces `--color`, `--breakpoint`, `--spacing`, `--radius`, `--font` and `--opacity`. It writes `src/tailwind.config.lov.json` and rewrites it on changes.
- **Gating:** both features are off unless `LOVABLE_DEV_SERVER === "true"`.

**How Visual Edits used it** (Mar 13, 2025; built in three weeks) — [How we built Visual Edits](https://lovable.dev/blog/visual-edits)
- "At compile-time, each JSX component generated by our AI receives a unique, stable ID through our custom Vite plugin."
- "We synchronize the project's code entirely into the browser, representing it as an Abstract Syntax Tree (AST)… Babel and SWC provide excellent libraries."
- Edits are "optimistically applied by a client-side Tailwind generator that intelligently reads custom configurations".
- The stated goals included "eliminating network roundtrips during iteration" and "precise, targeted changes without requiring AI intervention".
- On save: "Clean… JSX/TSX is generated from the modified AST; Diffs are computed to update only precisely modified lines; Changes are securely pushed…; An HMR event is immediately triggered."
- The same post: previews then ran on "over 4,000 instances on fly.io".

**Visual Edits in 2026 docs**
- It is now a "Preview toolbar" with modes:
  - **Select**: click one or more elements; they attach to the chat input as references; you then type a prompt.
  - **Text**: inline edits "without writing a prompt". **100 free inline text edits per account per rolling 24 h, and 2,000 per workspace**; beyond that they are "treated as standard build" usage.
  - **Draw**: a sketch is sent as an annotated screenshot.
  - **Comment**: pinned threads.
- Inline text edits sent mid-task "run as their own request after the current task" — [docs: Visual edits / preview toolbar](https://docs.lovable.dev/features/visual-edit)

**Knowledge and Skills**
- Project and workspace **knowledge** are "always on" text fields. **Skills** (May 18, 2026) follow Anthropic's SKILL.md format. Lovable picks a skill by "only… the description"; supporting files load only when linked and needed — [Introducing skills](https://lovable.dev/blog/introducing-skills)

**The leaked Sep 2025 prompt: speed rules, verbatim** — [Agent Prompt.txt](https://github.com/x1xhlol/system-prompts-and-models-of-ai-tools/blob/main/Lovable/Agent%20Prompt.txt)
- "MAXIMIZE EFFICIENCY: …always invoke all relevant tools simultaneously. Never make sequential tool calls when they can be combined."
- "NEVER READ FILES ALREADY IN CONTEXT: Always check 'useful-context' section FIRST and the current-code block."
- "BE CONCISE: You MUST answer concisely with fewer than 2 lines of text."
- "DEFAULT TO DISCUSSION MODE… Only proceed to implementation when they use explicit action words." But for the first message: "it is likely the user wants you to just write code."
- "Prefer using the search-replace tool rather than the write tool. Create small, focused components… Avoid fallbacks, edge cases, or features not explicitly requested."
- "For debugging, ALWAYS use debugging tools FIRST" (`read-console-logs`, `read-network-requests`).
- First message: "Start with the design system. This is CRITICAL… Edit the `tailwind.config.ts` and `index.css`… WRITE FILES AS FAST AS POSSIBLE. Use search and replace tools instead of rewriting entire files… Never implement a feature to switch between light and dark mode."
- Design: "CRITICAL: The design system is everything. You should never write custom styles in components… You never use classes like text-white, bg-white… USE SEMANTIC TOKENS… ALWAYS use HSL colors in index.css… Create variants in the components you'll use. Shadcn components are made to be customized!" Also: "You often make mistakes having white text on white background."
- Response format: custom `lov-` XML tags render UI in the chat; Mermaid is allowed.

**The leaked Sep 2025 tools** — [Agent Tools.json](https://github.com/x1xhlol/system-prompts-and-models-of-ai-tools/blob/main/Lovable/Agent%20Tools.json)
- `lov-view`, `lov-search-files`, `lov-write`, `lov-line-replace`, `lov-rename`, `lov-delete`, `lov-copy`, `lov-add-dependency`, `lov-remove-dependency`, `lov-download-to-repo`, `lov-fetch-website`, `lov-read-console-logs`, `lov-read-network-requests`
- `websearch--web_search`, `imagegen--generate_image/edit_image`, `document--parse_document`, `secrets--add_secret/update_secret`, `security--run_security_scan/get_security_scan_results/get_table_schema`, `supabase--docs-search/docs-get`, `stripe--enable_stripe`, `analytics--read_project_analytics`
- `lov-line-replace` is "the PREFERRED and PRIMARY tool". It takes `search`, `first_replaced_line`, `last_replaced_line` and `replace`. For more than ~6 lines, "use ellipsis (...)… writing fewer lines is faster". For parallel edits to one file, "always use the original line numbers".
- `lov-write`: "Any unchanged code block over 5 lines MUST use '// ... keep existing code'… be as lazy as possible with your writes… create all of them at once."

### Inferences
- **Lovable moved from DOM attributes to refs plus a Symbol** in Dec 2025, half a year before the SSR (TanStack Start) template. The likely reasons: attributes pollute the DOM, change SSR output, and miss host elements rendered inside library components. The ref approach gives columns, display names and many-to-one instance lookup for free. Lovable states no rationale.
- For DesignRalph (Next 16 SSR), the current `data-src="file:line"` attribute approach is the *older* Lovable design. It still works, and it has one real advantage: agents and Playwright can grep and select it. Its missing piece is the column and instance disambiguation that Lovable added.
- Lovable's "speed" rules are mostly about **not reading and not writing**. They are cheap to copy into DesignRalph's builder and chat prompts.

### Gaps
- No official template repo exists. The `lovable-dev` GitHub org lists no public repos, and `lovablelabs` hosts `oj`, `mcp` and infrastructure repos but not the template — [lovablelabs org](https://github.com/lovablelabs).
- No confirmation that the 2025 "style panel" (direct Tailwind class editing with no model) still exists. The 2026 docs describe Select, Text, Draw and Comment, plus "Design systems", "Themes" and "Custom fonts" pages that I did not read.
- No leaked prompt newer than Sep 2025 was found.

## Q4. Lovable's current architecture (2025–2026)

### Takeaway
Lovable is now a multi-agent platform:
- a builder agent per project, with read-only subagents on cheaper models
- a workspace-level "Chats" agent that sends work to project builders through durable inboxes
- an event-sourced "Trajectory System" and an "Agent Control Plane"
- a multi-provider LLM router that keeps each project on one provider chain for minutes so the prompt cache stays warm

Previews moved Fly.io → Modal → OJ, a Rust, Vite-compatible dev server that halved open-to-usable time to 8.0 s median. Lovable publishes **no per-edit latency**. Billing: Plan mode messages cost 1 credit each (plus subagent research); Build mode is usage-based.

### Cited Findings
**Modes**
- **Lovable Agent** (Jul 23, 2025): "reducing errors by 91%". $100M ARR "8 months since our first $1M" — [Lovable Agent](https://lovable.dev/blog/agent)
- Lovable 2.0 (Apr 24, 2025) brought a "Chat Mode Agent that doesn't make edits", Dev Mode (direct code editing), multiplayer, a security scan, and "Visually edit any styles" — [Lovable 2.0](https://lovable.dev/blog/lovable-2-0)
- Chat Mode and Follow-up questions (Dec 5, 2025): "By default, Lovable still jumps straight into building from your initial prompt… when Lovable needs clarification, it will ask" — [blog](https://lovable.dev/blog/chat-mode-and-questions)
- Docs (2026) name **Plan mode** and **Build mode**. "Plan mode never modifies your code. A Plan mode message costs 1 credit, plus the cost of any subagent research." "Build mode pricing is usage-based… Stopped Build mode requests are charged based on the work completed so far." One credit balance covers build, chat (with its own per-message price and a daily allowance), Cloud and AI. Monthly credits roll over and expire after 2 months — [Credits and usage](https://docs.lovable.dev/introduction/plans-and-credits)
- "A smarter Lovable" (Jan 28, 2026): "71% better at solving complex tasks" — [blog](https://lovable.dev/blog/a-smarter-lovable)

**Agents and orchestration**
- **Subagents** are read-only: "The one thing they can't do is change your code. That part stays with the main agent… each subagent gets its own context window… The main agent waits while they work, then gets a summary… lighter work gets routed to faster, cheaper models." Usually more than one runs at a time — [Introducing subagents](https://lovable.dev/blog/subagents-in-lovable)
- **Chats, the Trajectory System and the Agent Control Plane:**
  - Scale: "roughly half a billion events, covering about 2.6 million user turns" per weekday.
  - An append-only, forkable history modelled on Git, with a single parent per event; forks are free, and there are no merges.
  - "Each agent's model context is built from that history, rather than treating the history itself as a prompt."
  - Compaction is asynchronous, on a side trajectory.
  - Streaming uses non-persisted `PartialOpened` and `PartialDeltas`.
  - Each agent has two logs, an inbox and its trajectory. "Whenever the agent runs, it looks at the inbox… at the start of a run and again at every iteration boundary, so a message that arrives mid-response is picked up as an interjection."
  - Every interaction is "append a message to the recipient's inbox, then send an activation". Agents suspend and resume at iteration boundaries on any node.
  - The Chats agent runs per workspace, "tuned for fast, open-ended conversation rather than for building". It calls `send_message_to_project`; "Several send_message_to_project calls in one turn run the projects in parallel."
  - Source: [Inside Chats: How Lovable's Agents Work Together](https://lovable.dev/blog/how-lovable-agents-work-together)
- **Model independence** (Aug 11, 2026): a dedicated team shapes "the instructions, tools, and project context" per model. "The control plane can then assign different parts of the build to different models." In one eval: "a model kept re-reading files that were already in context… We gave it different instructions: trust the context, trust the edit result, and skip the redundant tool calls." — [The model picker is a dead end](https://lovable.dev/blog/the-model-picker-is-a-dead-end)

**Model routing and caching**
- Peak traffic is "above a billion tokens per minute" across providers "(e.g., Anthropic, Vertex, Bedrock)". The design uses multiple fallback chains sampled by weight, and each project keeps its chain "for the next few minutes… which preserves prompt caching across turns".
- Every 30 s each provider gets `score = successes − 200 × errors + 1`, fed into a PID controller that targets ~0.5% errors.
- Provider "rate limits… are primarily defined in terms of the number of non-cached tokens".
- Source: [Routing billions of tokens per minute](https://lovable.dev/blog/routing-billions-of-tokens-per-minute)

**Models and speed**
- **Opus 5.5** (Sep 22, 2026): "same results as Opus 5 while finishing in a third to half fewer steps… gathers context in one pass, makes fewer and more complete edits, and doesn't circle back". Output tokens fell 37–64% on iterative fixing and verification — [blog](https://lovable.dev/blog/opus-5-5-now-in-lovable)
- **Cerebras** (Aug 5, 2026): "We will move onto dedicated Cerebras capacity in phases starting with our most latency-sensitive workloads". More than 50M projects since Nov 2024 — [blog](https://lovable.dev/blog/cerebras-partnership). The Nov 4, 2026 post says 70M+ projects.

**Preview infrastructure**
- Fly.io: "over 4,000 instances" (Mar 2025) — [Visual Edits post](https://lovable.dev/blog/visual-edits)
- **Modal:**
  - Sandbox orchestration code went "from 15,000 lines… to just 700 lines".
  - Over one promotional weekend: "over 1 million sandboxes, powering up to 20,000 concurrent sandboxes at peak".
  - The page title "Scaling to 1 million concurrent sandboxes" conflicts with that 20k-concurrent figure in the body.
  - Source: [Modal case study](https://modal.com/blog/lovable-case-study)
- **OJ** (Sep 15, 2026):
  - "around a million sandboxes a day". OJ is "a single Rust binary that runs your app the way Vite does", running real Vite plugins through a bridge plus a Node sidecar for server code.
  - "a burst of edits is coalesced into one consistent update… updates can be held and released as one batch".
  - Production, median: open→usable **17.4 s → 8.0 s**, sandbox acquisition **14.5 s → 3.0 s**. Dev-server p90: **15.8 s → 9.6 s**. About **6.5× less memory**. Synthetic benchmark: ~4× faster cold start.
  - Rolled out gradually — [Faster previews, soon powered by OJ](https://lovable.dev/blog/faster-previews-oj)
  - Repo: [lovablelabs/oj](https://github.com/lovablelabs/oj), MIT, 630 stars, pushed 2026-11-04.
- **Lovable Cloud** (Sep 29, 2025): built-in DB, auth, storage and AI with no external dashboards; free usage up to $25/month; Lovable AI on Gemini — [blog](https://lovable.dev/blog/lovable-cloud)

**Pricing**
- Third-party: Pro at **$25/month for 100 credits**, Business $50. Sources disagree on daily-credit stacking and top-up prices — [eesel.ai](https://eesel.ai/blog/lovable-pricing), [banani.co](https://www.banani.co/blog/lovable-pricing-and-credits), [vp0.com](https://vp0.com/blogs/lovable-pricing-plans-2026/). Not confirmed from `lovable.dev/pricing`, which renders client-side.

### Inferences
- Lovable's 2026 speed work is in four places: cold start (OJ), steps per edit (models, "trust the context"), cache affinity, and edits that need no model (inline text, drawn annotations). None of it needs exotic infrastructure on a single-user self-hosted box.
- DesignRalph's warm `next dev` already gives what OJ buys Lovable at scale.
- The Chats → project builder design (inbox + activation + progress notifications, several projects in parallel) is the same shape as "feature chat sends boxes to background builders and keeps talking". Lovable built it as a durable primitive, not ad hoc.

### Gaps
- No measured per-edit latency from Lovable (time from prompt to first HMR, or time per Visual Edit save).
- No official plan price table could be read.
- Model mix per task is not disclosed.
- Fast-apply vendors (Relace, Morph) were not re-verified this pass.

## Q5. What DesignRalph could copy (cost, build effort, pros, cons, fit)

### Takeaway
DesignRalph already copied Lovable's core trick. `packages/design-kit/src/jsx-dev-runtime.ts` swaps React's dev JSX runtime to stamp `data-src="file:line"`, and `pick.ts` posts `design-kit:pick` to one configured parent origin and never to `'*'`. The highest-value additions, all $0 in licences and all S or M, are:
1. **A runtime bridge** (errors, console, network failures, URL, "edit visible" signal) feeding the chat agent.
2. **Live token preview** via CSS custom-property snapshots. CSS Modules on tokens fit this better than Lovable's Tailwind does.
3. **No-model inline text edits** written back with a parser.
4. **An opinionated speed and design contract** in the prompts (Lovable's rules plus gpt-engineer's one-question clarify).
5. **Column and instance in `data-src`**.

Lower value or poor fit: switching to refs plus a Symbol, OJ-style edit batching, fast-apply models.

### Cited Findings
- DesignRalph's stamping: `sourceAttribute` returns `${fileName}:${lineNumber}`. The column is not included, and elements like `html/head/meta/script` are excluded. The overlay resolves picks with `closest('[data-src]')` — local files `packages/design-kit/src/jsx-dev-runtime.ts` and `packages/design-kit/src/overlay.tsx`.
- Picks are posted only to `DESIGN_KIT_PARENT_ORIGIN`, with "a pick is never posted to every origin (`'*'`)" — local file `packages/design-kit/src/pick.ts`
- Lovable's equivalents, for comparison:
  - IDs are `file:line:col:instanceId` in `lovable.js`. Tokens apply live via `DS_TOKEN_SNAPSHOT`. Inline text goes through `ELEMENT_TEXT_UPDATED`. Errors and console go through `RUNTIME_ERROR`, `CONSOLE_OUTPUT` and `NETWORK_REQUEST`. Edit visibility comes through `HMR_UPDATE_APPLIED` — [lovable.js](https://cdn.gpteng.co/lovable.js)
  - Inline text edits are free (100 per 24 h): Lovable treats them as edits that need no model — [docs](https://docs.lovable.dev/features/visual-edit)
  - The "trust the context, trust the edit result" fix comes from the [model picker post](https://lovable.dev/blog/the-model-picker-is-a-dead-end). The rules "never re-read useful-context", "batch tool calls" and "WRITE FILES AS FAST AS POSSIBLE" come from the [leaked prompt](https://github.com/x1xhlol/system-prompts-and-models-of-ai-tools/blob/main/Lovable/Agent%20Prompt.txt).
  - Context chosen ahead of time ("fine-tuned tiny LLMs to identify the code each change depended on") and knowledge files distilled from failure logs come from [Anton Osika, Nov 2026](https://lovable.dev/blog/how-we-built-lovable-and-why-we-keep-rebuilding-it).
  - gpt-engineer's `clarify`: "ask a single clarification question. Otherwise state: 'Nothing to clarify'" — [preprompts/clarify](https://github.com/AntonOsika/gpt-engineer/blob/main/gpt_engineer/preprompts/clarify)

### Inferences (the copy list; money is $0 unless noted; build size is for this repo)

**(a) A bridge script inside the design kit overlay** (Lovable `gptengineer.js` Oct 2024 + `lovable.js` health subset)
- **What:**
  - In design mode only, a client module posts `{runtime-error, unhandled-rejection, console (warn/error, batched 250 ms), fetch non-2xx/failed, url-changed, blank-dom}` to the parent origin.
  - The harness UI forwards them to the feature chat as one compact "preview health" note per turn.
  - Add an "edit visible" signal after HMR for timing (time from agent edit to pixel).
- **Cost:** S for errors, console, URL and blank-DOM (about 150–250 LOC plus Vitest). M with network capture and the chat-side plumbing.
- **Pros:**
  - The chat agent learns about a broken box without a Playwright run or the user describing it. Lovable's prompt tells the agent to "use debugging tools FIRST".
  - It gives the "time to first visible change" metric the prior proposal wants.
- **Cons:**
  - It overlaps with Next's own dev error overlay.
  - Network bodies may carry secrets: log only status, URL and method in design mode.
  - Turbopack has no `vite:afterUpdate` event. A MutationObserver plus `requestAnimationFrame` settle, or Next's HMR client internals (unverified), would be needed.
- **Fit:** high. The existing origin discipline in `pick.ts` is the same pattern Lovable uses.

**(b) A tagger for Next 16, in the form of an upgrade to the existing `data-src`**
- **What:** stamp `file:line:col`, since `columnNumber` is in the same `source` object, and add an instance index on the client (a WeakMap counter) so a `.map()` list item or two elements on one line are distinct.
- **Optional:** add Lovable's ref plus `Symbol.for('__jsxSource__')` plus a `WeakRef` reverse map, so the overlay can "highlight all instances of this JSX" and SSR stays untouched.
- **Cost:** S for the column; S–M for the reverse map.
- **Pros:** exact write-back targets for (c) and (d); no ambiguity when several elements share a line.
- **Cons:**
  - Changing the attribute format touches the overlay, pick messages, tests and any design-test selectors.
  - Full ref-based tagging would lose the greppable DOM attribute that agents and Playwright use. Keep the attribute.
- **Fit:** high for the column; low priority for refs.

**(c) No-model inline text edits** (Lovable's Text mode)
- **What:** double-click a stamped element → `contentEditable` → on Enter or blur, post `{src, textNodeIndex, text}` to a design-mode route. The route rewrites the JSX text node at `file:line:col` with a parser and writes the file; Turbopack hot-reloads it.
  - Parser options: Babel and `recast`, `ts-morph`, or SWC. Lovable names Babel and SWC.
  - When the text comes from a stub's JSON, write the stub JSON instead. DesignRalph's declared stubs make this mapping possible where Lovable's runtime data does not.
  - Log each edit as a decision with an `(user-edit)` tag.
- **Cost:** M (parser, write route, overlay UI, tests). One parser dependency is justified as "behaviour agents get subtly wrong" (safe AST edits).
- **Pros:**
  - Copy tweaks take about 1 s and zero model turns. Lovable rations these at 100 free per day, so it treats them as worth giving away.
  - It also removes some question rounds.
- **Cons:**
  - Works only for literal JSX text or stub strings. Interpolated or computed text must fall back to the agent.
  - It must refuse edits outside design mode and outside the workspace.
- **Fit:** high.

**(d) Live token and style preview on CSS Modules** (Lovable's `DS_TOKEN_SNAPSHOT` plus the 2025 style panel)
- **What:** the overlay sends `{--token: value}` overrides; the page injects one `<style>`, and the change is instant with no rebuild. "Save" writes the tokens file. Check overlap with the existing tweaks (`tweaks.json`) first. A further step: map a selected element's CSS-Module class to its `.module.css` rule, which is parseable in dev from Next's generated class names (unverified), and edit the declaration with PostCSS, restricted to token values.
- **Cost:** S for token snapshots; M/L for rule edits.
- **Pros:**
  - Lovable needs a client-side Tailwind generator plus the extracted config (`tailwind.config.lov.json`) to preview. DesignRalph's tokens are already CSS variables, so the preview is native and simpler.
  - "Tokens only" enforcement drops out naturally.
- **Cons:**
  - A rule edit changes every element that uses that class. That is arguably correct for a design system, but surprising to users.
  - Media queries and states complicate rule edits.
- **Fit:** very high for tokens; medium for rule edits.

**(e) An opinionated prompt and template contract** (gpt-engineer preprompts → Lovable knowledge and prompt)
- **What:** a short "frontend contract" block, shared by feature-chat and frontend-builder, built from verified Lovable and gpt-engineer rules:
  - The relevant files, tokens, stub JSON and decisions are in your brief: do not re-read them.
  - Make independent tool calls in parallel.
  - Prefer Edit to Write.
  - Small focused components.
  - Tokens only, no raw colours; add variants to shared components rather than one-off styles.
  - First box: design system first.
  - Trust the edit result; no re-check loop.
  - Replies of two lines or fewer.
  - At most one clarifying question per box, otherwise proceed and log assumptions.
  - File-length nudges ("X is N lines; propose a split").
- **Cost:** S.
- **Pros:** proven at Lovable's scale; costs nothing; targets the measured waste (37–63 file reads per builder, xhigh thinking).
- **Cons:**
  - It may conflict with Claude Code's own system prompt and the grill-me cadence.
  - Lovable's "default to discussion mode" contradicts the prior "show, then ask" proposal. Lovable itself moved to "build by default" (Dec 2025 post), so copy that, not the Sep 2025 discussion default.
- **Fit:** high.

**(f) Pre-packed context, Lovable's "useful-context"**
- **What:** a deterministic packer. From the box's `data-src` files and the decision IDs it touches, it builds a context pack (file contents, tokens, stub JSON, component list) for the builder or chat turn. Lovable once used tiny fine-tuned models for this; a script is enough here.
- **Cost:** S–M.
- **Pros:** attacks cold-start reads directly.
- **Cons:** the pack goes stale once edits land, so rebuild it per turn.
- **Fit:** high.

**(g) Knowledge files from failure logs** (Lovable's "scaling law")
- **What:** a retro step turns each recurring builder or loop failure into a one-line rule ("Never invent an icon name" style). Each rule lands in the skill or AGENTS.md that is loaded by description.
- **Cost:** S, as a process; the `ralph-loop-retro` skill already exists.
- **Pros:** compounding; Lovable reports a 5% drop in "stuck" from an early version.
- **Cons:** rules accumulate; they need pruning.
- **Fit:** high.

**(h) Read-only research subagents, the main agent writes, and inbox-style progress**
- **What:** this is already in the prior proposal; it is verified again here. Lovable's Chats additionally shows the pattern for parallel builders reporting progress into the parent's inbox at iteration boundaries. Claude Code's background agents plus SendMessage are the local analogue.
- **Cost:** S–M.
- **Fit:** high.

**(i) An isolated component and state preview route** (Lovable's `/__component/preview/`)
- **What:** a design-mode route renders one component with a chosen stub state. It serves the states pass and screenshots without navigating the app.
- **Cost:** S–M.
- **Fit:** medium–high, since Next's app router can host `/__design/...`.

**(j) Drawn annotations to a screenshot to the chat** (Lovable's Draw mode)
- **What:** the overlay draws shapes, captures a screenshot (Lovable bundles `snapdom`, licence not checked) and attaches the image to the chat message.
- **Cost:** M.
- **Pros:** spatial requests without words; aims at the 40% of time the user spent answering questions.
- **Cons:** costs vision tokens; adds UI complexity.
- **Fit:** medium.

**(k) Prebuilt shared components in `templates/next-mysql`** (Lovable's 49 preinstalled shadcn components plus "customize variants")
- **What:** Base UI wrappers with CSS Modules on tokens, so builders compose instead of writing from scratch.
- **Cost:** M–L (20–30 components).
- **Fit:** high with the stack; the effort is real.

**Skip:**
- OJ-style batching of edit bursts: Turbopack is not controllable, and HMR is already sub-second (L, low value).
- Fast-apply models: a paid API (Morph or Relace), and Claude Code's Edit is already search-and-replace.
- Event-sourced trajectories: a platform-scale need, not one a single-user harness has.

### Gaps
- Not verified: how to hook "HMR applied" in Next 16 Turbopack from client code.
- Not verified: whether CSS-Module class names in Next 16 dev reliably encode file and class for reverse mapping.
- Not verified: `snapdom`'s licence.
- Not measured: how many of feature 001's 115 decisions were pure copy or token tweaks that (c) or (d) would have removed. A reviewer could count them from `04-decisions-and-questions.md`.
