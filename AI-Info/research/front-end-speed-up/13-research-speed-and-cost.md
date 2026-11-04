# Speed levers for the agent loop itself: models, fast-apply, Claude Code and Pi settings, subscriptions, and cost

Researched 2026-11-04. Builds on `AI-Info/research/front-end-speed-up/` (00, 01, 03, 07, 08). Local evidence comes from the repo, the running container and the session transcripts in `/home/app/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code0/`. Every dollar figure is at Anthropic API list price unless marked otherwise. Nothing in the repo was changed.

## Q0. Effort verdict: since the rebuild, does `CLAUDE_EFFORT` only feed `--effort` for the main session, with subagents keeping their frontmatter `effort`?

### Takeaway
Yes, mostly, but the premise needs one correction. `CLAUDE_EFFORT` is not an input at all. Claude Code exports it to Bash and hooks to report the current turn's effort. The image is rebuilt and no longer sets `CLAUDE_CODE_EFFORT_LEVEL`. A live probe of `frontend-builder` today ran on `claude-sonnet-5-5` and sent `"output_config":{"effort":"medium"}`, so builders now keep their frontmatter. What stays at `xhigh`: the main chat (the `cdv` alias passes `--effort xhigh`), any subagent on the main model that has no `effort` of its own (Explore, general-purpose), and the Pi engine (`defaultThinkingLevel: xhigh`).

### Cited Findings
- Commit `8f11156` removed `ENV CLAUDE_CODE_EFFORT_LEVEL=xhigh` from the Dockerfile. It changed the `cdv` alias to `claude --dangerously-skip-permissions --verbose --effort xhigh`, with the message "CLAUDE_CODE_EFFORT_LEVEL overrides every subagent's effort frontmatter; --effort sets only the main session." — `git show 8f11156` (`Code0/Dockerfile`, `Code0/docker_setup/setup-shell.sh`)
- The current Dockerfile sets only `ENV CLAUDE_CODE_DISABLE_ADAPTIVE_THINKING=1`, with no effort variable. PID 1's environment contains `CLAUDE_CODE_DISABLE_ADAPTIVE_THINKING=1` and no `CLAUDE_CODE_EFFORT_LEVEL`, so the image is rebuilt. The main `claude` process (PID 122) runs as `claude --dangerously-skip-permissions --verbose --effort xhigh`. — `/proc/1/environ`, `ps` in the container (`Code0/Dockerfile` line 44)
- `CLAUDE_EFFORT` is an output variable. The Claude Code 2.1.318 binary describes the effort field as "Active effort level for the current turn … after any silent downgrade for the selected model. Also exposed to hook commands and Bash as the CLAUDE_EFFORT env var." The child-env code sets `CLAUDE_EFFORT=e.effortLevel`. The public model-config page doesn't mention `CLAUDE_EFFORT`. — strings in `/home/app/.npm-global/lib/node_modules/@anthropic-ai/claude-code/bin/claude.exe`; [model config](https://code.claude.com/docs/en/model-config)
- Effort precedence, first match wins: 1) the `CLAUDE_CODE_EFFORT_LEVEL` env var, 2) a level picked in the session (`/effort`, `/model`), 3) `--effort`, 4) settings (`modelSettings` / `effortLevel`), 5) the model default. Opus 5.5, Sonnet 5.5 and Haiku 5.5 default to `medium`. — [model config](https://code.claude.com/docs/en/model-config)
- "On the main conversation's model, a subagent or teammate with no `effort` of its own runs at the level you pick in the session or set with `--effort`. On another model, that level doesn't apply. To pick a subagent's level, set `effort` in its definition." Frontmatter `effort` "Overrides the session effort level, but not the `CLAUDE_CODE_EFFORT_LEVEL` environment variable." A per-invocation `effort` parameter overrides the frontmatter and survives a resume. — [model config](https://code.claude.com/docs/en/model-config); [subagents](https://code.claude.com/docs/en/sub-agents)
- Probe run today: a `frontend-builder` told to reply OK used 0 tools in 1.7 s. Its transcript has `"model":"claude-sonnet-5-5"` and `"output_config":{"effort":"medium"}` (`agent-a578247614981288f.jsonl`). In the same session, the general-purpose research agents (no `effort`, Opus) all show `"effort":"xhigh"`. — `~/.claude/projects/…/34faf7d5…/subagents/`
- In feature 001 (pre-rebuild), all 12 subagents, Explore included, ran at `xhigh`. — transcripts of session `734477d4`; `front-end-speed-up/03-subagents.md`
- `CLAUDE_CODE_DISABLE_ADAPTIVE_THINKING=1` "Has no effect on … Sonnet 5 and later, Haiku 5.5, or Opus 4.7 and later, which always use adaptive reasoning." So the remaining Dockerfile line is inert for every model the harness uses. — [env vars](https://code.claude.com/docs/en/env-vars)
- The Ralph loop's Pi engine is configured with `"defaultProvider": "openai", "defaultModel": "gpt-6.1-sol", "defaultThinkingLevel": "xhigh"`, and `RALPH_ENGINE` defaults to `pi`. — `Code0/.pi/settings.json`; `Code0/bootstrap/ralph-loop.sh` line 59
- On Opus 5.5, Sonnet 5.5, Haiku 5.5 and Fable 5.1, with an API key or a subscription, changing effort mid-session keeps the prompt cache. — [prompt caching](https://code.claude.com/docs/en/prompt-caching)

### Inferences
- The xhigh root cause in `08-proposal-instant-chat.md` is fixed for `frontend-builder`. Builders now run at medium, which is also Sonnet 5.5's default.
- The main chat still runs at xhigh, above the Opus 5.5 default of medium. Explore subagents spawned from it inherit xhigh as well. The next S-sized lever is the `cdv` alias: change `--effort xhigh` to `medium`. Or run `/effort medium` at the start of a feature chat (cache-safe on Opus 5.5), and give Explore an explicit `effort`.
- `ralph-tdd-worker`, `ralph-e2e-worker` and `ralph-design-test-writer` declare `model: sonnet` and no `effort`. Sonnet is not the main model, so `--effort` doesn't reach them, and they should run at Sonnet's default medium. This is not probed.

### Gaps
- No real builder run since the rebuild has been measured, so the medium-effort time saving is still an estimate (see Q5).
- I didn't check whether `ralph-loop.sh` passes `--effort` to the `claude` it launches.

## Q1. Claude Code levers as of late 2026: fast mode, effort, per-subagent model/effort, background and warm subagents, caching, streaming, hooks, headless

### Takeaway
Docs confirm every lever in `07-research-claude-code-levers.md` that matters, with one correction: the subagent cache TTL is now set globally with `subagentPromptCacheTtl`, not only in frontmatter. Fast mode is the only pure-speed lever with a cash price. It runs Opus up to 2.5x faster at 2x the per-token price, and on a subscription it is billed only from usage credits, never against plan limits.

### Cited Findings
- **Fast mode:** "up to 2.5x faster at a higher cost per token … not a different model … identical quality." Supported on Opus 5.5, Opus 5 and Opus 4.8. "It is not available on Sonnet, Haiku, or other models." It costs $8/$40 per MTok input/output on Opus 5.5 ($10/$50 on Opus 5 and 4.8). — [fast mode](https://code.claude.com/docs/en/fast-mode)
- **Fast mode billing on a subscription:** "For Claude Code users on subscription plans (Pro/Max/Ultra/Team/Enterprise), fast mode is available via usage credits only and not included in the subscription rate limits." Also: "Fast mode usage draws directly from usage credits, even if you have remaining usage on your plan." — [fast mode](https://code.claude.com/docs/en/fast-mode)
- **Fast mode and the cache:** the first time fast mode is turned on, "you pay the full fast mode uncached input token price for the entire conversation context." Fast and standard speeds keep separate caches. Headless use needs `claude -p --settings '{"fastMode": true}'`. Fast mode has its own rate limits and falls back to standard speed when they're hit. — [fast mode](https://code.claude.com/docs/en/fast-mode); [prompt caching](https://code.claude.com/docs/en/prompt-caching)
- **Effort and quality:** "At a lower level, Claude returned a starting point sooner, which fits work where you review each result and steer the next step." `max` "is prone to overthinking." Fast mode and lower effort combine: "use fast mode with a lower effort level for maximum speed on straightforward tasks." — [model config](https://code.claude.com/docs/en/model-config); [fast mode](https://code.claude.com/docs/en/fast-mode)
- **Subagent frontmatter:** the fields include `model` (sonnet, opus, haiku, fable, a full ID, or inherit), `effort`, `skills` (full content preloaded), `maxTurns`, `background`, `isolation: worktree`, `omitClaudeMd` (v2.1.271+), and `experimental.cacheTtl: 5m|1h` (v2.1.248+; a `1h` is ignored while the subscription is drawing on usage credits). Model order: invocation param, then frontmatter, then `CLAUDE_CODE_SUBAGENT_MODEL`, then the main model. — [subagents](https://code.claude.com/docs/en/sub-agents)
- **Background and warm subagents:** "With nothing configured, a subagent that Claude spawns from your main conversation starts in the background." `SendMessage` to a completed subagent "resumes in the background without a new Agent invocation" and "can keep reading the prompt cache the original run warmed." — [subagents](https://code.claude.com/docs/en/sub-agents)
- **Cache TTL buckets:** on a subscription within plan usage, the main conversation (interactive, `-p` and Agent SDK turns) gets a 1-hour TTL, and subagents, forks and compaction get 5 minutes. With an API key or usage credits, everything gets 5 minutes. Overrides: `promptCacheTtl` / `CLAUDE_CODE_PROMPT_CACHE_TTL` (main) and `subagentPromptCacheTtl` / `CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL` (everything else), both v2.1.242+. — [prompt caching](https://code.claude.com/docs/en/prompt-caching)
- Measured in feature 001: the main session wrote only 1-hour cache (268,190 tokens `ephemeral_1h`), and builders wrote only 5-minute cache (1,025,848 `ephemeral_5m`). This matches the documented buckets. — usage fields in the `734477d4` transcripts, summed by script
- **What breaks the cache:** switching model (including a skill whose frontmatter names another `model`, and `opusplan` plan toggles), changing effort on non-5.5 models, toggling fast mode, adding or removing MCP servers when tools aren't deferred, compaction, and upgrading Claude Code. Cache-safe: editing files, editing CLAUDE.md (doesn't apply until `/clear`), permission mode, output style (v2.1.251+), skills, `/rewind`, spawning subagents. — [prompt caching](https://code.claude.com/docs/en/prompt-caching)
- **Forks vs. fresh subagents:** "A fork … inherits the parent's system prompt, tools, and conversation history exactly, so its first request reads the parent's cache." A fresh subagent "starts fresh and may need time to gather context." Workflow fan-outs hold same-prefix agents up to 5 s so they can share the first agent's cache. — [prompt caching](https://code.claude.com/docs/en/prompt-caching); [subagents](https://code.claude.com/docs/en/sub-agents)
- **Model choice in the docs:** "For simple subagent tasks, specify `model: haiku`." Sonnet is recommended for agent teammates. — [costs](https://code.claude.com/docs/en/costs)
- **Thinking can't be turned off** on Opus 5.5, Sonnet 5.5, Haiku 5.5 or Fable. Effort is the only control, and adaptive-reasoning models ignore `MAX_THINKING_TOKENS`. — [costs](https://code.claude.com/docs/en/costs); [env vars](https://code.claude.com/docs/en/env-vars)
- **Async hooks:** a `PostToolUse` hook with `asyncRewake: true`, and the Next.js MCP `get_errors`, come from the prior research. I didn't re-verify them this pass. — [hooks](https://code.claude.com/docs/en/hooks) via `07-research-claude-code-levers.md`

### Inferences
- For the feature chat, the cache levers are essentially free speed. The main session's 1-hour TTL is already on. Setting `subagentPromptCacheTtl: 1h`, or `cacheTtl: 1h` on `frontend-builder`, keeps a warm builder resumable across a user's think-time longer than 5 minutes. That matters for the SendMessage pattern, because answering a question round took a median of 43 s and up to 10 min (`01-findings.md`).
- Don't put `model:` on a skill that runs in the main conversation, and don't toggle fast mode mid-chat. Each one rereads the whole context uncached (the main context averaged ~172k tokens per request in feature 001).
- A fork (`subagent_type: "fork"`) is the cheapest way to start a builder with the decisions already in context. It reads the parent's cache and skips the 37–63-file cold read, but it carries the main session's full context and model (Opus).

### Gaps
- I couldn't fetch the Agent SDK streaming and partial-message docs this pass (`includePartialMessages`, `eager_input_streaming`). The claim that streaming tool input is API-only comes from `07`, unverified here.
- No published fast-mode tokens/s figure exists beyond "up to 2.5x".

## Q2. Model speed data: tokens/s and time to first token, Claude 5.5 family and others

### Takeaway
On Anthropic's API, Sonnet 5.5 at medium effort runs about 140 tok/s with a ~3.9 s time to first answer token. Haiku 5.5 runs 137–243 tok/s depending on effort but has a slower 6–11 s first answer token. Opus 5.5 runs ~112 tok/s at max. The local data shows builder time is almost entirely output tokens divided by speed, so every 10k output tokens cut saves about 70 s on Sonnet and 90–110 s on Opus.

### Cited Findings
- **Sonnet 5.5 (medium):** 140 tok/s output, 3.91 s to first answer token, Intelligence Index 31, 29.4M output tokens to run the index. — [Artificial Analysis](https://artificialanalysis.ai/models/claude-sonnet-5-5-medium)
- **Sonnet 5.5 at other efforts:** low at 88.9 tok/s, xhigh at 143 tok/s (search snippets of AA pages). One third party reports TTFT ~0.86 s. Max effort shows ~127 tok/s and a 430 s average time to first token (DeepLearning.AI). These numbers aren't consistent across sources. — [AA low](https://artificialanalysis.ai/models/claude-sonnet-5-5-low); [AA xhigh](https://artificialanalysis.ai/models/claude-sonnet-5-5-xhigh); [The Batch](https://www.deeplearning.ai/the-batch/claude-fills-out-its-model-family/); [computeprices](https://computeprices.com/models/claude-sonnet-5-5)
- **Opus 5.5 (max with fallback):** 112 tok/s, 351 s to first answer token at max. It used 218M output tokens on the index against a 72.5M median, at 25.8 min per index task against a 12.3 min median. Released 2026-09-22. AA averages each endpoint over the past 5 days, benchmarked every 6 h. — [Artificial Analysis](https://artificialanalysis.ai/models/claude-opus-5-5)
- **Haiku 5.5:** low at 181.2 tok/s with a 6.28 s first answer token; high at ~136.6–137 tok/s; max at ~243 tok/s; medium with a first answer token of ~10.7–10.8 s, $0.10/$0.50 per MTok, $0.09 per index task. — [AA Haiku low](https://artificialanalysis.ai/models/claude-haiku-5-5-low/providers); [AA Haiku medium](https://artificialanalysis.ai/models/claude-haiku-5-5-medium/providers); [AA Haiku max (de)](https://artificialanalysis.ai/de/models/claude-haiku-5-5)
- **Measured locally, feature 001:** the 9 builders emitted 401,473 output tokens over 49.6 min of builder wall time. At 140 tok/s that is 47.8 min, so 96% of builder wall time is explained by generation alone. The main session emitted 143,321 output tokens over 25.9 min of "main generating," about 92 tok/s effective including TTFT. — transcript usage sums; `front-end-speed-up/01-findings.md`
- **Competitors (vendor claims, not independently verified):** Codex Spark "over 1,000 tok/s"; Cursor Composer "most turns in under 30 seconds"; Mercury 3 "1,068 tokens per second"; Cerebras Qwen3-Coder ~2,000 tok/s, which an InfoWorld reviewer "not once" reached. — [OpenAI](https://openai.com/blog/introducing-gpt-5-3-codex-spark/) via `07`; [Cursor](https://cursor.com/blog/2-0) via `07`; [letsdatascience](https://letsdatascience.com/news/inception-releases-mercury-3-diffusion-llm-claiming-1000-tok-cb32df3e); [InfoWorld](https://www.infoworld.com/article/4055909/)

### Inferences
- The prior research quoted Haiku at 137–237 tok/s and Sonnet at 99–127 tok/s (`07`). That is roughly right for Haiku but undercounts Sonnet 5.5 at medium, which runs ~140 tok/s. Haiku's speed edge over Sonnet is therefore only ~1.3–1.7x.
- For a tiny task (under ~1k output tokens), Haiku's slower first answer token (6–11 s vs 3.9 s) can cancel its throughput edge. Haiku pays off on long outputs, not on tiny edits.
- Fast-mode Opus at up to 2.5x of ~92–112 tok/s comes to roughly 230–280 tok/s. That is the fastest Claude output available and about 2x Sonnet medium.

### Gaps
- AA has no medium-effort Opus 5.5 page and no fast-mode benchmark I could find. The TTFT figures for Opus at medium are unknown.
- The AA speed figures at different efforts don't move monotonically with effort (xhigh is faster than low for Sonnet). This is likely measurement noise or a change in workload, which AA moved to a 10k-input default. I couldn't resolve it.

## Q3. Fast-apply and fast-edit models: Morph, Relace, Mercury, Cerebras and Groq. Can Claude Code use them, and is it worth it?

### Takeaway
Claude Code can use Morph through its CLI and MCP install. The speeds are vendor claims of 2.8k–10.5k tok/s at about $0.80–$0.85 input and $1.20–$1.25 output per MTok. They don't pay off here. Claude's Edit already sends only `old_string`/`new_string`, so there is no full-file output to accelerate. The bottleneck measured in feature 001 is thinking and the main model's generation, not the step that applies an edit. Fast-inference models such as Mercury or Cerebras would replace Claude as the model, not speed it up. They fall outside the subscription and have no proven craft for this UI.

### Cited Findings
- **Morph:** set up with `morph install --agent claude` (`--mcp` for the legacy MCP server). It provides `edit_file` ("Fast Apply … works with partial code snippets"), which the docs say Claude should prefer over `str_replace`, and WarpGrep, a search subagent. The guide gives no speed or price numbers. Morph models can also run the whole loop through `ANTHROPIC_BASE_URL=https://api.morphllm.com` (for example `morph-kimik3`). — [Morph Claude Code guide](https://docs.morphllm.com/guides/claude-code)
- **morph-v3-fast:** $0.80 input and $1.20 output per MTok; Morph claims 10,500+ tok/s and 96% accuracy (another listing says 4,500+). No independent benchmark found. — [OpenRouter](https://openrouter.ai/morph/morph-v3-fast); [Morph pricing](https://morphllm.com/pricing) (returned HTTP 429 to my fetch; figures from search snippets)
- The earlier finding of "~11 s vs ~20 s per edit vs search-and-replace" is a vendor claim. — [Morph](https://docs.morphllm.com/guides/claude-code) via `07`
- **Relace Apply 3:** $0.85/$1.25 per MTok on OpenRouter; Relace's own page lists "Instant Apply" at $0.80/$1.20. The only throughput claim is ModelGrep's ~2.8k tok/s, which is unconfirmed. Lovable uses Relace for fast apply (prior research). — [OpenRouter](https://openrouter.ai/compare/morph/morph-v3-fast/relace/relace-apply-3); [Relace pricing](https://docs.relace.ai/docs/pricing); [ModelGrep](https://www.modelgrep.com/best/fastest/relace); `05-research-lovable.md`
- **Inception Mercury (diffusion):** Mercury 3 launched 2026-10-19 claiming 1,068 tok/s at $0.20/$0.70 per MTok, halved at launch. Its comparison figures of "~130 and ~240" tok/s for GPT-6 Luna and Haiku 5.5 come from Inception's own table. The original Mercury Coder is no longer offered (Puter). An independent test of Mercury 2 measured a median of 324 tok/s against the claimed 1,009. — [letsdatascience](https://letsdatascience.com/news/inception-releases-mercury-3-diffusion-llm-claiming-1000-tok-cb32df3e); [fourweekmba](https://fourweekmba.com/ai-mercury-3-claims-to-beat-openais-luna-at-8x-the-speed/); [Puter](https://developer.puter.com/ai/inception/mercury-coder/); [lavx](https://news.lavx.hu/article/mercury-2-the-1-000-token-per-second-reasoning-llm-that-could-transform-production-ai)
- **Cerebras Code:** launched in August 2025 at $50 (Pro, ~24M tokens/day) and $200 (Max, ~120M/day), first with Qwen3-Coder 480B (~2,000 tok/s claimed, 131k context), later moved to GLM 4.7. Its 2026 status conflicts: one source says sold out, another speaks of it in the past tense. — [Cerebras](https://www.cerebras.ai/blog/introducing-cerebras-code); [usagepricing](https://www.usagepricing.com/blueprint/activity/cerebras-2026-05-30-code-subscriptions-launch); [claudelog](https://claudelog.com/faqs/what-is-cerebras-code/)
- **Feature 001 builders:** the writing step took 9.05 min for 6,955 lines, against 33.2 min of thinking and 27.7 min of cold start. All checks took 1.95 min. — `front-end-speed-up/03-subagents.md`

### Inferences
- A fast-apply model removes at most the "writing" bucket (9 of 49.6 builder minutes), and only where the model emits whole files. Claude Code's Edit is already a search-replace. Expected saving on feature 001 is under 1–3 min, at the cost of an extra API key (Morph is outside the subscription), MCP tool definitions in every request, and a second vendor's failure modes. I recommend against it. That matches `07`'s "low value" and `00-synthesis`.
- Groq: I found no current 2026 data in this pass. Groq-hosted open models would, like Cerebras, mean replacing Claude.
- Lovable can use Relace because its main model emits lazy snippets on its own API. DesignRalph's Claude Code main agent doesn't, so the comparison doesn't carry over.

### Gaps
- No independent tok/s benchmark exists for Morph or Relace, and Morph's pricing page returned HTTP 429.
- No current Groq coding-model data.
- No quality benchmark exists for diffusion coders on React/CSS-module UI work.

## Q4. Running a Lovable-like product on the user's existing subscriptions: terms, limits, Pi, Codex and Gemini

### Takeaway
The founder's own use of the unmodified `claude` binary in their own Docker container with their own Pro/Max/Ultra login is explicitly allowed. This includes interactive use, `claude -p` and the Agent SDK, which still draw on plan limits (an announced change was paused on 2026-06-15). Offering the harness to other people requires the Commercial Terms, and each user must bring their own credentials. Pi is Mario Zechner's agent, now `earendil-works/pi` v1.5.0. On a Claude subscription, Pi counts as a third-party harness billed from extra usage at API rates, so it fits best on the ChatGPT login the repo already uses. Anthropic doesn't publish plan limits in tokens, so how many feature chats per day fit on Max is unverified.

### Cited Findings
- **Personal use, auth:** "OAuth authentication … is designed to support ordinary use of Claude Code and other native Anthropic applications." This "does not … prevent an end user from signing in to the unmodified Claude Code binary with their own Claude subscription, including where a platform hosts Claude Code." Also: "Advertised usage limits for Pro, Max, and Ultra plans assume ordinary, individual usage of Claude Code and the Agent SDK." — [legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)
- **Products for others:** "Developers building products or services … including those using the Agent SDK, should use API key authentication … Anthropic does not permit third-party developers to offer Claude.ai login into their own applications, or to route requests through Free, Pro, Max, or Ultra plan credentials on behalf of their users." Preinstalling Claude Code in hosted sandboxes requires the Commercial Terms and an unmodified binary. "Each end user must authenticate with their own Anthropic API key, Claude subscription plan credentials, or 3P inference provider credential." — [legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)
- **Tokens for automation:** `CLAUDE_CODE_OAUTH_TOKEN` is an "Alternative to `/login` for SDK and automated environments … Generate one with `claude setup-token`." — [env vars](https://code.claude.com/docs/en/env-vars)
- **`claude -p` and the Agent SDK on a subscription:** "Update, June 15, 2026: Previously announced changes to Agent SDK usage are paused. For now, Agent SDK, `claude -p`, and third-party app usage still draw from your subscription limits." — [Claude Help Center](https://support.claude.com/en/articles/15036540)
- The May 13, 2026 announcement planned a separate, non-rollover monthly Agent SDK credit of $20 (Pro), $100 (Max 5x) and $200 (Max 20x), billed at API rates. It was later paused, so secondary coverage of it is outdated. — [VentureBeat](https://venturebeat.com/ai/anthropic-reinstates-openclaw-and-third-party-agent-usage-on-claude-subscriptions-with-a-catch/); superseded per [Help Center](https://support.claude.com/en/articles/15036540)
- **Monthly API credits (2026-10-07):** "Claude Max, Ultra, and Team plans now include monthly API credits. These cover the Claude API, Claude Managed Agents, and the Claude Agent SDK and `claude -p` when you use an API key from your linked Console organization." Coverage gives $100 for Max and $200 for Ultra; Team gets $20 per Standard seat and $100 per Premium seat, capped at $500. Pro and Enterprise are excluded, and credits don't roll over. — [Help Center](https://support.claude.com/en/articles/15036540); [support 17154008](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans); [pasqualepillitteri](https://pasqualepillitteri.it/en/news/21541/anthropic-claude-max-team-api-credits)
- **Third-party harnesses:** from 2026-04-04, "subscription limits can no longer be used with third-party harnesses including OpenClaw." Instead, usage is billed from extra usage at API rates. — [letsdatascience](https://letsdatascience.com/news/anthropic-restricts-claude-subscriptions-from-openclaw-acces-2ee184b2); [VentureBeat](https://venturebeat.com/ai/anthropic-reinstates-openclaw-and-third-party-agent-usage-on-claude-subscriptions-with-a-catch/)
- **Pi's own docs:** "Third-party harness usage draws from extra usage and is billed per token, not against Claude plan limits." OpenAI Codex login is described as "Officially endorsed by OpenAI." Tokens are stored in `~/.pi/agent/auth.json` (0600). This conflicts with the Help Center's June note that "third-party app usage still draw[s] from your subscription limits". — [pi 0.83.0 providers.md](https://app.unpkg.com/@earendil-works/pi-coding-agent@0.83.0/files/docs/providers.md)
- **Pi's identity:** npm `@earendil-works/pi-coding-agent` 1.5.0 lists `"author": "Mario Zechner"`, maintainers `badlogic`, `mitsuhiko` and `rwachtler`, and the repository `github.com/earendil-works/pi`. The image installs it and keeps a shared ChatGPT login volume. The repo's `.pi/settings.json` runs `openai/gpt-6.1-sol` at `xhigh`. — [npm registry](https://registry.npmjs.org/@earendil-works/pi-coding-agent/latest); `Code0/Dockerfile`; `Code0/run-claude.sh`; `Code0/.pi/settings.json`
- **Plan limits:** limits run on a rolling 5-hour window plus a weekly window, shared across chat, Claude Code and Cowork. The session and weekly limits are "shared across all models", and there are model-specific Opus and Sonnet limits. — [costs](https://code.claude.com/docs/en/costs)
- **Plan sizes:** Max is $100 for 5x Pro or $200 for 20x. Ultra appears in Anthropic docs, possibly a rename of Max 20x, which I couldn't confirm. A third-party estimate puts Max 5x at ~15–35 h/week of Opus (Opus 4 era, "not current published figures"). A 2026-05-06 doubling of 5-hour limits is reported secondhand. — [leanware](https://leanware.co/insights/claude-max-plan); [claudelog](https://claudelog.com/faqs/claude-code-usage-limits/); [verdent](https://www.verdent.ai/guides/claude-code-limits-doubled-may-2026); [aiwiki](https://aiwiki.ai/wiki/claude_ultra)
- **Anthropic's usage baseline:** "the average cost is around $13 per developer per active day … below $30 per active day for 90% of users." — [costs](https://code.claude.com/docs/en/costs)
- **Codex CLI on ChatGPT plans:** 5-hour windows plus weekly quotas, with no published counts. Pro tiers are "5x or 20x higher rate limits than Plus". Recent plan changes, such as a reported pause of Pro $200 sign-ups on 2026-09-10, are single secondary sources. — [developersdigest](https://www.developersdigest.tech/blog/codex-usage-limits-pricing-2026); [OpenAI Codex pricing (mirror)](https://hn.jakechampion.name/reader/https://developers.openai.com/codex/pricing/)
- **Gemini CLI:** AI Pro and Ultra subscribers get higher limits, shared with Code Assist agent mode. One FAQ says Gemini CLI "will stop serving requests for … Google AI Pro, and Google AI Ultra tiers starting June 18, 2026" and points to Antigravity CLI instead. Unverified. — [Gemini Code Assist FAQ](https://developers.google.cn/gemini-code-assist/resources/faqs?hl=en); [fast.io](https://fast.io/resources/gemini-cli-rate-limit.md)

### Inferences
- **Personal harness on a subscription:** this is compliant as built (unmodified `claude`, the founder's own OAuth via keychain sync). The Ralph loop launches the interactive `claude` TUI (`ralph-loop.sh` line 71), which counts against ordinary plan limits.
- **Selling the harness:** a paid hosted Lovable-like service would need the Commercial Terms, and each user would sign into the unmodified `claude` with their own plan or key. DesignRalph could never pay for or pool usage.
- **Pi as a runtime:** run Pi on the ChatGPT subscription, as the repo does. Pi on a Claude subscription pays API rates from extra usage, which makes it cost the same as the API column in Q5. Treat the Help Center's "third-party app" wording as unresolved.
- **Max/Ultra API credits:** the $100–$200 monthly credit could fund API-key-only lanes such as Morph or a Console-key fast-mode session at no extra cash. That would amount to about 5–10 feature 001s at API prices (Q5). One secondary source says the credits don't cover interactive Claude Code, so check before relying on it.
- **A heavy feature-chat day:** feature 001 used ~$20 API-equivalent in 102.5 min, about $12/h. An 8-hour day of feature chats is ~$90–$100/day API-equivalent, about 7x Anthropic's average developer day and above its 90th percentile ($30). Over 5 days that is ~$450–$500/week. Whether that fits under the Max 5x weekly cap is unknown, and Opus main sessions are what hit the Opus-specific cap. Moving builders off Opus (they are already on Sonnet) and the main chat to medium effort are the levers that stretch the cap.
- **Parallel builders on other subscriptions:** Codex CLI on ChatGPT Pro could double total capacity by running builders on a second plan. It brings a second model's craft and conventions into a shared-component UI, and its limits aren't published.

### Gaps
- No official token or hour figures exist for Pro, Max or Ultra 5-hour or weekly limits, so I can't compute "features per week on Max" from primary sources.
- The Help Center's June 15 note and Pi's docs disagree on whether Pi-on-Claude counts against plan limits. I couldn't read the current Anthropic article on third-party harnesses.
- Whether the Oct 7 monthly API credits apply to interactive Claude Code signed in with a Console key is not settled; secondary sources conflict.
- Gemini CLI's subscription status after 2026-06-18 is unconfirmed.

## Q5. Cost model and ranked levers: $/feature and minutes/feature by lane, subscription vs. API

### Takeaway
At API list prices, feature 001's chat cost **$20.03**: main Opus $9.89, Sonnet builders $8.93, Explore $1.21. Including the reset first attempt, the feature cost **$28.34**. On a subscription the marginal cash cost is $0 until the 5-hour or weekly cap is hit. The exception is fast mode, which is always billed from usage credits.

| Lane | API $ per feature | Serial generation time | Effect on wall time | Notes |
| --- | --- | --- | --- | --- |
| Builder lane at medium | ~$18 | ~31 min (was 48) | ~10–12 min if 3 run in parallel | Verified as active now |
| Main agent fills every box | ~$34 | 39 min on one thread | Fastest first pixel | Can't parallelize |
| Main agent fills every box, fast mode | ~$63 | ~24 min | | All on usage credits |
| Haiku builder lane | ~$12 (builders $0.45) | ~22 min | | Quality risk |
| Morph fast-apply lane | adds cents | saves under 3 min | | |

So the cheapest speedups are effort, parallelism and warm builders. Fast mode and moving all building into the main agent buy speed for real money.

### Cited Findings
- **Prices per MTok** (base input / 5m cache write / 1h cache write / cache hit / output): Opus 5.5 $4 / $5 / $8 / $0.20 / $20; Sonnet 5.5 $2 / $2.50 / $4 / $0.10 / $10; Haiku 5.5 $0.10 / $0.125 / $0.20 / $0.01 / $0.50 for prompts up to 100k tokens, and $0.50 / … / $2.50 above 100k. Cache hits on Opus 5.5 and Sonnet 5.5 are 0.05x base. Fast mode on Opus 5.5 is $8/$40, with the caching multipliers applied on top. The Batch API gives 50% off but not with fast mode. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- **Measured tokens for feature 001** (session `734477d4`, 03:06:27–04:49, deduplicated by message id):
  - Main Opus 5.5: 142 requests, 24,362,258 cache read, 268,190 1-hour cache write, 143,321 output.
  - Builders, Sonnet 5.5: 223 requests, 23,468,005 cache read, 1,025,848 5-minute cache write, 401,473 output.
  - Explore, Opus: 31 requests, 840,949 cache read, 114,731 cache write, 23,618 output.
  - Reset attempt `959d7e09`: main 6.50M read, 143,869 write, 63,777 output; builders 16.59M read, 290,074 write, 180,540 output; Explore 0.21M read, 44,284 write, 6,358 output.
  - All requests had `speed: standard`.
  - Source: transcript usage fields; scripts in `data/` (`usage.py`, `cost.py`).
- **Cost split:** output is 45% of builder cost and cache reads 26%. For the main session, cache reads are 49% and output 29%, which reflects its large re-read context, ~172k tokens per request. On an API key, the main session's 5-minute writes cut the main cost from $9.89 to $9.08. — computed from the above at [list prices](https://platform.claude.com/docs/en/about-claude/pricing)
- **Builder time vs. thinking:** builder thinking was 232k tokens and 33.2 of 49.6 min at xhigh. The 401k builder output tokens at 140 tok/s come to 47.8 min, which nearly matches the measured builder wall time. — `03-subagents.md`; [AA Sonnet 5.5 medium](https://artificialanalysis.ai/models/claude-sonnet-5-5-medium)

### Inferences

**Assumptions:**
- Same feature size as 001.
- Medium effort cuts builder thinking tokens by 60%. This is not measured; AA shows Sonnet medium uses far fewer tokens than the median model, but there is no direct xhigh-to-medium ratio.
- Output speeds: Sonnet 140 tok/s, Opus 112 tok/s, fast Opus 280 tok/s, Haiku 200 tok/s.
- In the main-direct lane, the 223 builder requests move to the main session at an average 250k-token context.
- Subscription use stays within plan limits. Prices are list.

**Per small UI change** ("make this bigger", one file):

| Lane | Cost | Time |
| --- | --- | --- |
| Main Opus at medium, 2 requests at ~170k cached context | ~$0.18 | ~25–40 s (matches the measured 40 s small edit in `08`) |
| Main Opus, fast mode | ~$0.35 from usage credits | ~12–20 s |
| Fresh Sonnet builder, bake-sized (0.42M in, 5k out) | ~$0.19 | measured 0.6–0.8 min at xhigh, plus the main agent's brief and report turns |
| Fresh Haiku subagent, same work | ~$0.01 | first answer token alone 6–11 s; no faster than Sonnet for tiny edits |
| No-model overlay edit (`08` L11) | $0 | ~1 s |

**Per feature, 001-sized** (API list price; marginal cash on a subscription in parentheses):

1. Baseline as measured, builders at xhigh: $20.03 ($0). With the reset attempt: $28.34.
2. Builders at medium, now active: ~$18.2 ($0). Builder serial generation drops from 47.8 to ~31 min, saving ~17 min of builder time and ~10 min on the user's clock per `08`.
3. Item 2 plus 3 builders in parallel with file ownership: same dollars. Builder wall time ~10–12 min (prior counterfactuals: −16.1 min for boxes, −12.6 for states).
4. Item 2 plus main chat at medium instead of xhigh: main thinking 9.8 → ~4 min (`08` estimate). Main output $2.87 → ~$2.0. Saves ~5 min.
5. Lane A, main fills every box (Opus, medium): ~$33.5 (+67%; $0 on plan, but it all draws on the Opus allowance). Serial generation ~39 min on one thread. First pixel comes early, but the total is slower than parallel builders.
6. Lane A plus fast mode for the whole main session: ~$63 ($63 of usage credits even on Max). Serial generation ~24 min.
7. Lane C, Haiku builders at medium: ~$11.6 total, builders $0.45 instead of $7. Serial generation ~22 min. Unknown craft quality on shared components and tokens. Prompts over 100k tokens pay 5x, and builders reading 64–164k characters often pass that threshold.
8. Morph fast apply on top of any lane: adds ~$0.01–$0.05 per apply on a separate API key, saves under 3 min. Not worth it.

**Ranked levers by minutes saved per feature** (dollar cost on a subscription, build size in this repo):

| Rank | Lever | Saves | Cost on a subscription | Build |
| --- | --- | --- | --- | --- |
| 1 | Builders at medium | ~17 builder-min, ~10 user-min | lowers spend | done (rebuild verified) |
| 2 | Parallel background builders with file ownership | ~12–16 min wall | $0 | S |
| 3 | Show-then-ask and decision defaults (`08` L6) | 14–24 min of the user's time | $0 | S |
| 4 | Main agent makes small edits directly; builders for multi-file boxes | each small change 0.6–19 min → 25–40 s | ~$0.18 per change at API price | M |
| 5 | Warm builders via SendMessage plus `subagentPromptCacheTtl: 1h` | ~1–3 min per follow-up | $0 within plan; cache hits $0.10/MTok on Sonnet | S |
| 6 | Main chat at `--effort medium` and explicit Explore `effort` | ~5 min | lowers spend | S (one alias line) |
| 7 | Context pack / `skills:` preload / `omitClaudeMd` | ~1 min per builder start; fewer cache writes | $0 | S–M |
| 8 | Fast mode on the main chat from the first message | ~10–15 of the 25.9 min of main generation | ~+$10 per feature, always from usage credits | S |
| 9 | Haiku for mechanical subagents (bake, stub JSON, decision-log drafts) | little time | cuts their cost ~20x | S |
| 10 | No-model overlay edits | small edits ~1 s | $0 | M/L |
| 11 | Fast-apply models / diffusion coders | under 3 min | a separate API bill | not recommended |
| 12 | Pi or Codex as parallel builders on a ChatGPT plan | capacity, not latency | $0 on that plan | M; style drift risk |

### Gaps
- The 60% thinking reduction at medium is an assumption. A post-rebuild feature chat would measure it directly (sum `output_tokens` in the new builder transcripts).
- The main-direct lane's context growth (250k average) is an estimate. Compaction behavior in a longer main session isn't modeled.
- Ralph loop backend cost per feature isn't modeled here. It runs on Pi with ChatGPT `gpt-6.1-sol` at xhigh by default, so its Claude cost is $0 and its ChatGPT-plan consumption is unmeasured.
- No primary source converts plan limits into dollars or tokens, so "features per week on Max/Ultra" can't be stated with confidence.
