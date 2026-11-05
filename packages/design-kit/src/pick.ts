import { callSiteOf } from './jsx-dev-runtime'

/** `message.type` of an element pick. A listener tells the kit's messages apart from any other by it. */
export const PICK_MESSAGE_TYPE = 'design-kit:pick'

/** The most characters of an element's text a pick carries. */
export const PICK_TEXT_LIMIT = 120

/**
 * What an Alt-click in a framed page posts to its parent window: the element it clicked, so the
 * parent can offer it to the chat. A listener must check `event.source` is the frame it expects.
 */
export interface DesignKitPickMessage {
  type: typeof PICK_MESSAGE_TYPE
  /** The element's `data-src`: `file:line`, from the workspace root. */
  src: string
  /** The component that rendered the element. The file's name when React can't say. */
  component: string
  /** True for Alt+Shift-click: add to the earlier picks instead of replacing them. */
  add: boolean
  /**
   * The element's visible text (`innerText`), each run of whitespace one space, cut to
   * `PICK_TEXT_LIMIT` characters and an "…". Absent when it has none. Older kits leave it out.
   */
  text?: string
  /**
   * Where the code to change is, when `src` is in a shared `components/ui/` folder: the
   * `file:line` of the JSX outside `components/ui/` that used the shared component, and the
   * component whose render wrote that JSX. The Recommended badge has `src` `badge.tsx:11` and owner
   * `question-card.tsx:120` (`QuestionCard`). Absent for an element stamped outside
   * `components/ui/`, and from older kits.
   */
  owner?: { src: string; component: string }
}

/**
 * The environment variable the harness sets when it starts a preview's `next dev`: the origin of
 * the page that frames the preview (D90), which picks are posted to. Without it a pick goes to the
 * preview's own origin.
 */
export const PARENT_ORIGIN_ENV = 'DESIGN_KIT_PARENT_ORIGIN'

/**
 * The origin in the `DESIGN_KIT_PARENT_ORIGIN` value, or undefined when it is unset or blank.
 * A value that isn't an http(s) URL throws: a typo must not turn into picks that silently never
 * arrive, and a pick is never posted to every origin (`'*'`).
 */
export function parseParentOrigin(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed) {
    return undefined
  }
  try {
    const url = new URL(trimmed)
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return url.origin
    }
  } catch {}
  throw new Error(
    `${PARENT_ORIGIN_ENV} must be an http(s) origin like http://localhost:3000, got "${trimmed}"`
  )
}

/**
 * True for a pick message. `text` and `owner` may be missing, since a preview can run an older
 * kit, but when present they must have their shape.
 */
export function isPickMessage(data: unknown): data is DesignKitPickMessage {
  if (typeof data !== 'object' || data === null) {
    return false
  }
  const message = data as Record<string, unknown>
  return (
    message.type === PICK_MESSAGE_TYPE &&
    typeof message.src === 'string' &&
    message.src !== '' &&
    typeof message.component === 'string' &&
    typeof message.add === 'boolean' &&
    (message.text === undefined || typeof message.text === 'string') &&
    (message.owner === undefined || isOwner(message.owner))
  )
}

function isOwner(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const owner = value as Record<string, unknown>
  return typeof owner.src === 'string' && owner.src !== '' && typeof owner.component === 'string'
}

/** What a React fiber, or a server component's debug info, is read through. */
interface Owner {
  type?: unknown
  name?: unknown
  /** A fiber's kind. Server component debug info has none. */
  tag?: unknown
  memoizedProps?: unknown
  return?: Owner | null
  alternate?: Owner | null
  _debugOwner?: Owner | null
}

/**
 * The name of the component that rendered a DOM element, read from React's dev-only fiber on the
 * element: its owner first (the component whose render wrote the JSX the stamp points at), then
 * the nearest component above it. A server component's owner is its debug info, which carries a
 * `name` instead of a `type`. Without a fiber the name comes from the stamp's file: `chat/builder-card.tsx:12`
 * gives `BuilderCard`.
 */
export function componentName(element: Element, src: string): string {
  const fiber = fiberOf(element)
  const owner = nameOf(fiber?._debugOwner)
  if (owner) {
    return owner
  }
  for (let above = fiber?.return; above; above = above.return) {
    const name = nameOf(above)
    if (name) {
      return name
    }
  }
  return nameFromFile(src)
}

function fiberOf(element: Element): Owner | undefined {
  return reactField(element, '__reactFiber$') as Owner | undefined
}

/** One of the fields React's DOM build puts on an element, named by its prefix and a random suffix. */
function reactField(element: Element, prefix: string): unknown {
  const key = Object.keys(element).find((name) => name.startsWith(prefix))
  return key ? (element as unknown as Record<string, unknown>)[key] : undefined
}

/**
 * The element's fiber as it is now. React leaves on an element the fiber it was created with,
 * which after a re-render can be the previous render's copy (`alternate`), whose owners hold
 * that render's props: after an edit that moved lines, or a render that took the other branch of a
 * `cond ? <Button …> : <Button …>`, the old line. The current copy's props are the ones React last
 * set on the element.
 */
function currentFiberOf(element: Element): Owner | undefined {
  const fiber = fiberOf(element)
  const alternate = fiber?.alternate
  return alternate && alternate.memoizedProps === reactField(element, '__reactProps$')
    ? alternate
    : fiber
}

const SHARED_UI = /(^|\/)components\/ui\//

/**
 * Where the code to change is, for an element stamped in a shared `components/ui/` folder: the
 * `file:line` of the JSX outside `components/ui/` that used the shared component, and the name of
 * the component whose render wrote it. Undefined for an element stamped elsewhere.
 *
 * It follows React's owners, not the DOM: a component laid out with the layout primitives renders
 * no element of its own, so the nearest stamp outside `components/ui/` above the element is often
 * its parent's. From the element's fiber, each owner up the chain is a component fiber whose props
 * the design runtime recorded with the JSX's `file:line` (`callSiteOf`). The first call site
 * outside `components/ui/` wins, so a shared component used inside another (`ConfirmDialog`
 * rendering `Button`) resolves to where the outer one was used. Props this runtime didn't make (an
 * element made inside a library, or cloned by Base UI's `render` prop) have no call site, and the
 * walk goes on to their owner. So a `<Button>` that a `<Tooltip>` clones gives the `<Tooltip>` line.
 *
 * Server components have no fiber, and their elements never pass through the browser's runtime.
 * When the chain reaches one, or ends, this falls back to the nearest stamp outside
 * `components/ui/` above the element, which may be a parent component's.
 */
export function pickOwner(element: Element, src: string): DesignKitPickMessage['owner'] {
  if (!SHARED_UI.test(src)) {
    return undefined
  }
  for (let fiber = currentFiberOf(element)?._debugOwner; isFiber(fiber); ) {
    const site = callSiteOf(fiber.memoizedProps)
    if (site && !SHARED_UI.test(site)) {
      return { src: site, component: nameOf(fiber._debugOwner) || nameFromFile(site) }
    }
    fiber = fiber._debugOwner
  }
  for (let above = element.parentElement?.closest('[data-src]'); above; ) {
    const aboveSrc = above.getAttribute('data-src') ?? ''
    if (aboveSrc && !SHARED_UI.test(aboveSrc)) {
      return { src: aboveSrc, component: componentName(above, aboveSrc) }
    }
    above = above.parentElement?.closest('[data-src]')
  }
  return undefined
}

function isFiber(owner: Owner | null | undefined): owner is Owner {
  return typeof owner?.tag === 'number'
}

/**
 * The element's visible text: `innerText`, each run of whitespace one space, trimmed, and cut to
 * `PICK_TEXT_LIMIT` characters and an "…" when longer. Undefined when there is none.
 */
export function pickText(element: Element): string | undefined {
  // biome-ignore lint/performance/useDomNodeTextContent: the text the user sees, not hidden text; once per pick
  const raw = (element as Partial<HTMLElement>).innerText ?? element.textContent ?? ''
  const text = raw.replace(/\s+/g, ' ').trim()
  const characters = Array.from(text)
  if (characters.length > PICK_TEXT_LIMIT) {
    return `${characters.slice(0, PICK_TEXT_LIMIT).join('').trimEnd()}…`
  }
  return text || undefined
}

function nameOf(owner: Owner | null | undefined): string {
  if (!owner) {
    return ''
  }
  if (typeof owner.type === 'string') {
    // A host element: not a component.
    return ''
  }
  if (owner.type) {
    return nameOfType(owner.type)
  }
  return typeof owner.name === 'string' ? owner.name : ''
}

function nameOfType(type: unknown): string {
  if (typeof type === 'function') {
    const named = type as { displayName?: string; name?: string }
    return named.displayName || named.name || ''
  }
  if (typeof type === 'object' && type !== null) {
    // memo() and forwardRef() wrap the function that has the name.
    const wrapper = type as { displayName?: string; render?: unknown; type?: unknown }
    return wrapper.displayName || nameOfType(wrapper.render) || nameOfType(wrapper.type)
  }
  return ''
}

function nameFromFile(src: string): string {
  const file = src.slice(0, src.lastIndexOf(':')).split('/').pop() ?? ''
  return file
    .replace(/\.[^.]*$/, '')
    .split(/[^a-z0-9]+/i)
    .filter(Boolean)
    .map((word) => word[0]?.toUpperCase() + word.slice(1))
    .join('')
}

/**
 * In a frame, tells the parent window which element was clicked, with its text and, for a shared
 * component, its owner: the chat's click-to-select. It is posted to `parentOrigin`, the origin of
 * the page that frames the preview, or to this page's own origin when none is given. Never to
 * every origin. Does nothing outside a frame.
 */
export function postPick(
  element: Element,
  src: string,
  add: boolean,
  parentOrigin?: string,
  parent: Window = window.parent
): void {
  if (parent === window) {
    return
  }
  const text = pickText(element)
  const owner = pickOwner(element, src)
  const message: DesignKitPickMessage = {
    type: PICK_MESSAGE_TYPE,
    src,
    component: componentName(element, src),
    add,
    ...(text ? { text } : {}),
    ...(owner ? { owner } : {}),
  }
  parent.postMessage(message, parentOrigin ?? window.location.origin)
}
