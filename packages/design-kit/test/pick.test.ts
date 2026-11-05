// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { jsxDEV } from '../src/jsx-dev-runtime'
import {
  componentName,
  isPickMessage,
  PICK_TEXT_LIMIT,
  parseParentOrigin,
  pickOwner,
  pickText,
} from '../src/pick'

/** An element with the fiber React's dev build attaches to it. */
function elementWith(fiber: object): Element {
  return { __reactFiber$abc123: fiber } as unknown as Element
}

function BuilderCard() {
  return null
}

function QuestionCard() {
  return null
}

function SettingsPage() {
  return null
}

function UserMenu() {
  return null
}

function Shared() {
  return null
}

/** A component fiber, as React's dev build keeps it. */
function componentFiber(type: unknown, memoizedProps: unknown, owner: object | null = null) {
  return { tag: 0, type, memoizedProps, _debugOwner: owner }
}

/** The fiber of a DOM element whose JSX `owner`'s render wrote. */
function hostFiber(owner: object | null) {
  return { tag: 5, type: 'span', memoizedProps: {}, _debugOwner: owner }
}

/** The props of a component element the design runtime made at `file:line`. */
function propsMadeAt(src: string): unknown {
  const [fileName, line] = src.split(':')
  const source = { fileName: `[project]/${fileName}`, lineNumber: Number(line) }
  return (jsxDEV(Shared, {}, undefined, false, source, undefined) as { props: unknown }).props
}

/** Elements in the page with their stamps, the innermost returned. */
function stamped(...srcs: string[]): HTMLElement {
  let parent: HTMLElement = document.body
  parent.replaceChildren()
  for (const src of srcs) {
    const child = document.createElement('div')
    child.dataset.src = src
    parent.append(child)
    parent = child
  }
  return parent
}

const BADGE = 'packages/ui/src/components/ui/badge.tsx:11'
const BUTTON = 'packages/ui/src/components/ui/button.tsx:21'

describe('isPickMessage', () => {
  const pick = { type: 'design-kit:pick', src: 'a/b.tsx:3', component: 'B', add: false }

  it('accepts a pick, with or without its text and owner', () => {
    expect(isPickMessage(pick)).toBe(true)
    expect(
      isPickMessage({
        ...pick,
        text: 'Recommended',
        owner: { src: 'app/question-card.tsx:120', component: 'QuestionCard' },
      })
    ).toBe(true)
  })

  it('refuses a text or owner of the wrong shape', () => {
    for (const text of [null, 3, ['Recommended']]) {
      expect(isPickMessage({ ...pick, text })).toBe(false)
    }
    for (const owner of [
      null,
      'app/question-card.tsx:120',
      { src: 'app/question-card.tsx:120' },
      { src: '', component: 'QuestionCard' },
      { src: 'app/question-card.tsx:120', component: 7 },
    ]) {
      expect(isPickMessage({ ...pick, owner })).toBe(false)
    }
  })

  it('refuses other messages and malformed picks', () => {
    expect(isPickMessage(null)).toBe(false)
    expect(isPickMessage('design-kit:pick')).toBe(false)
    expect(isPickMessage({ type: 'other', src: 'a.tsx:1', component: 'A', add: false })).toBe(false)
    expect(isPickMessage({ type: 'design-kit:pick', src: '', component: 'A', add: false })).toBe(
      false
    )
    expect(isPickMessage({ type: 'design-kit:pick', src: 'a.tsx:1', component: 'A' })).toBe(false)
  })
})

describe('componentName', () => {
  it("reads the owner's function name", () => {
    const element = elementWith({ _debugOwner: { type: BuilderCard } })
    expect(componentName(element, 'x/builder-card.tsx:9')).toBe('BuilderCard')
  })

  it('looks through memo and forwardRef wrappers', () => {
    const memo = { $$typeof: Symbol.for('react.memo'), type: BuilderCard }
    const forwarded = { $$typeof: Symbol.for('react.forward_ref'), render: BuilderCard }
    expect(componentName(elementWith({ _debugOwner: { type: memo } }), 'a.tsx:1')).toBe(
      'BuilderCard'
    )
    expect(componentName(elementWith({ _debugOwner: { type: forwarded } }), 'a.tsx:1')).toBe(
      'BuilderCard'
    )
  })

  it("reads a server component's debug info, which has a name and no type", () => {
    const element = elementWith({ _debugOwner: { name: 'AppLayout', env: 'Server' } })
    expect(componentName(element, 'x/layout.tsx:5')).toBe('AppLayout')
  })

  it('falls back to the nearest component above the element', () => {
    const element = elementWith({ return: { type: 'div', return: { type: BuilderCard } } })
    expect(componentName(element, 'x/other.tsx:5')).toBe('BuilderCard')
  })

  it("names the stamp's file when there is no fiber", () => {
    expect(componentName({} as Element, 'packages/ui/src/chat/builder-card.tsx:12')).toBe(
      'BuilderCard'
    )
    expect(componentName({} as Element, 'packages/ui/src/app/page.tsx:12')).toBe('Page')
  })
})

describe('pickText', () => {
  function withText(textContent: string, innerText?: string): Element {
    const element = document.createElement('div')
    element.textContent = textContent
    if (innerText !== undefined) {
      Object.defineProperty(element, 'innerText', { value: innerText })
    }
    return element
  }

  it('collapses each run of whitespace to one space, and trims', () => {
    expect(pickText(withText('\n  Wrap onto a\t\tsecond row \n\n Recommended  '))).toBe(
      'Wrap onto a second row Recommended'
    )
  })

  it('reads the visible text, innerText, where the browser has it', () => {
    expect(pickText(withText('Send Sending…', 'Send'))).toBe('Send')
  })

  it(`cuts the text to ${PICK_TEXT_LIMIT} characters and an ellipsis`, () => {
    expect(pickText(withText('x'.repeat(PICK_TEXT_LIMIT)))).toBe('x'.repeat(PICK_TEXT_LIMIT))
    expect(pickText(withText('x'.repeat(PICK_TEXT_LIMIT + 1)))).toBe(
      `${'x'.repeat(PICK_TEXT_LIMIT)}…`
    )
    // Counted in characters, so an emoji on the cut is never split in half.
    const head = 'x'.repeat(PICK_TEXT_LIMIT - 1)
    expect(pickText(withText(`${head}🙂 tail`))).toBe(`${head}🙂…`)
    // No space before the ellipsis.
    expect(pickText(withText(`${head} tail`))).toBe(`${head}…`)
  })

  it('is undefined when the element has no text', () => {
    expect(pickText(withText(''))).toBeUndefined()
    expect(pickText(withText(' \n\t '))).toBeUndefined()
  })
})

describe('pickOwner', () => {
  beforeEach(() => {
    process.env.DESIGN_MODE = '1'
  })
  afterEach(() => {
    delete process.env.DESIGN_MODE
  })

  it('names the call site that used a shared component, and the component that wrote it', () => {
    const questionCard = componentFiber(QuestionCard, {})
    const badge = componentFiber(
      Shared,
      propsMadeAt('packages/ui/src/app/chat/question-card.tsx:120'),
      questionCard
    )
    expect(pickOwner(elementWith(hostFiber(badge)), BADGE)).toEqual({
      src: 'packages/ui/src/app/chat/question-card.tsx:120',
      component: 'QuestionCard',
    })
  })

  it('goes past a shared component used inside another, to where the outer one was used', () => {
    const page = componentFiber(SettingsPage, {})
    const confirmDialog = componentFiber(
      Shared,
      propsMadeAt('packages/ui/src/app/settings/page.tsx:30'),
      page
    )
    const button = componentFiber(
      Shared,
      propsMadeAt('packages/ui/src/components/ui/dialog.tsx:113'),
      confirmDialog
    )
    expect(pickOwner(elementWith(hostFiber(button)), BUTTON)).toEqual({
      src: 'packages/ui/src/app/settings/page.tsx:30',
      component: 'SettingsPage',
    })
  })

  it("goes past props the runtime didn't make, such as a Base UI clone, to their owner", () => {
    const userMenu = componentFiber(UserMenu, {})
    const menuTrigger = componentFiber(
      Shared,
      propsMadeAt('packages/ui/src/components/shell/user-menu.tsx:13'),
      userMenu
    )
    const baseTrigger = componentFiber(
      Shared,
      propsMadeAt('packages/ui/src/components/ui/menu.tsx:24'),
      menuTrigger
    )
    const clonedButton = componentFiber(Shared, { variant: 'ghost' }, baseTrigger)
    expect(pickOwner(elementWith(hostFiber(clonedButton)), BUTTON)).toEqual({
      src: 'packages/ui/src/components/shell/user-menu.tsx:13',
      component: 'UserMenu',
    })
  })

  it("reads the element's current fiber, not the copy from the render before", () => {
    const owner = componentFiber(QuestionCard, {})
    const before = hostFiber(componentFiber(Shared, propsMadeAt('app/card.tsx:10'), owner))
    const now = hostFiber(componentFiber(Shared, propsMadeAt('app/card.tsx:13'), owner))
    Object.assign(before, { alternate: now })
    const element = { __reactFiber$abc: before, __reactProps$abc: now.memoizedProps }
    expect(pickOwner(element as unknown as Element, BADGE)?.src).toBe('app/card.tsx:13')
  })

  it('falls back to the nearest stamp outside components/ui when the owner is a server component', () => {
    const badge = stamped(
      'packages/ui/src/app/p/page.tsx:14',
      'packages/ui/src/components/ui/layout.tsx:40',
      BADGE
    )
    // A server component's owner is its debug info: no fiber, and props from the server.
    Object.assign(badge, { __reactFiber$abc: hostFiber({ name: 'Badge', env: 'Server' }) })
    expect(pickOwner(badge, BADGE)).toEqual({
      src: 'packages/ui/src/app/p/page.tsx:14',
      component: 'Page',
    })

    // A shared client component a server component used: its props came from the server.
    const server = { name: 'ProjectPage', env: 'Server' }
    Object.assign(badge, {
      __reactFiber$abc: hostFiber(componentFiber(Shared, { tone: 'accent' }, server)),
    })
    expect(pickOwner(badge, BADGE)?.src).toBe('packages/ui/src/app/p/page.tsx:14')
  })

  it('has no owner for an element stamped outside components/ui, or with nothing outside it', () => {
    const questionCard = componentFiber(QuestionCard, {})
    const element = elementWith(hostFiber(questionCard))
    expect(pickOwner(element, 'packages/ui/src/app/chat/question-card.tsx:120')).toBeUndefined()
    expect(pickOwner(stamped('packages/ui/src/components/ui/layout.tsx:40', BADGE), BADGE)).toBe(
      undefined
    )
  })
})

describe('parseParentOrigin', () => {
  it('is undefined when the variable is unset or blank', () => {
    expect(parseParentOrigin(undefined)).toBeUndefined()
    expect(parseParentOrigin('')).toBeUndefined()
    expect(parseParentOrigin('  ')).toBeUndefined()
  })

  it('reduces a URL to its origin', () => {
    expect(parseParentOrigin('http://localhost:3000')).toBe('http://localhost:3000')
    expect(parseParentOrigin(' https://harness.example.com/p/harness?x=1 ')).toBe(
      'https://harness.example.com'
    )
  })

  it('refuses a value that is not an http(s) origin, never a wildcard', () => {
    for (const value of ['*', 'localhost:3000', 'harness', 'file:///tmp/x', 'null']) {
      expect(() => parseParentOrigin(value)).toThrow(/DESIGN_KIT_PARENT_ORIGIN must be/)
    }
  })
})
