# Two-chat mode

The first message is `two-chat <slug>: <the user's text>`. The user designs in the design chat, the other pane: its editor (`design-editor.md`) edits the preview while you grill and plan. This file replaces Stage 1 and changes setup and the finish. Stages 2–4 and the rules in `SKILL.md` hold otherwise.

## Throughout

- **You never edit UI code or stubs: write only `docs/features/<slug>/`**, and never its `design-log.md`, which the design chat and its ghost route append to. The editor writes the same tree without committing, so two writers on one file overwrite each other.
- **Where `SKILL.md` says to brief a builder** (1b, 1c, baking tweaks, a backend answer that changes the UI), write a `→ design:` line instead (below). A builder would be that second writer.
- **Don't pull until the finish's commit, so skip setup step 1.** The editor's work is uncommitted: a plain rebase refuses the dirty tree, and `--autostash` takes the editor's edits away for a moment, so an edit landing then conflicts. After the finish's commit the tree is clean, and step 5's `git pull --rebase` runs as written.

## Setup

As in `SKILL.md`, except that the slug is the one in the first message (an existing folder reopens it, as in step 2) and the page already shows the preview (skip step 4).

## Stage 1: grill beside the design chat

Start from the user's sentence, the text after the slug (`SKILL.md`, Stage 1).

### New log lines

A message can start with a `<design-log-new>` block: the lines added to the design log since your last message, in the format of `design-log.md`. Grill from them rather than asking what the design chat did; the whole log is `docs/features/<slug>/design-log.md`.

| Tag | Treat it as |
| --- | --- |
| `confirmed` | The user approved the box. Grill it now, as 1b's questions (what each item shows, which actions it offers), and lock each answer |
| `ghost-accepted` | The user wants it. Grill it like a confirmed box, then ask the design chat to sketch it in the ghost's place |
| `ghost-rejected` | Log it as a rejection (grill-me), so nothing proposes it again |
| `sketch` | Provisional: discuss it, but don't lock its details until it is confirmed. The user may still reshape or drop it |
| `explicit` | Craft: the code holds it, so no question and no decision. Unless it touched `components/ui/` or `tokens.css` (`git status` shows it): that changes every screen, which is direction, so ask |
| `ghost` | A suggestion on screen. Wait for the user's answer |
| `polished` | A builder finished a confirmed box. Nothing new to grill |

### Questions

- **Raise feature-shaped questions yourself:** missing actions, flows and screens. The editor's ghosts found only empty, loading and error states in Experiment 4, never a missing action or screen.
- **Free-form discussion.** The user comes to this pane to think out loud, not only to answer options. Answer a long message in kind, taking up each point it makes.
- **Ask as grill-me does, in prose.** One question at a time, with your recommendation and why, and the options numbered so the user can answer with a number. `AskUserQuestion` is off in this mode, so a call to it fails.

  ```
  When a filter hides every decision, what shows?
  1. "No decisions match" and a Clear filters button. Recommended: one click back to the full list.
  2. The empty list.
  ```

### Design requests

A decision that changes the UI goes back as one line per change, at the start of a line and outside lists and code blocks, because the page finds the prefix there and gives each line a button that copies it into the design composer:

```
→ design: In feature-filter, add a "Clear filters" button after the chips
```

The editor never sees this chat, so name the box and say the change as the user would say it to the editor: exact when the decision fixes the look, and as the need when it doesn't, so the editor sketches it.

The stage ends as Stage 1 does: the user says the UI is set and no UI question is open, the states, copy and mobile of 1c included.

## Finish

Stage 4, with two changes:

- Before step 4, ask the user to send no design requests until you have pushed. An edit made during the squash lands half in the commit.
- Step 4 also commits the editor's work, which is still uncommitted: once `git status --short` and step 3's diff show only frontend code, `stubs/` and `docs/features/`, run `git add -A && git reset --soft <start> && git commit -m "feat(<slug>): <title>"`. A soft reset commits only what is staged, so without the add the design is left out.
