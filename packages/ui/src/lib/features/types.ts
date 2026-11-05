/** Which feature of which project: the key to its working tree and its preview. */
export interface FeatureRef {
  project: string
  feature: string
}

/** What the screen needs to know about a feature that exists. */
export interface FeatureSummary {
  /** The feature's name for people: the page's title. */
  title: string
}

/**
 * Where the feature's preview (`next dev`) stands. `starting`: it is booting, or was just asked to.
 * `running`: it answers at `url`. `failed`: it exited or never answered; `error` is its last
 * error line.
 */
export type FeaturePreview =
  | { status: 'starting' }
  | { status: 'running'; url: string }
  | { status: 'failed'; error: string }

/** What the restart action returns to the preview: the preview as it now stands, or why it wasn't restarted. */
export type RestartPreviewResult = { preview: FeaturePreview } | { error: string }

/** One entry of `decisions.md`. */
export interface Decision {
  /** The D-number: 8 for **D8.** */
  number: number
  question: string
  answer: string
  why: string
  /** True when the entry is marked `_(agent)_`: the agent decided it, the user may overrule it. */
  byAgent: boolean
}

/** One `## T<n>.` section of `tests.md`. */
export interface DesignTest {
  /** The T-number: 1 for T1. */
  number: number
  /** The heading after the number, with its decisions: "Lines add up into the total (D2, D3)". */
  title: string
  arrange: string
  act: string
  assert: string
}

export type SliceType = 'AFK' | 'HITL'

/** One `[[slice]]` of `slices.toml`. */
export interface Slice {
  /** The slice's own key: 2 for "Slice 2". */
  key: number
  title: string
  type: SliceType
  /** Why a human must act during the build. Set for HITL slices only. */
  hitlReason?: string
  /** The T-numbers of the design tests this slice owns. */
  designTests: number[]
  /** Keys of slices in this feature, and GitHub issues written like #123. */
  blockedBy: Array<number | `#${number}`>
}

/** `prd.md` and the slices cut from it. */
export interface Prd {
  markdown: string
  /** Empty until the PRD has been cut into slices. */
  slices: Slice[]
}

/** One option of a question the agent asks. */
export interface QuestionOption {
  label: string
  description: string
  /** The agent's suggested option. Real: the option marked "(Recommended)", with the suffix stripped from `label`. */
  recommended?: boolean
}

/**
 * What the user chose: one of the options, several of a multi-select question's (and text of
 * their own besides, as `other`), or text of their own instead of an option.
 */
export type QuestionAnswer =
  | { kind: 'option'; label: string }
  | { kind: 'options'; labels: string[]; other?: string }
  | { kind: 'other'; text: string }

/** An element the user picked in the preview with Alt-click, to send with a message. */
export interface PickedElement {
  /** `file:line` of the element's `data-src` stamp. */
  src: string
  /** The component that rendered it: "BuilderCard". */
  component: string
  /** Its visible text, whitespace collapsed, at most 120 characters and an "…". Absent when it has none (D116). */
  text?: string
  /**
   * For an element stamped in `components/ui/`: the `file:line` of the JSX outside it that used the
   * shared component, and the component that wrote that JSX: "QuestionCard". Absent otherwise (D116).
   */
  owner?: { src: string; component: string }
}

/** A message the user sent. */
export interface UserMessageEntry {
  kind: 'user'
  id: string
  /** Plain text, line breaks kept. */
  text: string
  /** The elements picked in the preview for this message. Absent when there were none. */
  picks?: PickedElement[]
  /** `queued`: sent while the agent was mid-turn, not read yet. `read`: the agent has it. */
  status: 'queued' | 'read'
}

/** A message the agent wrote. */
export interface AgentMessageEntry {
  kind: 'agent'
  id: string
  markdown: string
  /**
   * Absent when the message is complete. `writing`: the agent is still writing it, so `markdown`
   * is what has arrived so far. `stopped`: the turn ended before the message did (the user pressed
   * Stop, or the session restarted), so `markdown` is all there will be.
   */
  unfinished?: 'writing' | 'stopped'
}

/** One question the agent asked. Asking up to 4 at once gives up to 4 entries with one `requestId`. */
export interface QuestionEntry {
  kind: 'question'
  id: string
  /** The `AskUserQuestion` request this question came from. It is replied to once all its questions have answers. */
  requestId: string
  /** The question's text. It keys `updatedInput.answers` in the reply. */
  question: string
  options: QuestionOption[]
  /** The user may choose several options. Real: the `AskUserQuestion` question's `multiSelect`. */
  multiSelect?: boolean
  /** Null while the question is open. */
  answer: QuestionAnswer | null
}

/** A background builder filling one box of the wireframe. */
export interface BuilderEntry {
  kind: 'builder'
  id: string
  /** The wireframe box it fills: "Chat transcript". */
  box: string
  /**
   * `failed`: it ended with an error. `stopped`: the user pressed Stop, or the session restarted
   * while it ran, so it will never report.
   */
  status: 'running' | 'done' | 'failed' | 'stopped'
  /** How long it has run, as of this read. The UI keeps counting while it runs; final once it ends. */
  elapsedSeconds: number
  /** What to look at in the preview, as inline markdown. Set once the builder is done. */
  lookAt?: string
  /** Why it failed, as inline markdown. Set when it failed. */
  reason?: string
}

/** One thing the agent did while working: a tool call. */
export interface WorkStep {
  /** The tool's name: "Read", "Edit", "Bash". */
  tool: string
  /** What it was applied to: a path, a command, a pattern. */
  detail: string
}

/** A run of the agent's tool calls between two messages. */
export interface WorkEntry {
  kind: 'work'
  id: string
  steps: WorkStep[]
}

/** One entry of the chat, in the order it happened. */
export type TranscriptEntry =
  | UserMessageEntry
  | AgentMessageEntry
  | QuestionEntry
  | BuilderEntry
  | WorkEntry

/** The user's answer to one question of a request. */
export interface AnswerQuestionInput {
  requestId: string
  question: string
  answer: QuestionAnswer
}

/** What the user typed and picked to send. */
export interface SendMessageInput {
  /** Plain text. Never empty or only whitespace, and at most `MAX_MESSAGE_LENGTH` characters (`./limits`). */
  text: string
  /** The elements picked in the preview for this message. At most `MAX_PICKS` (`./limits`). */
  picks: PickedElement[]
}

/** What the send action returns to the composer: the message as the chat now holds it, or why it wasn't sent. */
export type SendMessageResult = { sent: UserMessageEntry } | { error: string }

/** What the stop action returns to the composer. */
export type StopTurnResult = { stopped: true } | { error: string }

/**
 * Whether the chat session's process is up. `reconnecting`: it dropped, and a new process is
 * starting with `--resume`. `disconnected`: it didn't come back, or can't be reached.
 */
export type ChatConnection = 'connected' | 'reconnecting' | 'disconnected'

/** Where the chat's agent is, as the composer needs to know. */
export interface ChatState {
  /** The agent is mid-turn: Stop shows, and a message sent now is queued. Always false unless `connected`. */
  turnRunning: boolean
  /** Anything but `connected` shows a banner above the composer, and a message sent now is queued. */
  connection: ChatConnection
}

/** What the reconnect action returns to the banner: the connection as it now stands, or why it wasn't started. */
export type ReconnectChatResult = { connection: ChatConnection } | { error: string }

/** An answer as recorded. */
export interface AnsweredQuestion extends AnswerQuestionInput {
  answeredAt: string
}

/** What the answer action returns to the card: the recorded answer, or why it wasn't taken. */
export type AnswerQuestionResult = { answered: AnsweredQuestion } | { error: string }
