---
user-invocable: false
name: how-to-create-a-skill
description: Instructions for creating and improving reusable skills. Use when extracting a methodology into a skill, creating a new skill from scratch, or improving an existing skill's structure, description, or writing quality. Also use when the user says "turn this into a skill" or asks about skill best practices.
---

# How to Create a Skill

A skill is a **self-contained piece of reusable knowledge or methodology** that several agents can use, such as "the TDD red-green-refactor loop". Knowledge only one agent needs belongs in that agent's instructions, not in a skill.

Extract a skill when a single methodology is long (over 500 words) and reusable beyond one task or agent.

## Anatomy

```
AI-Info/skills/skill-name/
├── SKILL.md      (required, under 500 lines)
├── references/   (overflow docs, loaded conditionally)
├── scripts/      (utilities, run as black boxes)
└── assets/       (files used in output, like templates)
```

Only `SKILL.md` is required. Most skills need nothing else.

## Format

```markdown
---
user-invocable: false
name: skill-name
description: [see "Writing the Description"]
---

# Skill Title

[The methodology, framework, or knowledge]
```

- Names use kebab-case. Only core skills get a bare name; seldom used ones get a `skill-` prefix to keep the command list clean.
- Approaching 500 lines? Move detail to `references/` with a pointer saying when to read it.

## Writing the Description

The description decides whether Claude uses the skill. Undertriggering is the most common failure, so be assertive:

```
[SCOPE: "Use this skill when..."]
[TRIGGERS: phrases, file types, keywords, formal AND casual]
[EDGE CASES: "Also use when...", "even if..."]
[NEGATIVES: "Do NOT use for..." to avoid false triggers on adjacent skills]
```

**Weak:** "Instructions for creating skills."
**Strong:** this skill's own description above.

## Writing Style

Read the `how-to-write-ai-instructions` skill for writing quality. Specific to skills:

- Order examples simple first, then edge cases.
- Match tone to the domain: reference style for APIs, collaborative for workflows.

## Referencing Bundled Files

Point to files with a condition, so they load only when relevant:

- "To fill a form, read `references/forms.md`"
- "In phase 2, read `references/implementation.md`"

Treat scripts as black boxes: "Run `scripts/validate.py --help` for usage." Don't explain their source in SKILL.md.

## Register the Skill

Symlink it so Claude Code discovers it at session start. `AI-Info/skills/` stays the source of truth.

```bash
ln -s "../../AI-Info/skills/<skill-name>" ".claude/skills/<skill-name>"
```

## Quality Criteria

- **Standalone**: makes sense without other files
- **Reusable**: useful in more than one context
- **Actionable**: steps, templates, or frameworks, not just theory
- **Concise**: says what's needed, nothing more
