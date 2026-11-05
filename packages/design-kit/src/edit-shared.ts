// What the overlay and the edit routes share. No Node imports: the overlay is client code.

/** Where the app mounts the text edit route (`edit.ts`'s `POST`), as `src/app<path>/route.ts`. */
export const EDIT_ROUTE = '/design-kit/edit'
/** Where the app mounts the token edit route (`edit.ts`'s `POST_TOKEN`). */
export const TOKEN_ROUTE = '/design-kit/token'

/** The body of `POST /design-kit/edit`: change one text on the screen to another. */
export interface TextEdit {
  /** The element's `data-src`: `file:line`, from the workspace root. A trailing `:col` narrows it. */
  src: string
  /** The text as the page shows it. */
  before: string
  after: string
  /**
   * The component that rendered the stamped component: for a `<button>` stamped in `button.tsx`,
   * the component whose JSX says `<Button>Send</Button>`. Without it, prop text is refused.
   */
  owner?: string
  /** `data-src` of the element's stamped ancestors, nearest first: they tell two equal call sites apart. */
  near?: string[]
}

/** The body of `POST /design-kit/token`: a new value for one `:root` token in `tokens.css`. */
export interface TokenEdit {
  /** `--color-accent` or `color-accent`. */
  name: string
  value: string
}

/** Where an edit was written, or why it wasn't. A refusal is a 409: the kit never guesses. */
export type EditResult =
  | { ok: true; file: string; kind: 'jsx' | 'call-site' | 'stub' | 'token' }
  | { ok: false; reason: string }
