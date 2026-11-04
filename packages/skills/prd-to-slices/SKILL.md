---
name: prd-to-slices
description: >-
  Write a feature's PRD from its locked decisions, stubs and design tests, then cut it into thin vertical slices sized for parallel Ralph loops, and file them as GitHub issues. Use at stage 3 of a feature chat, or when the user wants a PRD, wants a PRD sliced, or wants implementation issues for a feature. Do NOT use while questions are still open: grill first (grill-me).
---

# PRD to slices

A Ralph loop builds each slice in a fresh session, in another clone, with nobody to ask. Everything it needs has to be in the slice, the PRD and the decision log: what to build, which stubs to replace, which design tests to turn green, and why.

**Inputs**
- `docs/features/<slug>/decisions.md`, with every question answered
- the stub functions (`git grep -n "STUB:"`) and their JSON in `stubs/<slug>/`
- the design test journeys in `docs/features/<slug>/tests.md`

Outside a feature chat, with no decision log, grill first.

## 1. Write the PRD

Write `docs/features/<slug>/prd.md` using this template:

<prd-template>

## Problem Statement

The problem, from the user's side.

## Solution

The solution, from the user's side.

## User Stories

A long numbered list covering every part of the feature. `prd-to-slices` cites the stories by number, so number them at line start:

1. As a **freelancer** on an invoice, I want **the total under the last line**, so that **I can check it before sending**.

## Prior art in this repo

The patterns and code the build should copy. For each one:
- **Pattern:** what it shows
- **Source:** the file path
- **Relevance:** how it applies here

The build trusts this section in a fresh session, so it has to be right.

## Implementation Decisions

An overview of the modules, interfaces, schema changes and contracts. Cite decision numbers instead of restating them. No code: it goes stale.

## Stubs (the backend contract)

| Stub id | Function | What the real thing must do | Slice |
| --- | --- | --- | --- |

## Design tests

`tests.md`: T1–Tn. Each slice owns some of them, and its issue carries those journeys word for word.

## Decision Log

`decisions.md`, D1–Dn. Each slice copies the entries it builds on word for word.

## Testing Decisions

The unit tests the backend should add beyond the design tests, and which existing tests to copy.

## Out of Scope

What this feature explicitly does not do.

</prd-template>

## 2. Check the prior art

Run 2 or 3 Explore subagents in parallel, split by area. They confirm that every path and symbol the PRD cites exists, and report anything the PRD plans that is already built. Fix the PRD before slicing: a wrong path costs one check here, or a failed lookup in every iteration that builds from it.

## 3. Cut the slices

Slicing is craft: decide it yourself, show it once, and change what the user objects to.

- **Vertical.** Each slice turns one or more stubs into the real thing end to end: schema, server code, and the existing call sites working unchanged. It also turns its design tests green.
- **About 15 minutes of building**, a handful of RED/GREEN cycles. Split anything bigger into a chain. A slice that runs past one iteration pays for a fresh session's restart every time.
- **Cut for parallel loops.**
  - `blocked_by` is only for a real prerequisite: a table, module or file another slice creates. "Logically after" is not one.
  - When several slices need the same new table, give it one small foundation slice and put everything else in the next wave.
  - Slices in the same wave should touch different files, because two loops editing one file conflict when they rebase.
- **Every stub and every design test has exactly one owner.** A design test goes to the slice whose stubs make it pass. If it needs two stubs, it goes to the later slice, which is blocked on the other.
- **Each acceptance criterion names the test that proves it.** The gate runs that test.
- **AFK by default.** Use HITL only when a human must act during the build, such as creating an account or checking on a real device, and give the reason.
- **Log slicing decisions** (a foundation slice, a split) in `decisions.md` as `_(agent)_` entries, so the slices can cite them.

## 4. Preview, then show the user once

Write the spec to `docs/features/<slug>/slices.toml`. A reopened feature adds `slices-2.toml`. The script's help is the only reference for the spec format and its checks; treat the script as a black box:

```bash
python3 .claude/skills/prd-to-slices/scripts/create-slices.py --help
python3 .claude/skills/prd-to-slices/scripts/create-slices.py docs/features/<slug>/slices.toml
```

- Read at least one rendered body in full.
- Check the waves line. A long chain of one-slice waves means the loops will run one at a time, so cut again.
- Then show the user one table: key, title, type, blocked by, stubs, tests, wave. Publish only after they OK it.

## 5. Create the issues, unlabelled

```bash
python3 .claude/skills/prd-to-slices/scripts/create-slices.py docs/features/<slug>/slices.toml --create
```

The issues have no `agent-ready` label yet, so no loop claims a slice before its PRD is on main. This writes `slices.created.json`, which lands in the same commit as the feature.

## 6. After the push, label them ready

```bash
python3 .claude/skills/prd-to-slices/scripts/create-slices.py docs/features/<slug>/slices.toml --label-ready
```

Only AFK slices get the label. A Ralph loop in another clone picks them up from here.
