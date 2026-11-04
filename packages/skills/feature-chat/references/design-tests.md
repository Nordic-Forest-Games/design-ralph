# Design tests

A design test is one user journey through the finished UI, written in plain English as Arrange, Act and Assert in `docs/features/<slug>/tests.md`. In the Ralph loop, a TDD writer turns each one into a Playwright test, and a different agent then makes it pass. So write only what someone needs to write the test without guessing: screens, actions and exact values. No code and no selectors.

Write a few, usually 3 to 6: the core flow, the main rule or calculation, the error that matters most, and who may see what. Each test costs the loop two agents.

## Format

```markdown
## T1. Lines add up into the total (D2, D3, D9)

**Arrange:** Invoice 1042 has no lines.
**Act:** On `/invoices/1042`, type "Design" in Description and "1500" in Amount, and press "Add line". Then type "Hosting" and "200", press "Add line", and reload.
**Assert:** The lines read "Design 1 500,00 kr", then "Hosting 200,00 kr". "Total" shows "1 700,00 kr".
```

- **Arrange** is the state the test needs. The test writer decides how to set it up.
- **Act** names the route, and what the user types and presses.
- **Assert** names each element by its visible label, with its exact value.
- **Use data you can check by hand:** 1500 + 200 = 1 700,00 kr. Never use the stub JSON's values. They are only what the preview shows, and they are deleted when the backend lands.
- **Put the decisions the test proves in its title.** Number the tests `T1`, `T2` and so on; slices own them by number.
