/** `message.type` of an element pick. A listener tells the kit's messages apart from any other by it. */
export const PICK_MESSAGE_TYPE = 'design-kit:pick'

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
    typeof message.add === 'boolean'
  )
}

/** What a React fiber, or a server component's debug info, is read through. */
interface Owner {
  type?: unknown
  name?: unknown
  return?: Owner | null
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
  const key = Object.keys(element).find((name) => name.startsWith('__reactFiber$'))
  return key ? (element as unknown as Record<string, Owner>)[key] : undefined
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
 * In a frame, tells the parent window which element was clicked: the chat's click-to-select. It is
 * posted to `parentOrigin`, the origin of the page that frames the preview, or to this page's own
 * origin when none is given. Never to every origin. Does nothing outside a frame.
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
  const message: DesignKitPickMessage = {
    type: PICK_MESSAGE_TYPE,
    src,
    component: componentName(element, src),
    add,
  }
  parent.postMessage(message, parentOrigin ?? window.location.origin)
}
