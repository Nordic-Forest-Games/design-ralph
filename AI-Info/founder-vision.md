# Founder vision

Nov 3, 2026 · @Cia

**In one line:** a "Lovable design + background Ralph loop implementation" that I can use for my own projects.

The harness build plan (`implementation-plans/harness-build-plan.md`) is good but not complete. This file is the end goal the plan has to reach. Where the two disagree, this file states what I want and the plan has to change or argue back.

## What I want, in my words

The goal is a Docker service that I can deploy either locally or to a server somewhere. I log in to the service and my projects are there. I can create new projects or work on existing ones: I create one project, then another, then another, and then go back to the first one. I should be able to switch between ongoing projects.

When I create or open a project, it opens the app with a chat bar, kind of like Claude Design and Lovable. I should be able to see the thing, chat, and make changes to it. I want Claude Code or Pi to do this in the background, so I can run on my existing subscriptions.

For a project I should see the main branch of the app and everything currently being developed.

As soon as I make changes, they are made in the frontend only, with synthesized data stored in `.json` files. No backend work at this stage, just explaining what the user should see.

There should be a /grill-me session in the app (the grill-me skill in the reference projects). It talks me through the entire feature and, as we chat, helps me create the UI for it together, with variants as select options in a popup overlay. The point is getting the UI right first.

It should help me make decisions so I don't have to make as many myself. I'm not sure how to do this. Maybe different sets of choices load from a profile, like "fast and dirty, make it work and then we improve it", or "low tech debt", or something else.

When the design is done, the system runs /write-a-prd and /prd-to-issues (also in the reference projects), or something similar, and creates implementable slices. I'm not sure where these should be saved. Probably not GitHub. Maybe a MySQL or NoSQL database.

Then the slices are developed in the background by the Ralph loop. I want to see their status: a view where, for each project, I see everything to be implemented and what is already implemented.

So basically: the Ralph system from INVICTUS / RealEstate AI (the ralph-design skill), plus Lovable's front-end-first approach, but able to develop things correctly, with UIs, the agent fixing things in the harness, and so on.

## One product, one chat per feature

- One product.
- One chat view.
- One chat per new PRD.
- That one chat does the grill-me, the design, and so on. The Claude Design part is not research: it is interactive development together with grill-me.
- From that chat, the stub is developed.
- From that chat and the stub, the Playwright tests are designed.

I don't know exactly how to do this yet, but that is the goal.

## The design session runs on the real app

We design on the REAL app, never a mock or a separate canvas. If we are developing feature 52, the preview shows the real app at the latest main.

- All new changes get stub data. The stub data and stub views are added on top of the real app as an overlay, so I see the latest app plus the new feature.
- The frontend is in essence done in the grill-me/design session. Only the source of the data and/or the functionality is developed in the backend, in the background.
- Quick changes work like Claude Design: the agent creates sliders and options, with a popup overlay to change things quickly.
- There is no prototype or production: it's front-end and backend. Front-end design first, then the backend by Ralph loops.
- The frontend goes to main straight away with its stubs, and everything on main is visible. We think about a release branch or similar later.

## Tests are designed in the chat, not by the implementing AI

The UI tests are designed in the chat: go here, do this, go there, the value should say Y. They run in the production app. The implementing AI does NOT create them; it works against them.

Stub data and test data are different things. Next to the stub data we can add fake test data with known answers. We know that 1500 + 200 = 1700. Even if the stub says 200 + 300 = 500, a test that later sets the values to 1500 and 200 must assert 1700.

The tests can be marked `.fixme`, but I'm not sure they need to be.

A slice is done when its design tests pass and all its other acceptance criteria are met, as per the PRD and prd-to-issues.

## Engines

During development we use Claude Code headless, plus Pi. OpenAI on Pi works well for the Ralph loop, as it did in INVICTUS.

## Git: everything goes straight to main

Things are continuously merged: slices go straight to main, but only if they don't break things. Every merge has to solve its own conflicts. If a loop gets a merge conflict, it's easier to fix if it's one commit instead of 15.

I can foresee some things this will break, but we deal with that later. For now, put everything in main and see how it goes.

## Weight: INVICTUS, not RealEstate AI

INVICTUS was a good mid-level effort that still went fast to develop. Klara was too simple. RealEstate AI got too heavy: its whole Ralph flow, with ralph-arch and the rest, was way too time-consuming. Keep the harness at INVICTUS weight and borrow from RealEstate AI only where a piece is cheap.

## Requirements

| # | Requirement |
| --- | --- |
| R1 | Runs as a Docker service, deployable locally or on a remote server |
| R2 | I log in to the service |
| R3 | I can create projects and switch between ongoing ones |
| R4 | Opening a project shows the app itself next to a chat bar (Lovable / Claude Design style); chatting changes what I see |
| R5 | Agents run on Claude Code (headless) or Pi (OpenAI) using my existing subscriptions |
| R6 | Per project, I see main and everything currently in development |
| R7 | One chat per feature (one PRD). Grill-me, design, tests, PRD and slices all happen in it, as interactive development |
| R8 | The chat works on the real app at the latest main. New changes are frontend only, with stub data in `.json` files shown as an overlay on top of the real app |
| R9 | Variants are select options in the overlay panel, not prototypes side by side |
| R10 | Quick changes through agent-made sliders and options in a popup overlay, as in Claude Design |
| R11 | From the chat and the stub, Playwright tests of the feature's behavior are designed, with their own test data (known inputs and answers). The implementing AI does not write them |
| R12 | When the chat ends, the frontend is essentially done. The backend build only develops the data source and/or functionality behind it |
| R13 | The frontend lands on main with its stubs, and everything on main is visible. Keeping unfinished work from users (e.g. a release branch) comes later |
| R14 | The system decides as much as it safely can, guided by a profile I choose (e.g. "fast and dirty, improve later", "low tech debt") |
| R15 | After the design, the system writes a PRD and cuts it into implementable slices (write-a-prd and prd-to-issues, or similar) |
| R16 | Slices are stored in the service, not in GitHub |
| R17 | Slices are built in the background by the Ralph loop and land straight on main, one commit each, only when they don't break things. Each merge resolves its own conflicts |
| R18 | A slice is done when its design tests pass and all its other acceptance criteria are met |
| R19 | Per project, a status view shows everything planned, what is in progress and what is implemented |
| R20 | Built code is developed "correctly": real UIs, tests, and the agent fixing failures in the harness |
| R21 | Process weight matches INVICTUS: fast to use, not the RealEstate AI pipeline |

## Settled on Nov 3

| Question | Answer |
| --- | --- |
| Where slices live | MySQL in the service, not GitHub |
| Form factor | A Docker service used in the browser, locally or on a server. Not a Mac app |
| How the system builds itself | The harness repo is a project inside a running release of the harness (plan: *How the harness gets built*) |
| Where the frontend lives | On main with its stubs, visible like everything else on main |
| "Existing projects" | Projects already in the service. No import of outside repos |

## Still open

- How decision profiles work, and which ones exist: TBD
- How unfinished work is kept from users, for example a release branch: later
- What trunk-only will break, and when to deal with it
- Whether design tests need `.fixme`. The plan says no: each slice lists the tests it owns, and only those run

## How to start

Preferably the system builds the system. But it would also be good to start with a UI design of the finished product, to figure out what the end goal is.

A good start may be:

1. Port the grill-me skill over, and add a simple front-end design skill that works like Claude Design (sliders, options, popup overlay), in the same chat as grill-me.
2. Run them together, and design the frontend of the entire finished product on the real app, with stub data. Then the backend is built by Ralph loops.
3. Then figure out how to scale it back to a first step.

## Reference points

- INVICTUS loop and authoring skills: `reference-projects/invictus-reader/.claude/skills/{grill-me,write-a-prd,prd-to-issues,e2e-test}`, `ralph/README.md`, the Pi lane in `.pi/README.md`
- RealEstate AI design skill: `reference-projects/real-estate-lease-analysis/.claude/skills/ralph-design` and its `references/quality-floor.md`
- Claude Design's runtime as exported: `reference-projects/real-estate-lease-analysis/AI-Info/reference-projects/claude-design-references/`
- Anthropic's `frontend-design` skill: https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md
