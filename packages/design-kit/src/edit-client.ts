// What the overlay sends with a text edit, read from the page. Client code.

/** A React fiber or a server component's debug info: what an owner chain is made of. */
interface Owner {
  type?: unknown
  name?: unknown
  _debugOwner?: Owner | null
  owner?: Owner | null
}

function fiberOf(element: Element): Owner | undefined {
  const key = Object.keys(element).find((name) => name.startsWith('__reactFiber$'))
  return key ? (element as unknown as Record<string, Owner>)[key] : undefined
}

function ownerOf(node: Owner | null | undefined): Owner | undefined {
  return node?._debugOwner ?? node?.owner ?? undefined
}

function nameOf(node: Owner | undefined): string | undefined {
  const type = node?.type as { displayName?: string; name?: string } | string | undefined
  if (typeof type === 'function') {
    return (type as { displayName?: string }).displayName || (type as { name: string }).name
  }
  if (type === undefined && typeof node?.name === 'string') {
    return node.name
  }
  return undefined
}

/**
 * The component whose JSX passed the element its text, when the element is drawn by another
 * component: for a `<button>` that `Button` renders, the component that says `<Button>Send</Button>`.
 * That is the owner of the element's owner: a fiber's `_debugOwner`, or a server component's
 * `owner` in its debug info. Undefined when React's dev build doesn't say.
 */
export function callSiteOwner(element: Element): string | undefined {
  return nameOf(ownerOf(ownerOf(fiberOf(element))))
}

/** `data-src` of the element's stamped ancestors, nearest first, at most `limit`. */
export function stampedAncestors(element: Element, limit = 8): string[] {
  const found: string[] = []
  for (let at = element.parentElement; at && found.length < limit; at = at.parentElement) {
    const src = (at as HTMLElement).dataset?.src
    if (src) {
      found.push(src)
    }
  }
  return found
}

/** The element's own text, as the page shows it: its direct text nodes, whitespace collapsed. */
export function ownText(element: Element): string {
  return Array.from(element.childNodes)
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent ?? '')
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}
