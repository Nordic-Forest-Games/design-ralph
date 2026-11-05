Start: 1dd297b74267831f4000e98d9187bf5fad565395

# 001-feature-chat-screen: decisions

As the developer, when I open a feature in one of my projects, I want a chat beside the live preview of my app, so that I design the feature on the real app and finish with its frontend on main and its backend slices queued.

**D1.** Q: Which route does the feature chat screen live on? → A: `/p/[project]/[feature]`, with the project slug and the feature slug in the URL, inside the signed-in `(app)` group. → Why: Short URL that still nests feature under project, so a chat is bookmarkable and switching projects is a URL change.

**D2.** Q: Beyond the chat transcript, the composer and the preview, which boxes does the chat screen need? → A: A records panel only: the feature's decisions, design tests, PRD and slices as they are written, so the user can read the log without asking. → Why: The user picked it from stage tracker, header, preview toolbar and records panel.

**D3.** Q: Does the chat screen show a stage tracker (Frontend → Design tests → Backend → PRD and slices → Finish)? → A: No. → Why: The user left it out of the boxes.

**D4.** Q: Does the chat screen get its own header with the project and feature? → A: No. The shell's existing header (Harness link, user menu) stays the only bar. → Why: The user left it out of the boxes.

**D5.** Q: Does the preview get a toolbar (route, reload, open in new tab, stub outlines toggle)? → A: No. → Why: The user left it out of the boxes.

**D6.** Q: Which side is the preview on? → A: Preview on the left, chat on the right. → Why: The user's call.

**D7.** Q: How does the user reach a feature's chat? → A: The project picker and feature list aren't designed in this feature. `/` redirects to the feature whose chat had the latest activity; with no features at all it shows "No features yet" and "Add one with harness:add-feature." in the app shell. → Why: The user's words: "lets skip it completely. lets assume we have one project feature we have selected and lets go with that"; a hard-coded redirect would 404 once real data exists.

**D8.** _(agent)_ Q: How is the chat screen laid out? → A: Full height under the shell header, in a grid: the preview on the left takes all remaining width, the chat column on the right is a fixed 26rem. → Why: The preview is the thing being designed and needs the room; a chat reads best at a fixed line length.

**D9.** _(agent)_ Q: Where does the chat transcript sit and what does it hold? → A: Top of the chat column, filling its height. It holds the user's messages, the agent's replies, questions with option buttons, and builder status. → Why: The plan's chat transport delivers questions as option sets and background builders as task events; all three belong in the conversation's flow.

**D10.** _(agent)_ Q: Where does the composer sit and what does it hold? → A: Bottom of the chat column, about 7rem tall. It holds the message input, the elements picked in the preview, and send and stop. → Why: The plan's click-to-select sends picked elements to the chat input, and stop sends an interrupt.

**D11.** _(agent)_ Q: How does the shell fit a full-height screen? → A: The `(app)` shell is fixed to the viewport height and its `main` scrolls; the error and loading pages centre themselves. → Why: The chat screen needs the whole viewport below the header.

**D12.** Q: Is there a project picker, with a New project action? → A: No, not in this feature. → Why: D7; the user skipped it.

**D13.** Q: Is there a per-project feature list, with a New feature action? → A: No, not in this feature. → Why: D7; the user skipped it.

**D14.** Q: Where does the records panel sit? → A: As tabs over the left pane: Preview, Decisions, Tests, PRD. The pane shows the live preview or the chosen record, and the chat column stays as it is. → Why: The user's words: "have a preview/decisions/tests/prd tab, so in the preview screen".

**D15.** Q: Do the slices get their own tab? → A: No. The PRD tab shows prd.md and then the slice breakdown. → Why: Slices only exist after the PRD, so a separate tab would sit empty most of the chat.

**D16.** Q: How does the Decisions tab show the log? → A: One card per decision: its D-number, question, answer and why. Decisions the agent made itself carry an "agent" badge so the user can spot and overrule them. In log order, newest at the bottom. → Why: Agent calls must stand out to be overruled.

**D17.** Q: How does the Tests tab show tests.md? → A: One card per design test: its T-number, title, and its Arrange, Act and Assert. → Why: The user's pick.

**D18.** Q: How does the PRD tab show prd.md and the slices? → A: prd.md rendered as markdown, then one row per slice: its title, AFK or HITL, the design tests it owns, and the slices it is blocked by. → Why: The user's pick.

**D19.** Q: Can the user edit a record in its tab? → A: No, every tab is read-only. Changes go through the chat. → Why: The log stays word for word and the agent knows what changed.

**D20.** Q: How is prd.md rendered? → A: With `react-markdown` and `remark-gfm`, which render no raw HTML and handle the PRD's tables. → Why: A hand-rolled markdown parser is behavior agents get subtly wrong.

**D21.** _(agent)_ Q: What does the Preview tab show? → A: The feature's preview in an iframe filling the pane, with no chrome around it (D5). The preview's URL comes from a stub; in this design session it points at the harness's own `/ui-gallery`. → Why: The real URL is the harness proxy's route to the feature's preview container, which Phase 1 builds.

**D22.** _(agent)_ Q: How are the pane's tabs built? → A: With the shared `Tabs` component, in the same build as the pane, Preview selected on open. → Why: The tabs only switch the pane; building them apart would leave neither usable.

**D23.** Q: How do the agent's questions with options show in the transcript? → A: Inline, under the agent's message: one card per question, one button per option with the recommended one marked, plus "Other" for free text. Once answered, the card collapses to the chosen answer. → Why: An answer is one click, and the transcript keeps what was chosen.

**D24.** Q: How does a running background builder show? → A: As a status card in the transcript where the builder was started, with the box it fills and its running time. It updates in place and ends as done, saying what to look at. → Why: The builder's status stays next to the conversation that started it.

**D25.** Q: What does the transcript show of the agent's own work (file edits, commands, reads)? → A: A collapsed one-liner between messages ("Worked: 6 steps") that expands to the list of steps. → Why: Keeps the conversation readable while the work stays inspectable.

**D26.** Q: How do elements picked in the preview (Alt-click) show in the composer? → A: As chips above the input, one per element, each showing the component name and its `file:line` and each removable. They are sent with the message. Shift-click adds more. → Why: The plan's click-to-select sends the element and its component to the chat input; chips keep them apart from the typed text.

**D27.** Q: Can the user send a message while the agent is mid-turn? → A: Yes. Send stays enabled and the message shows as "queued" in the transcript until the agent reads it when its turn ends. While a turn runs, a Stop button sits next to Send and interrupts the turn. → Why: The user keeps talking while the agent works; the stream-json transport takes an `interrupt` without ending the session.

**D28.** Q: Can the user attach files or images to a message? → A: No. Text and picked elements only. → Why: The user corrects what they see in the preview; screenshots aren't part of the loop.

**D29.** _(agent)_ Q: Which keys send? → A: Enter sends, Shift+Enter adds a line. → Why: The convention of every chat the user already uses.

**D30.** _(agent)_ Q: How are the agent's messages rendered? → A: As markdown, with the same renderer as the PRD tab (D20). → Why: The agent writes markdown: lists, code and tables.

**D31.** _(agent)_ Q: Does switching tabs reload the preview? → A: No. Every tab panel stays mounted, so reading a record keeps the preview's state. The preview iframe has a 1px border in `--color-border` and `--radius-md`, and no toolbar. → Why: A reload would lose where the user was in the app.

**D32.** _(agent)_ Q: How do decision and test cards look? → A: `--radius-md`, no shadow. A header row holds the D or T number and, for agent decisions, the "agent" badge. The question or title is the heading, with labelled Answer and Why rows (decisions) or Arrange, Act and Assert rows (tests) under it. The list is left-aligned under the tabs and capped at 52rem. → Why: A readable line length, aligned with the tabs.

**D33.** _(agent)_ Q: How are the PRD tab's slice rows built? → A: A table under a "Slices" heading, with columns Slice, Type, Design tests and Blocked by. A blocker reads "Slice 1" (in this PRD) or "#118" (an issue); an empty cell shows an em dash. It shares its styling with the markdown tables. → Why: One row per slice with a few fields is tabular data.

**D34.** _(agent)_ Q: How do the badges look? → A: "agent" on `--color-accent-soft`, AFK neutral, HITL on `--color-warning-soft`, each with its text label. → Why: Status never relies on colour alone.

**D35.** _(agent)_ Q: How do decision and test texts render? → A: Through inline-only markdown, so backtick code spans show as code. → Why: The log's text contains code spans.

**D36.** Q: What is a test's title? → A: The heading from `tests.md` verbatim, including its decision references: "Lines add up into the total (D1, D2, D6)". No separate chips. → Why: It matches the file and needs no parsing.

**D37.** _(agent)_ Q: What does `getPreview` return? → A: `FeaturePreview`, one of `{ status: 'starting' }`, `{ status: 'running', url }` or `{ status: 'failed', error }`, never null. Opening the chat starts a stopped container, so no container reads as starting. → Why: D57 and D66 need the starting and failed states; a missing container is not a URL.

**D38.** _(agent)_ Q: What are the records' data contracts? → A: In `src/lib/features/types.ts`: `Decision { number, question, answer, why, byAgent }`, `DesignTest { number, title, arrange, act, assert }`, `Prd { markdown, slices: Slice[] }` with `Slice { key, title, type: 'AFK' | 'HITL', hitlReason?, designTests: number[], blockedBy: (number | '#<issue>')[] }`; every data function takes `FeatureRef { project, feature }`. → Why: The fields of `decisions.md`, `tests.md`, `prd.md` and `slices.toml`.

**D39.** Q: Does a HITL slice show why a person is needed? → A: Yes, as a muted line under the slice's title in the PRD tab's slice table, from `hitlReason`. → Why: That is what the user acts on.

**D40.** Q: Where does the Badge ("agent", AFK, HITL) live? → A: In the shared components, `src/components/ui`, with its states in the UI gallery. → Why: The user's call.

**D41.** _(agent)_ Q: How do the user's and the agent's messages differ? → A: User messages are right-aligned bubbles on `--color-accent-soft`, at most 85% of the column. Agent messages are flat, full-width, compact markdown. → Why: A 26rem column needs the room, and the two voices read apart.

**D42.** _(agent)_ Q: How does a queued message look? → A: A dashed, unfilled bubble labelled "Queued until the agent reads it". → Why: D27 and D65; the label carries the status, not the border alone, and stays true after Stop.

**D43.** _(agent)_ Q: How does an open question card look? → A: A full accent border. Each option is a full-width button with its label, a "Recommended" badge on the recommended one, and its description muted under it. "Other" opens a textarea with a "Send answer" button; Enter sends. → Why: The open question is the one thing waiting on the user.

**D44.** _(agent)_ Q: How does an answered question look? → A: A quiet sunken card with a check, the question muted and the answer in medium weight. Keyboard focus moves to it after answering. → Why: Focus would otherwise be lost with the clicked button.

**D45.** _(agent)_ Q: What does a builder card show? → A: A spinner or a check, "Builder" and the box it fills, its running time as `m:ss` counting up while it runs, and a Running or Done badge. Done adds a "Look at" row. → Why: D24, in the left pane's card style.

**D46.** _(agent)_ Q: How does the work one-liner open? → A: A native disclosure ("Worked: N steps") with a chevron, listing each step as its tool name and a monospace detail. → Why: Accessible with no script.

**D47.** _(agent)_ Q: Where does a short chat sit? → A: At the bottom, against the composer. The transcript scrolls inside the column and opens scrolled to the bottom. → Why: Chats read from the bottom up.

**D48.** _(agent)_ Q: What are the transcript's data contracts? → A: In `src/lib/features/types.ts`: `getTranscript(feature): TranscriptEntry[]`, a union of `UserMessageEntry` (with a queued flag), `AgentMessageEntry`, `QuestionEntry`, `BuilderEntry` (`running | done`, `elapsedSeconds`) and `WorkEntry`; `answerQuestion(feature, AnswerQuestionInput): AnsweredQuestion`, wrapped by `answerQuestionAction`, which returns `{ answered } | { error }`. Answering a question that is no longer pending fails with "The agent isn't waiting for this answer any more. Send it as a message instead." No per-entry timestamp. → Why: What D23–D27 show, and what the stream-json transport gives.

**D49.** _(agent)_ Q: Do the transcript stubs check the session now? → A: Yes, overturned by D93: every data function and action of this feature checks `getSession()`. → Why: D93.

**D50.** Q: Does a sent message show the elements picked for it? → A: Yes, as small chips under the message text, the same as in the composer but not removable. → Why: The user can see later which element a message was about.

**D51.** Q: Which outcomes can a builder card show besides running and done? → A: Failed, with the builder's reason, and stopped, when the user pressed Stop or the session restarted mid-build. → Why: The user's pick; a builder that never reports must not look like it is still running.

**D52.** Q: Can the agent ask multi-select questions? → A: Yes. A multi-select question card shows its options as checkboxes with a "Send answer" button. → Why: The question tool supports it, and grill-me asks "which of these does it need" questions.

**D53.** Q: Are the internal icons and `Textarea`'s typing fixed in the shared components? → A: Yes. `src/components/ui` exports its icons from the index, and `Textarea` takes textarea props and a textarea ref. → Why: Screens import from the index like every other component, and the typing workaround goes.

**D54.** Q: How does the composer learn which element the user Alt-clicked in the preview? → A: For real: the design kit's Alt-click, when its page runs inside a frame, also posts `{ src: "file:line", component, add: shiftKey }` to the parent window at the origin given by `DESIGN_KIT_PARENT_ORIGIN` (D90; unset, the page's own origin; never `*`), and still copies `file:line` as before. The composer accepts only messages whose source is its own preview iframe's window and whose origin is that iframe's origin. Shift-click adds a chip; a plain Alt-click replaces the chips. → Why: The plan's click-to-select sends to the chat input; it is frontend code and works in the design session already.

**D55.** Q: How does the chat screen behave below 48rem? → A: One column. The chat fills the screen, and a switch at the top flips between the chat and the pane (Preview, Decisions, Tests, PRD). → Why: The user can answer questions and check progress from a phone.

**D56.** Q: What does a brand-new chat show before the first message? → A: A short line above the composer: "Describe the feature: As a <who>, when I <where>, I want <what>, so that <why>." The input's placeholder echoes it. → Why: The user sentence is the chat's first question anyway.

**D57.** Q: What does the Preview tab show while the preview container starts? → A: "Starting the preview…" with a spinner, centred in the pane, until the preview is up; then the iframe. The chat stays usable meanwhile. → Why: The container stops when idle and restarts when the chat opens, so this is seen on most opens.

**D58.** _(agent)_ Q: How does the screen know where the chat session stands? → A: From a declared stub, `getChatState(feature): ChatState { turnRunning, connection: 'connected' | 'reconnecting' | 'disconnected' }`; `turnRunning` is false unless connected. Real: a turn runs from a `user` message written to the session's stdin until its `result` event. If the state can't be read, the screen treats the session as disconnected and logs the error on the server, instead of showing the route's error page. → Why: The transcript can't tell a thinking turn from an idle one; an unreadable state means the session can't be reached either.

**D59.** _(agent)_ Q: What are the composer's data contracts? → A: `sendMessage(feature, SendMessageInput { text, picks: PickedElement[] }): UserMessageEntry`, queued when a turn runs or the session is down, wrapped by `sendMessageAction` returning `{ sent } | { error }`; it fails only when the harness can't take the message at all, with "Couldn't send your message. Try again in a moment." `stopTurn(feature)` sends the `interrupt` control request, wrapped by `stopTurnAction` returning `{ stopped } | { error }`, failing with "Couldn't stop the agent. Try again in a moment." `PickedElement { src, component }`. → Why: The stream-json transport's message and interrupt.

**D60.** _(agent)_ Q: What does the screen do with a sent message before the server answers? → A: Shows it right away. On an error the message is removed, the draft and its chips come back, and the error shows inline in the composer. A message to an idle agent starts a turn, so Stop appears. → Why: The user sees their message at once and never loses a draft.

**D61.** _(agent)_ Q: How does the composer look? → A: Chips, then a textarea labelled "Message", then Stop and Send right-aligned. Chips scroll above 6.5rem and long paths wrap inside the chip. Send is disabled while the text is empty; after Stop, focus returns to the textarea. No visible Enter/Shift+Enter hint. → Why: D10's ~7rem box; the keys follow every chat's convention (D29).

**D62.** _(agent)_ Q: What does a pick hold and where does it go? → A: Its `file:line` and the component name, taken from React's owner (falling back to the file name). Alt+Shift adds, deduplicated by `file:line`. After a pick, focus moves to the composer's input. → Why: D54; the user types about the element they just picked.

**D63.** _(agent)_ Q: How do failed and stopped builders show? → A: Failed with a "Failed" badge on `--color-danger-soft` and the builder's reason; stopped with a neutral "Stopped" badge and the minus icon. → Why: D51; status is never colour alone.

**D64.** _(agent)_ Q: How does a multi-select question card work? → A: One checkbox per option, then "Other" as the last row; ticking Other reveals a "Your own answer" textarea and focuses it. "Send answer" is disabled until something is chosen, and a ticked Other needs text; Enter in the textarea sends. The answered card lists the chosen labels in the agent's order, then the free text, one per line. → Why: D52, with "Other" as on single-choice cards (D23).

**D65.** _(agent)_ Q: What happens to queued messages after Stop? → A: They stay queued until the agent takes them up; the next turn starts with them as soon as the stopped turn ends, and their "Queued" label goes. → Why: Stop interrupts the turn, not the user's messages, and queued messages already sit in the session's input.

**D66.** Q: What does the Preview tab show when the preview container fails to start? → A: "The preview didn't start", the container's last error line, and a "Restart preview" button, which is a declared stub action. The chat stays usable. → Why: The user can recover without asking the agent.

**D67.** Q: What happens when the chat session drops and the harness resumes it? → A: A banner above the composer reads "Reconnecting to the chat…". The user can still type, and Send queues until the session is back. If it doesn't come back, the banner reads "The chat didn't reconnect" with a Retry button. → Why: A drop shouldn't cost the user their message.

**D68.** Q: What values do the tweaks bake to? → A: Record card gap 8px (`--space-2`), record card padding 8px (`--space-2`), composer input minimum height 2.5rem, message gap 16px (`--space-4`). Agent messages are flat, not bubbles. → Why: The user's values.

**D69.** _(agent)_ Q: How do the screen's parts load? → A: Each pane tab and the transcript read their own data under their own Suspense boundary; the page waits only for the chat state. → Why: A slow or broken part doesn't block or replace the whole screen.

**D70.** Q: What does a tab or the transcript show when its read fails, and how does the user retry? → A: In place, an alert icon and "Couldn't load the preview." (or "the decisions.", "the design tests.", "the PRD.", "the chat."), with a "Try again" button. Try again refreshes the route's data without a page reload (the button reads "Trying again…" meanwhile), so the chat draft, the open tab and the preview stay as they are; only the failed part visibly changes. If it fails again, a line under the button reads "Still couldn't load it." The real error is logged on the server, not shown. → Why: The user's pick (a button, not a reload); backend error text shouldn't reach the user.

**D71.** _(agent)_ Q: What does a record tab show while loading? → A: Grey pulsing bars shaped like its cards (Decisions, Tests) or a document (PRD), labelled "Loading the decisions…", "Loading the design tests…" or "Loading the PRD…". No pulse under reduced motion. While the preview's status loads, the Preview tab shows the starting view (D57). → Why: No layout jump, and one loader before the iframe.

**D72.** _(agent)_ Q: What does the failed preview look like? → A: A block centred in the pane, with the iframe's border and radius: "The preview didn't start", the error line in monospace, and a primary "Restart preview" button. While restarting, the button reads "Restarting…" and is disabled; on success the pane shows starting and focus moves to it; on error, "Couldn't restart the preview. Try again in a moment." shows under the button. → Why: D66; the pane keeps its shape.

**D73.** _(agent)_ Q: What are the record tabs' empty lines? → A: Decisions: "Decisions you settle in the chat are logged here." Tests: "Design tests are written once the frontend is settled." PRD: "The PRD is written once the design tests and the backend are settled." A PRD with no slices yet shows its markdown, then a "Slices" heading with "They appear here once the PRD is cut into slices." → Why: Each says what fills the tab and when, in the order of the chat's stages.

**D74.** Q: How does the mobile switch look (D55)? → A: Two equal tabs at the top, "Chat" and "App", on the shared Tabs, with Chat shown first. The pane keeps its own tab row below. Both views stay mounted. On desktop the grid is unchanged. → Why: The user's label; staying mounted keeps the draft, scroll and iframe.

**D75.** _(agent)_ Q: Where does the spinner live? → A: A shared `Spinner` in `src/components/ui` (sizes `sm` and `md`), with a gallery section; the builder card and the preview use it. → Why: Two uses.

**D76.** _(agent)_ Q: How is restarting the preview contracted? → A: `restartPreview(feature): FeaturePreview`, a declared stub (Real: the preview manager restarts the feature's preview container), wrapped by an action returning `{ preview } | { error }`. → Why: D66's Restart button.

**D77.** _(agent)_ Q: What does the transcript show while loading, and when empty? → A: Loading: "Loading the chat…" with bars shaped as a user bubble, agent lines and a question card, anchored to the bottom. Empty: D56's line anchored to the bottom, "Describe the feature:" in text colour and medium weight and the sentence muted; the input's placeholder is the sentence alone. Both go once the user sends a message, and come back if that send fails. → Why: D47, D56, D71.

**D78.** _(agent)_ Q: What is the transcript's partial state? → A: The latest agent message is unfinished: `unfinished: 'writing'` shows a spinner and "Writing…"; `unfinished: 'stopped'` shows the minus icon and "Stopped before finishing", for a turn cut off by Stop or a restart. → Why: A cut-off message must not look like it is still coming (as D51 for builders).

**D79.** _(agent)_ Q: Is there a shared skeleton? → A: Yes: a `Skeleton` in `src/components/ui` (bars with a pulse, off under reduced motion) with a gallery section, used by the pane's and the transcript's loading states. → Why: Two copies of the same CSS; follows D75.

**D80.** _(agent)_ Q: What does Send do while the session is reconnecting or disconnected? → A: It queues the message ("Queued until the agent reads it") without starting a turn. Stop shows only while connected. → Why: D67; a drop shouldn't cost the user their message, also when the resume failed.

**D81.** _(agent)_ Q: How does the connection banner look and retry? → A: Reconnecting: a sunken neutral strip with the spinner and "Reconnecting to the chat…". Disconnected: on `--color-danger-soft` with the alert icon, "The chat didn't reconnect" and a small Retry button. Retry reads "Retrying…" and is disabled while it runs; on success the banner turns to reconnecting and focus moves to it; on error, "Couldn't reconnect to the chat. Try again in a moment." shows under the message. `reconnectChat(feature)` is a declared stub (Real: starts a new chat process with `--resume <session-id>`, returning reconnecting at once), wrapped by `reconnectChatAction` returning `{ connection } | { error }`. → Why: D67, in the pattern of Restart preview (D72).

**D82.** _(agent)_ Q: What is the composer form's accessible name? → A: "Send a message". → Why: Names what the form does.

**D83.** _(agent)_ Q: Is there a shared inline error component? → A: No. The composer, the failed preview and the banner each keep their own one-line error style. → Why: Three short, differently placed lines; a component would save little.

**D84.** Q: Which design tests prove the feature? → A: Two: a sent message gets the agent's reply (T1), and Stop ends a turn while a queued message is answered next (T2). Answering a question, the records tabs, picking an element and restarting the preview are not design tests; their slices prove them with acceptance criteria. → Why: The user's pick; each design test costs the loop two agents.

**D85.** Q: Where do a feature's chat agent and its preview run? → A: As local child processes of the harness, on its own host: one `claude -p --input-format stream-json --output-format stream-json --permission-prompt-tool stdio` process and one `next dev` (design mode) per open feature, both in the feature's working tree. They sit behind a `PreviewRuntime` interface, so a Docker implementation can replace the local one later without touching the screen or its data functions. → Why: The fastest path to a usable chat; the plan's sandboxes decision is an interface, and Docker comes with Phase 2.

**D86.** Q: Where is the transcript stored? → A: In the harness MySQL database, one `chat_event` row per event: every stream-json event the harness relays from the chat process, and every user message, answer, stop and reconnect it sends. `getTranscript` folds the feature's rows, in order, into `TranscriptEntry`s. → Why: Independent of Claude's internal session file format, works for other engines later, and survives a resume.

**D87.** Q: Where do the Decisions, Tests and PRD tabs read from? → A: The files in the feature's working tree, parsed on each read: `docs/features/<feature>/decisions.md`, `tests.md`, `prd.md` and `slices.toml`. A missing file is the tab's empty state; a file that can't be read or parsed is its error state. → Why: That is where the agent writes them, so the tab is never behind.

**D88.** Q: How do the project and the feature exist without the project picker and New feature (D7)? → A: A CLI command, `pnpm --filter @harness/ui harness:add-feature <project> <repo> <feature>`, inserts the project (once, with its repo path or URL) and the feature, and clones the feature's working tree. The New project and New feature screens replace it later. → Why: Rows must exist for the route to resolve, and a command is the least to build.

**D89.** Q: How do the agent's messages arrive in the transcript? → A: As they are written: the harness runs the chat process with partial messages on and relays text deltas to the browser over the feature's SSE stream, so the message shows "Writing…" (D78) and grows until its turn's message ends. The stream also carries new entries, `ChatState` changes and preview status changes, so the screen updates without a reload. → Why: First words within about 1.5 s instead of nothing for many seconds; the plan settles SSE.

**D90.** Q: How does the browser reach a feature's preview? → A: Directly on its own port: each running preview gets a free port from a pool of 100 starting at 5100 + RALPH_LOOP_ID × 100, held by the harness while the preview runs, and the iframe loads `http://<harness host>:<port>`. The harness starts `next dev` with its own origin in `DESIGN_KIT_PARENT_ORIGIN`, and the design kit posts picks to that origin (D54); the composer still accepts only messages from its own preview iframe. → Why: No proxy to build; the pool clears the design tests' server (4000 + RALPH_LOOP_ID), the kit's browser checks (4200), the template (3100) and macOS's AirPlay receiver (5000), and sibling clones never collide.

**D91.** Q: When do a feature's chat process and preview stop on their own? → A: After 10 minutes in which no browser tab has the chat open, no turn is running and no background builder is running. Opening the chat starts both again: the preview shows "Starting the preview…" (D57) and the chat resumes its session with `--resume`. → Why: The user's pick; a running task must never be cut off (the plan's chat transport spike).

**D92.** Q: What limits does a message have? → A: At most 10,000 characters and 10 picked elements, and not empty or only whitespace. Over a limit, Send is refused with an inline error in the composer: "Your message is too long: keep it under 10,000 characters." or "Pick at most 10 elements." The server checks the same limits. → Why: The user's limits.

**D93.** Q: Who may see and use a feature's chat? → A: Only a signed-in user, who may see and do everything: no roles. Each of this feature's data functions and actions starts with the existing `getSession()` and refuses without a session. The real sign-in stays with the template's auth stubs and their own slice. → Why: The user's answer; authorization lives on the server from the start, at the cost of one line each.

**D94.** Q: What does a URL for a project or feature that doesn't exist show? → A: A 404 page inside the app shell: "No feature here" and "Check the address, or add the feature with harness:add-feature." → Why: The user's pick.

**D95.** Q: Which database does a feature's preview app use? → A: Its own: `harness:add-feature` creates `preview_<project>_<feature number>` on the harness's MySQL server and runs the app's own migrate and seed steps against it, and the preview's `next dev` gets that database's URL. → Why: Design-mode data never touches another feature or the harness.

**D96.** Q: How does a chat run the feature-chat process? → A: The harness sends the feature's first user message as `/feature-chat <feature>: <text>`; the transcript shows only the user's text. Later messages go as typed. The chat process starts in the feature's working tree with the user-level skills and agents (grill-me, feature-chat, prd-to-slices, frontend-builder) available. → Why: The skill drives the stages; one prefix is the least machinery.

**D97.** _(agent)_ Q: Which engine and login does the chat use? → A: The Claude Code CLI only, on the harness host's own Claude login. → Why: The plan's engines decision: chat on Claude; other engines and the credential broker come in Phase 2.

**D98.** _(agent)_ Q: Where do working trees live? → A: Under `HARNESS_DATA_DIR` (default `./data` in `packages/ui`, ignored by git), at `projects/<project>/features/<feature>/`: a clone of the project's repo at main, installed with the app's package manager by `harness:add-feature`. The feature row stores the chat's session id; one chat process per session at a time. → Why: One directory per feature keeps clones apart; the plan's one-process-per-session rule.

**D99.** _(agent)_ Q: How are stream-json events folded into entries? → A: User messages, answers, stops and reconnects are the harness's own rows. An assistant text block is an agent message. A tool use that starts a `frontend-builder` subagent is a builder entry: its box is the task's description, `running` from `task_started` until its `task_notification`, then `done`, or `failed` with the notification's error, or `stopped` when the session ended first. An `AskUserQuestion` permission request is a question entry. Consecutive other tool uses between two messages form one work entry, one step per tool use (its tool name and its main argument). Text deltas are relayed live but not stored; the finished message is. → Why: D23–D25, D51, D78, from the events the plan's transport spike saw.

**D100.** _(agent)_ Q: What do answer, stop, reconnect and restart refuse? → A: An answer must name only options of its question, and "Other" text must be 1 to 10,000 characters; a question is answered once, and a second answer gets D48's error. Stop with no turn running, and reconnect while connected, do nothing and succeed. Restart preview stops `next dev` if running and starts it again, possibly on another port. → Why: Each action is safe to press twice.

**D101.** _(agent)_ Q: When is a preview failed, and what is its error line? → A: When `next dev` exits, or doesn't answer on its port within 60 seconds of starting. The error line is the last non-empty line it wrote to stderr, or "Didn't answer on port <port> within 60 s." → Why: D66 needs one line that says why.

**D102.** _(agent)_ Q: How do design tests drive the chat? → A: A scripted test engine, selected per feature by the app's test seed step, implements the same engine interface as the Claude CLI: it answers each listed user message, matched on the text as the user typed it (without D96's first-message prefix), with listed text; it can keep a turn open until interrupted; and it emits the same events. → Why: T1 and T2 need a deterministic agent; a real model is neither repeatable nor free.

**D103.** _(agent)_ Q: What volumes is it built for? → A: One user, a handful of features open at once, and up to about 5,000 transcript entries per chat; the transcript loads in full. → Why: One chat per feature, single-user harness.

**D104.** _(agent)_ Q: How do picks reach the agent? → A: Appended to the message text, one line per pick: "Picked: <component> (<file:line>)". → Why: The skill reads a pasted `file:line` as the element meant (D54's reference text).

**D105.** Q: What is not part of this feature? → A: The project picker and New project, the feature list and New feature (D7, D12, D13), the finish step and its lock gate, the fence hook on the chat agent, questions from blocked slices returning to the chat, and the Docker preview runtime (D85). → Why: The plan's Phase 1 builds them as their own features; this one is the chat screen and the backend behind its stubs.

**D106.** _(agent)_ Q: How are the limits and access built? → A: `src/lib/features/limits.ts` holds `MAX_MESSAGE_LENGTH` (10,000, counted in code points after trimming), `MAX_PICKS` (10), D92's two messages and "Write a message before sending." for empty text, used by the composer, `sendMessageAction` and the real `sendMessage` alike. A limit error clears when the user edits the text or removes a chip. `requireSession()` in `access.ts` is the first line of every data function and action, and throws or returns "You're signed out. Sign in again to keep going." `DESIGN_KIT_PARENT_ORIGIN` must be an http(s) origin, or the kit throws. → Why: D92, D93, D90 in one place each.

**D107.** _(agent)_ Q: How does the 404 work? → A: A declared stub, `getFeature(FeatureRef): FeatureSummary { title } | null` (Real: the `feature` row by project and feature slug), read once per request; `null` renders `(app)/not-found.tsx` with D94's copy, `harness:add-feature` in code style, and the tab title "No feature here". The page title is the feature's title. In dev the 404 answers HTTP 200 because the route's loading state streams first; it carries `noindex`, and that stays. → Why: D94; the harness sits behind a login, so the status code matters to no crawler.

**D108.** _(agent)_ Q: How does `/` find the feature? → A: A declared stub, `getLatestFeature(): FeatureRef | null` (Real: the feature with the latest `chat_event` by time, else the newest feature by creation time), with `requireSession()` first; `null` renders "No features yet" with "Add one with harness:add-feature." in the 404's look and the tab title "No features yet"; a failed read shows the shell's error page with "Couldn't look up your features. Try again in a moment." → Why: D7.

**D109.** Q: How does the harness talk to MySQL? → A: With the `mysql2` driver (pooled, prepared statements) from server code only, behind one `server-only` connection module, and plain numbered `.sql` migration files applied in order by a small runner that records each in a `schema_migration` table. No ORM. → Why: The driver covers pooling, escaping and prepared statements, which agents get subtly wrong; agents write SQL fluently.

**D110.** Q: Where does MySQL run for development, the loop and tests? → A: MySQL 8.4 as a service in a `compose.yaml` at the repo root, on host port 3306 + RALPH_LOOP_ID, started with `pnpm db:up`; each clone gets its own server, and tests use a throwaway database. → Why: Docker is available in the dev container, and sibling clones never collide.

**D111.** Q: Where is the MySQL foundation built first? → A: In `packages/ui`, by this feature: the connection module, the migration runner, and the `project`, `feature` and `chat_event` tables. The template gets its own copy later, by hand. → Why: This feature needs it now (D86, D88, D95), and changes in the UI don't flow back to the template.

**D112.** _(agent)_ Q: How is `slices.toml` parsed? → A: With the `smol-toml` package. → Why: A correct TOML parser is behavior agents get subtly wrong; `smol-toml` is small and has no dependencies.

**D113.** _(agent)_ Q: How do design tests set up their data? → A: Through a test seed step: the design tests' server runs in real mode against a throwaway, migrated database (created in Playwright's global setup), and `tests/design/seed.ts` exports helpers that each slice extends for its own tables: the foundation adds a reset, the features slice adds a project and a feature with a working tree, the chat slice selects the scripted engine and its script for a feature (D102). → Why: Design tests never read stubs, and the app has no seed step yet.

**D114.** _(agent)_ Q: Where does the harness keep running processes? → A: In one in-memory registry per harness server process (on `globalThis`, so dev reloads don't duplicate it): per feature, its chat process, its preview process and port, and its open SSE connections. Nothing about a running process is stored in MySQL except the chat's session id on the feature row. → Why: The harness is one Node process (D85); a restart starts everything fresh and resumes the chat (D91).

**D115.** _(agent)_ Q: How is the backend sliced? → A: One foundation slice (MySQL service, connection module, migration runner, the three tables, paths, the test seed step), then parallel slices for features and add-feature, the records tabs (all three parsers in one slice, since they share `records.ts`), the preview runtime, and chat sessions on the scripted engine; then the transcript with live updates, which owns T1 and T2, beside the Claude CLI engine; then answering questions, and reconnect with idle stop. → Why: Each wave's slices touch different files, so parallel loops don't conflict; T1 and T2 need the chat, the transcript and the live stream, so they go to the slice that completes them.

**D116.** _(agent)_ Q: What else does a pick carry, and how do picks reach the agent now? → A: The design kit's pick also carries the element's visible text (`innerText`, each run of whitespace one space, cut to 120 characters and an "…") and, for an element stamped in a `components/ui/` folder, its owner: the `file:line` of the JSX outside `components/ui/` that used the shared component, and the component whose render wrote it, read from React's owners (under a server component, the nearest stamp outside `components/ui/` above the element). This extends D59's `PickedElement` with optional `text` and `owner { src, component }`, and replaces D104's line format. Each pick is one line: `Picked: <component> (<file:line>)`, then ` in <owner component> (<owner file:line>)` when it has an owner, then its text as a JSON string when it has one, as in `Picked: Badge (packages/ui/src/components/ui/badge.tsx:11) in QuestionCard (packages/ui/src/app/(app)/p/[project]/[feature]/chat/question-card.tsx:120) "Recommended"`. A pick without either gives D104's line unchanged. → Why: Experiment 3 (`AI-Info/research/front-end-speed-up/experiments/experiments-3-direct-edits-win.md`): the file lookup found the right files 24 of 24 times because the pick carried the element's visible text (E10), and a pick on the shared `checkbox.tsx` without its owner got every checkbox in the app restyled (E13, B-Z1).

**D117.** _(agent)_ Q: With owners on picks (D116), when are two picks the same element? → A: When their `file:line` and their owner's `file:line` both match; without an owner, `file:line` alone, as before. This amends D62's Alt+Shift dedup (and the composer's remove and restore-after-error), so a second `Button` used elsewhere is added, not dropped. A chip with an owner shows "<component> in <owner component>" and the owner's `file:line` in place of its own (amends D26): every use of a shared component has the same `file:line`, so it tells the user nothing, and the owner's line is where a change goes. → Why: Every use of a shared component, the layout primitives included, has the same `src`, so D62 dropped a second pick on another use (asked of the founder, Nov 5 2026: compare the owner too).

