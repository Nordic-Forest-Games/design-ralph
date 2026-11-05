# Founder discussion: combining the experiments into a fast design experience

Nov 4–5, 2026 · a discussion between the founder and Claude after experiments 1–3, written down so the reasoning survives. The plan it led to is `experiments/experiments-4.md`.

## The goal

Lovable-like design speed in front of the user's eyes, together with a substantial grill-me session that works out what the feature should be. The backend Ralph loops run **after** the design session, not during it.

## What experiments 1–3 established

| Experiment | Finding |
|---|---|
| 1 (box builders) | Builders at `medium` instead of `xhigh`: 70–80% less wall time (6–11 min → 1–3 min per box) at the same quality. Quoting decisions or a full context pack cut reading, not time. Three builders in parallel worked without conflicts, except the formatter touching other builders' files |
| 2 (request to visible) | The preview is not the bottleneck: a write shows in 40–240 ms. Today's path (xhigh chat → builder) takes 26.5 s for a small edit. A warm editor at Opus `low`, with an edit contract and an async check hook, takes 2.8 s (small) and 6.1 s (medium). Text and token edits with no model take ~0.2 s. New boxes take 7–40 s to first content and often went stale until a reload |
| 3 (Pi + Luna quick-fix lane) | 4.7–5.7 s alone, but 12.5 s when routed through the main agent, against 3.7 s for direct edits. Not worth building as a delegate. Lessons kept: hand the model its files, show it the tokens, make the pick carry the element's visible text and its owner |

## The questions and what they settled

**Can a warm agent on standby do the edits, so the chat can stay on Opus `xhigh`?** Yes. Experiment 2's "warm main agent" lanes were really separate primed processes taking requests directly. The two costs were:
- being cold, about 10 s (a cold builder per edit 13.1 s, against 3.7 s warm);
- a chat agent in the request path, about 7–9 s even at `medium`.

So a standby editor works, as long as requests go straight to it and not through the chat.

**What's the best text-to-visible speed with a warm standby editor?**
- **Measured:** small edits 2.4–2.7 s (first token ~1.2 s, writing the edit ~1.2 s, hot reload 0.04–0.24 s); medium edits ~6 s; text and tokens from the overlay ~0.2 s.
- **Estimated, with streamed edit application, fast mode for the editor, a warm cache and more no-model routes:** small edits ~1.5–2 s, medium edits ~4–5 s.
- **For comparison:** Lovable publishes no per-edit latency. One tester saw 30–90 s.

**What's a new box, and why does it take 15–40 s?** A box is one region of a feature's wireframe, filled from empty: components, stub data, styles. It's slow because of typing, not thinking. Each box was 3,600–5,500 output tokens (~130 lines, over half of it CSS) with only 150–620 thinking tokens. Two other problems added to the time:
- **The stuck error boundary.** A broken intermediate write trips `(app)/error.tsx`, which keeps showing the error after the code is fixed.
- **Checks at the end** pushed "done" further out.

**Why not reload the page on every write?** A reload loses state (scroll, open dialogs, the chosen stub state, form input) and takes ~0.5–1 s instead of 40–240 ms. The fix is to reset or reload only when the error boundary is showing an error, on the next successful hot update.

**How to make new boxes faster:**
- Fix the error boundary.
- Write fewer tokens, with layout primitives built on tokens (`Stack`, `Row`, `Grid`, `Card`, `Text`, `Heading`, `Placeholder`). These are our own components, not Tailwind. The estimate is 30–50% fewer tokens.
- Write faster, with fast mode.
- Split a box across parallel agents.
- Show the structure before the styling.
- Start a box as soon as its decisions are locked.

The combined estimate is first content in ~5–10 s, untested.

## How the design took shape

1. **Three chats (small, medium, grill) are too many.** One editor takes every visual change. New boxes go to background builders, so the editor stays free.
2. **Two modes, whiteboxing then polish.** The founder proposed:
   - a whitebox chat working in primitives, with static text written straight into the page;
   - a "make design" button that starts builders polishing while grill-me starts from a cleaned-up summary of the whitebox chat.
3. **Alternatives weighed:**

| Option | Pros | Cons |
|---|---|---|
| A. Whitebox mode, then a "make design" button | Fast where it matters; polish runs while the grill runs; static text makes almost every text edit no-model | The cleanup at handoff is lossy; polish may rewrite approved structure; going back is undefined |
| B. Polish as a theme over the same primitives | No drift; going back is free; less to write | The first polished look is only as good as the primitives |
| C. One input, sent to both the editor and the grill | One conversation | Both may act on an ambiguous message; grill questions interrupt the flow |
| D. Two chats side by side all the time | Simplest | Split attention; the two drift without syncing |
| E. 2–3 layout variants per request | Quick exploration | About 3× the tokens; an add-on, not an alternative |

4. **The founder spotted the real problem: going back and forth.** Edits after polishing break a strict whitebox → polish → done flow. Underneath that is the core issue:
   - the AI builds much that isn't needed, but also raises things the user hadn't thought of;
   - ten minutes of building is fine when it's exactly right, but the user often doesn't know what they want yet;
   - so every change should go through a low-fi stage first, unless the request is very explicit.

## The design that came out of it

- **Two chats.**
  - The **design chat** is a warm editor the user talks to directly. It makes every visual change.
  - The **feature chat** runs at Opus `xhigh`. It grills and plans, and never edits.
- **Fidelity per box, not per page.** Each box is *sketch*, *confirmed* or *polished*. A sketch renders grey through a theme scoped to `data-fidelity="sketch"`, and it can sit inside a polished page. There are no modes and no convert step.
- **Each request is explicit or open.**
  - An explicit request ("make it red") is edited directly at the box's current fidelity, in 2–6 s.
  - An open request ("a way to filter") becomes a small sketch.
  - When in doubt the editor sketches, because a wrong sketch costs seconds and a wrong polish costs minutes. The user can override either way.
- **Ghosts, not builds.** Things the AI thinks the user needs but didn't ask for appear as dashed, labelled ghost boxes the user accepts or dismisses. This keeps the AI's suggestions and drops the cost of building them.
- **Polish is explicit and per box, in the background.** Polishing confirmed boxes can take minutes, because the user already agreed to what's being built. The editor keeps taking edits meanwhile.
- **A design log.** The editor writes one line per change, tagged sketch, explicit, ghost, confirmed or polished. The feature chat reads it and grills on what's confirmed and on the ghosts. When the grill's answers change the UI, they go back to the design chat as requests, through the same explicit/open rule.

## Models

The findings don't carry over from one model to another. Experiment 2 showed medium edits varying up to ~3× by model and effort, and Experiment 3 showed Luna failing on specific kinds of change. So Experiment 4 compares Opus `low`, Sonnet `low` and Luna through a warm Pi as the editor, the role being decided. Builders and the feature chat keep their settled models.

## Open questions

- How accurately the editor sorts requests into explicit and open, and which model does it best. The founder labels the corpus before Experiment 4.
- Who turns a sketch's static text into stub data for the backend, and when. Experiment 4 gives it to the polish builders.
- The real experience: wasted code, overrides of the explicit/open call, and how the flow feels. This needs a live session with the founder, after Experiment 4.
