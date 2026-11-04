---
name: grill-me
description: Interview the user relentlessly about a plan or design until every branch of the decision tree is resolved, one question at a time with a recommended answer, keeping a word-for-word decision log. Use when the user wants to stress-test a plan, get grilled on a design, or says "grill me". feature-chat loads it for all of its questioning. Do NOT use to build UI or to write a PRD (feature-chat, prd-to-slices do those).
---

# Grill me

Interview me about every aspect of this plan until we reach a shared understanding. Walk down each branch of the decision tree, resolving dependencies between decisions one by one.

## Asking

- Ask one question at a time, with your recommended answer and why. When there are a few clear options, offer them: a question I answer with one click costs less than one I have to compose.
- If the codebase, the project docs or `reference-projects/` can answer a question, look it up instead of asking.
- When there is a preview, ask by putting the options on it rather than describing them: a layout described in words is one I can't judge.
- **Ask direction, decide craft.** Direction changes the product or something shared: scope, behavior, data, what is stored, a shared component or a theme token. Ask about it. Craft is a choice inside one screen or module that could change later without touching anything else: spacing, the order of two fields, a variable name. Decide it, log it as yours, and tell me in one line so I can overrule it. Asking about padding is what makes a grilling slow; deciding scope silently is what makes it wrong. Anything I will see for the first time, such as a new element, a route or a piece of copy, is direction until I have seen it.
- When I say "whatever you think", state your recommendation and get an explicit yes. Log the yes, not the shrug.

## Prior art

Before asking how to build something, look for what already solves it:

1. **The repo.** The project's CLAUDE.md says where things live. Grep for the feature's core behavior.
2. **`reference-projects/`**, if the repo has one. Read its index, then the sources that touch the core challenge. A sample that already handles the edge cases is the cheapest design input there is.
3. **Online.** Library docs, for a key challenge neither covers.

Note each find: where it lives, what it shows, how it applies. These become the PRD's *Prior art* section, so the build doesn't reinvent them. Skip this for obvious one-offs.

## The decision log

Write each resolved question to the log the moment it is agreed, word for word, in this format:

```
**D7.** Q: What happens when two invoices get the same number? → A: The second save is refused with "Invoice 1042 already exists", and the form keeps its values. → Why: Invoice numbers are legal identifiers; renumbering silently would break the customer's bookkeeping.

**D8.** _(agent)_ Q: Where does the total sit? → A: Right-aligned under the last line, in the same column as the amounts. → Why: Totals read down the amount column.
```

`_(agent)_` marks a craft call you made yourself. Write the log to the file the calling skill names; with no caller, to `docs/decisions/<topic>.md`.

Later work is built from this log in fresh sessions that never saw this conversation. A summary drops exactly the detail such a session then invents.

- Bad: "Decided to reuse the existing splitter."
- Good: "**D3.** Q: Where does sentence splitting live? → A: `Intl.Segmenter` plus a post pass in the text module, with the abbreviation list as exported data. → Why: The browser and the server must split identically."

When a later answer overturns an entry, rewrite that entry in place and keep its number: the log states conclusions, not the argument. A rejection stays as its own entry ("Q: Show a chart? → A: No. → Why: …"), because nothing else stops the same idea being proposed again.

## Done

The grilling ends when no question needed to build the thing is open. Name the branches you walked and ask whether I see one you missed.
