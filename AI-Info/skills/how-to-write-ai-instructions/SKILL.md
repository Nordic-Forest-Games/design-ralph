---
user-invocable: false
name: how-to-write-ai-instructions
description: How to write instruction files that Claude actually follows, such as CLAUDE.md, agent docs, skills, memory, or any markdown injected into LLM context. TRIGGER when writing, editing, or reviewing any .md file whose purpose is to guide AI behavior. Also trigger BEFORE adding lessons learned, gotchas, or rules to any context file. Do NOT trigger for user-facing docs like READMEs or changelogs.
---

# How to Write AI Instructions

Applies to any file injected into Claude's context: CLAUDE.md, agent docs, SKILL.md files, memory files and custom instructions.

## Explain the Why

LLMs follow reasoning better than rigid commands. When Claude knows why a rule exists, it can judge edge cases instead of blindly following or ignoring the rule.

**Rigid:**
> NEVER touch the production database.

**With reasoning:**
> Run all agent DB work against the local database. Tests truncate tables between runs, so pointing them at production wipes real data. This includes one-off scripts that open a connection.

Reserve ALWAYS/NEVER for hard constraints where breaking them breaks things (data loss, crashes). For guidance, give the reasoning.

## Instruction Budget

Claude follows roughly 150 to 200 instructions reliably, and Claude Code's system prompt already uses about 50. Each added instruction degrades all of them, not just the new one.

- Every line in a shared file (CLAUDE.md) costs every session, relevant or not.
- Task-specific instructions belong in separate files, loaded when needed.
- Before adding a rule, ask: "Would removing this cause concrete harm?" If not, cut it.

## What Goes Where

| File | Holds | Loaded |
|------|-------|--------|
| **CLAUDE.md** | Hard constraints, stack, layout, workflow, pointers to other docs | Every session |
| **Topic docs** (e.g. `testing-strategy.md`) | Task-specific commands and patterns | When the task needs it |
| **Agent doc** | One agent's role, workflow and limits | When that agent runs |
| **SKILL.md** | Reusable methodology | When the skill triggers |
| **Memory** | User preferences, project state, references | When relevant |

**Decision test:** will this help *every* session that loads the file? If not, put it in a more specific file and point to it.

## Structure

**Pointers, not copies.** Duplicated content goes stale.

```markdown
# Good
Read `docs/testing-strategy.md` before writing or running tests.

# Bad
Here are all 47 test commands and their flags...
```

**Match structure to content.** Markdown headers suit scannable references. XML tags (`<rules>`, `<files>`) suit CLAUDE.md and agent docs, where hard section boundaries help and survive context compression better.

**Tables for decisions.** When Claude must choose between options, a table parses faster than prose.

## Writing Principles

**Be concrete.**
> Abstract: "Ensure proper error handling in network code."
> Concrete: "Retry a failed payment API call once. If it fails again, show the error to the user; never swallow it."

**Show Bad/Good pairs where the wrong path is tempting.** They preempt the exact mistake Claude would make.

```ts
// Bad: leaks raw DB rows into the UI
return data as User;
// Good: map through the domain mapper
return userRowToDomain(data);
```

**Keep it short.** Don't restate headings, explain the obvious, or add summaries. Every line should teach something or prevent a real mistake.

**Don't auto-generate context files.** A wrong rule cascades: bad rule, bad research, bad implementation. Write and review each line by hand.

**Don't use instructions as linters.** Style rules waste budget, and Claude learns style from the code. Enforce style with linters, formatters and hooks.

## Writing a Skill

Also read `how-to-create-a-skill` for format, frontmatter, the description formula and registration.

## Checklist

- [ ] Every rule has a *why*, or is a hard technical constraint
- [ ] Pointers instead of copies
- [ ] Nothing task-specific in a shared file
- [ ] Concrete examples where the wrong approach is tempting
- [ ] No style rules a linter could enforce
- [ ] Removing any line would cause concrete harm
