# Design log

`packages/ui/docs/features/<slug>/design-log.md` holds one line per change the design chat makes to the screen. The feature chat grills from it instead of the design chat's transcript: fed the log, it re-asked nothing in Experiment 4. Lines are only ever appended, so the lines added since a point are the file's tail.

A new log starts with this header, `<slug>` filled in:

```markdown
# Design log: <slug>

The design chat's editor appends one line per change to the screen; the feature chat reads it. A Ghost's Accept or Dismiss appends its own line. Format:

`- [<tag>] <box>: <what> ← "<request>"`

- `<tag>`: `explicit` (a direct edit at the box's current look), `sketch` (a new grey `Sketch` box for an open request), `ghost` (a suggestion shown, not built), `ghost-accepted`, `ghost-rejected`, `confirmed` (the user approved a sketch for polish) or `polished` (a builder polished the box).
- `<box>`: the box's name: its `Sketch` name, `Ghost` id, or the component it changed.
- `<what>`: what changed, in a few words.
- `<request>`: the user's words that asked for it, quoted.

## Log
```

Lines from Experiment 4:

```markdown
- [sketch] feature-progress: five stage badges (Frontend → Finish) with a "2 of 5" line, top of the chat column ← "Show me somehow how far along this feature is."
- [confirmed] feature-progress: approved for polish ← "Looks right, polish it."
- [explicit] RecordList: gap between cards --space-2 → --space-3 ← "A bit more space between the record cards."
- [ghost] records-empty-state: Records empty state ← "first request for the screen"
- [ghost-accepted] records-empty-state: Records empty state ← "user accepted the ghost"
- [ghost-rejected] send-failed: Send failed state ← "user dismissed the ghost"
```
