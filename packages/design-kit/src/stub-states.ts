/** The states a stub's JSON can hold. `loading` is not in the file: it is a delay the kit adds. */
export const STUB_FILE_STATES = ['success', 'empty', 'partial', 'error'] as const
export type StubFileState = (typeof STUB_FILE_STATES)[number]
export type StubState = StubFileState | 'loading'
export type StubStates = Record<string, StubState>

export interface StubInfo {
  id: string
  states: StubFileState[]
}

/** Cookie the overlay writes to force a stub into a state, as JSON `{ "<id>": "<state>" }`. */
export const STUB_STATE_COOKIE = 'design-kit-stubs'

/** Where the app mounts the stub refresh route (`stub-events.ts`), as `src/app<path>/route.ts`. */
export const STUB_EVENTS_ROUTE = '/design-kit/stub-events'

/** `<slug>/<name>`, both kebab-case. */
export const STUB_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/

export function isStubState(value: unknown): value is StubState {
  return value === 'loading' || STUB_FILE_STATES.includes(value as StubFileState)
}

/** Reads the cookie value, which may or may not still be URI-encoded. Bad input gives `{}`. */
export function parseStubStates(raw: string | undefined): StubStates {
  if (!raw) {
    return {}
  }
  for (const text of [raw, safeDecode(raw)]) {
    try {
      const parsed: unknown = JSON.parse(text)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return Object.fromEntries(
          Object.entries(parsed).filter(([id, state]) => STUB_ID.test(id) && isStubState(state))
        ) as StubStates
      }
    } catch {}
  }
  return {}
}

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}
