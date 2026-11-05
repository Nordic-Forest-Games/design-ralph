'use client'
import { useRouter } from 'next/navigation'
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react'
import { createPortal } from 'react-dom'
import { callSiteOwner, ownText, stampedAncestors } from './edit-client'
import { EDIT_ROUTE, type EditResult, TOKEN_ROUTE } from './edit-shared'
import { OVERLAY_CSS, PAGE_CSS } from './overlay-css'
import { postPick } from './pick'
import { STUB_STATE_COOKIE, type StubInfo, type StubState, type StubStates } from './stub-states'
import type { TweakSpec, TweakValues } from './tweak-spec'
import { useTweakPanel } from './tweaks'

const OPEN_KEY = 'design-kit.open'
const OUTLINE_KEY = 'design-kit.outline'

/**
 * The design-mode overlay: the tweak panel, stub states, stub outlines, alt-click to copy an
 * element's `file:line` (and, in a frame, to post it to the parent window), alt-double-click to
 * edit a text in place, and the picked element's tokens. Text and token edits are written to the
 * source with no model, through the edit routes. Lives in a shadow root so the app's CSS and the
 * panel's never meet.
 */
export function DesignOverlay({
  stubs,
  states,
  parentOrigin,
}: {
  stubs: StubInfo[]
  states: StubStates
  /** Where a pick is posted from a framed page: the framing page's origin. Without it, this page's own. */
  parentOrigin?: string
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [root, setRoot] = useState<ShadowRoot | null>(null)
  const [hover, setHover] = useState<{ rect: DOMRect; src: string } | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [picked, setPicked] = useState<{ element: Element; src: string } | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (host) {
      setRoot(host.shadowRoot ?? host.attachShadow({ mode: 'open' }))
    }
  }, [])

  useEffect(() => {
    if (!toast) {
      return
    }
    // A refusal's reason takes longer to read than "Copied".
    const timer = setTimeout(() => setToast(null), toast.length > 60 ? 6000 : 1600)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const host = hostRef.current
    const inOverlay = (event: Event) => (host ? event.composedPath().includes(host) : false)
    const sourceOf = (event: MouseEvent) =>
      event.target instanceof Element ? event.target.closest<HTMLElement>('[data-src]') : null

    const onMove = (event: MouseEvent) => {
      const element = event.altKey && !inOverlay(event) ? sourceOf(event) : null
      setHover(
        element?.dataset.src
          ? { rect: element.getBoundingClientRect(), src: element.dataset.src }
          : null
      )
    }
    const onClick = (event: MouseEvent) => {
      if (!event.altKey || inOverlay(event)) {
        return
      }
      const element = sourceOf(event)
      const src = element?.dataset.src
      if (!element || !src) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      setPicked({ element, src })
      postPick(element, src, event.shiftKey, parentOrigin)
      void copyText(src).then((copied) => setToast(copied ? `Copied ${src}` : src))
    }
    const onDoubleClick = (event: MouseEvent) => {
      if (!event.altKey || inOverlay(event)) {
        return
      }
      const element = sourceOf(event)
      const src = element?.dataset.src
      const text = element ? ownText(element) : ''
      if (!element || !src) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      if (!text) {
        setToast('This element has no text of its own to edit')
        return
      }
      setHover(null)
      setEditing({ element, src, text, rect: element.getBoundingClientRect() })
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Alt') {
        setHover(null)
      }
    }
    const clear = () => setHover(null)

    document.addEventListener('mousemove', onMove, true)
    document.addEventListener('click', onClick, true)
    document.addEventListener('dblclick', onDoubleClick, true)
    document.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('blur', clear)
    window.addEventListener('scroll', clear, true)
    return () => {
      document.removeEventListener('mousemove', onMove, true)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('dblclick', onDoubleClick, true)
      document.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('blur', clear)
      window.removeEventListener('scroll', clear, true)
    }
  }, [parentOrigin])

  return (
    <>
      <style>{PAGE_CSS}</style>
      <div ref={hostRef} data-design-kit="" />
      {root &&
        createPortal(
          <>
            <style>{OVERLAY_CSS}</style>
            {hover && <HoverBox rect={hover.rect} src={hover.src} />}
            {editing && (
              <TextEditor
                editing={editing}
                onDone={(message) => {
                  setEditing(null)
                  if (message) {
                    setToast(message)
                  }
                }}
              />
            )}
            <Panel stubs={stubs} initialStates={states} picked={picked} onMessage={setToast} />
            <output className="toast" aria-live="polite">
              {toast}
            </output>
          </>,
          root
        )}
    </>
  )
}

function HoverBox({ rect, src }: { rect: DOMRect; src: string }) {
  return (
    <div
      className="hover"
      style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
    >
      <span>{src}</span>
    </div>
  )
}

interface Editing {
  element: Element
  src: string
  text: string
  rect: DOMRect
}

async function post(route: string, body: object): Promise<EditResult> {
  try {
    const response = await fetch(route, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    return (await response.json()) as EditResult
  } catch (error) {
    return { ok: false, reason: String(error) }
  }
}

/**
 * The text of the element, in an input laid over it. Enter writes it to the source through the
 * edit route, and the page shows it on the next hot update or stub refresh; Escape or leaving the
 * input drops it. The page's own DOM is never touched: React owns it.
 */
function TextEditor({ editing, onDone }: { editing: Editing; onDone(message?: string): void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState(false)
  const style = getComputedStyle(editing.element)
  useEffect(() => {
    ref.current?.select()
  }, [])

  async function save() {
    const after = ref.current?.value.trim() ?? ''
    if (!after || after === editing.text) {
      onDone()
      return
    }
    setSaving(true)
    const result = await post(EDIT_ROUTE, {
      src: editing.src,
      before: editing.text,
      after,
      owner: callSiteOwner(editing.element),
      near: stampedAncestors(editing.element),
    })
    onDone(result.ok ? `Saved to ${result.file}` : `Not saved: ${result.reason}`)
  }

  const { rect } = editing
  return (
    <input
      ref={ref}
      className="text-edit"
      aria-label="Edit text"
      defaultValue={editing.text}
      disabled={saving}
      style={{
        top: rect.top,
        left: rect.left,
        width: Math.max(rect.width, 160),
        height: Math.max(rect.height, 24),
        font: style.font,
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          void save()
        } else if (event.key === 'Escape') {
          onDone()
        }
      }}
      onBlur={() => {
        if (!saving) {
          onDone()
        }
      }}
    />
  )
}

function Panel({
  stubs,
  initialStates,
  picked,
  onMessage,
}: {
  stubs: StubInfo[]
  initialStates: StubStates
  picked: { element: Element; src: string } | null
  onMessage(message: string): void
}) {
  const router = useRouter()
  const tweaks = useTweakPanel()
  const [open, setOpen] = useStoredFlag(OPEN_KEY, false)
  const [outline, setOutline] = useStoredFlag(OUTLINE_KEY, true)
  const [states, setStates] = useState(initialStates)
  const [refreshing, startRefresh] = useTransition()

  useEffect(() => {
    document.documentElement.toggleAttribute('data-design-kit-outline', outline)
  }, [outline])

  const setStubStates = useCallback(
    (next: StubStates) => {
      setStates(next)
      const value = encodeURIComponent(JSON.stringify(next))
      // biome-ignore lint/suspicious/noDocumentCookie: one synchronous write the server reads on refresh
      document.cookie = `${STUB_STATE_COOKIE}=${value}; path=/; samesite=lax`
      startRefresh(() => router.refresh())
    },
    [router]
  )

  const tweakKeys = Object.keys(tweaks?.specs ?? {}).sort()
  const forced = Object.keys(states).length

  if (!open) {
    return (
      <div className="dock">
        <button type="button" className="pill" onClick={() => setOpen(true)}>
          Design
          {tweakKeys.length > 0 && <span className="count">{tweakKeys.length} tweaks</span>}
          {forced > 0 && <span className="count warn">{forced} stub states</span>}
        </button>
      </div>
    )
  }

  return (
    <div className="dock">
      <section className="panel" aria-label="Design mode">
        <header>
          <strong>Design mode</strong>
          <button type="button" className="ghost" onClick={() => setOpen(false)}>
            Close
          </button>
        </header>

        <Group title="Tweaks" empty="No tweaks on this page.">
          {tweaks &&
            groupBySlug(tweakKeys, '.').map(([slug, keys]) => (
              <fieldset key={slug}>
                <legend>{slug}</legend>
                {keys.map((key) => (
                  <TweakControl
                    key={key}
                    name={key.slice(slug.length + 1)}
                    spec={tweaks.specs[key] as TweakSpec}
                    value={tweaks.values[key]}
                    onChange={(value) => tweaks.setValue(key, value)}
                  />
                ))}
              </fieldset>
            ))}
        </Group>

        <Group
          title="Stubs"
          empty="No stubs yet."
          action={
            forced > 0 ? (
              <button type="button" className="ghost" onClick={() => setStubStates({})}>
                All success
              </button>
            ) : null
          }
        >
          {groupBySlug(
            stubs.map((info) => info.id),
            '/'
          ).map(([slug, ids]) => (
            <fieldset key={slug}>
              <legend>{slug}</legend>
              {ids.map((id) => (
                <StubControl
                  key={id}
                  info={stubs.find((info) => info.id === id) as StubInfo}
                  state={states[id] ?? 'success'}
                  onChange={(state) => {
                    const { [id]: _old, ...rest } = states
                    setStubStates(state === 'success' ? rest : { ...rest, [id]: state })
                  }}
                />
              ))}
            </fieldset>
          ))}
          <label className="row">
            <span>Outline stubbed parts</span>
            <input
              type="checkbox"
              checked={outline}
              onChange={(event) => setOutline(event.target.checked)}
            />
          </label>
          {refreshing && <p className="hint">Reloading data…</p>}
        </Group>

        <Tokens picked={picked} onMessage={onMessage} />

        <p className="hint">
          Hold <kbd>Alt</kbd> and click an element to copy its <code>file:line</code>. In the chat's
          preview it also picks the element for your message; add <kbd>Shift</kbd> to pick several.
          <kbd>Alt</kbd>-double-click a text to edit it.
        </p>
      </section>
    </div>
  )
}

function Group({
  title,
  empty,
  action,
  children,
}: {
  title: string
  empty: string
  action?: ReactNode
  children: ReactNode
}) {
  const has = Array.isArray(children) ? children.some(Boolean) : Boolean(children)
  return (
    <div className="group">
      <div className="group-head">
        <h2>{title}</h2>
        {action}
      </div>
      {has ? children : <p className="hint">{empty}</p>}
    </div>
  )
}

function TweakControl({
  name,
  spec,
  value,
  onChange,
}: {
  name: string
  spec: TweakSpec
  value: TweakValues[string] | undefined
  onChange(value: TweakValues[string] | undefined): void
}) {
  const changed = value !== undefined
  const reset = changed ? (
    <button
      type="button"
      className="ghost reset"
      onClick={() => onChange(undefined)}
      aria-label={`Reset ${name}`}
    >
      Reset
    </button>
  ) : null

  switch (spec.type) {
    case 'slider': {
      const current = typeof value === 'number' ? value : spec.default
      return (
        <label className="row">
          <span>{name}</span>
          <input
            type="range"
            min={spec.min}
            max={spec.max}
            step={spec.step ?? 1}
            value={current}
            onChange={(event) => onChange(Number(event.target.value))}
          />
          <output className="num">{current}</output>
          {reset}
        </label>
      )
    }
    case 'toggle':
      return (
        <label className="row">
          <span>{name}</span>
          <input
            type="checkbox"
            checked={typeof value === 'boolean' ? value : spec.default}
            onChange={(event) => onChange(event.target.checked)}
          />
          {reset}
        </label>
      )
    case 'select': {
      const current = typeof value === 'string' ? value : spec.default
      return (
        <div className="row">
          <span>{name}</span>
          <div className="segments">
            {spec.options.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={option === current}
                onClick={() => onChange(option === spec.default ? undefined : option)}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      )
    }
    case 'color':
      return <ColorControl name={name} spec={spec} value={value} onChange={onChange} />
    case 'text':
      return (
        <label className="row">
          <span>{name}</span>
          <input
            type="text"
            value={typeof value === 'string' ? value : spec.default}
            onChange={(event) => onChange(event.target.value)}
          />
          {reset}
        </label>
      )
  }
}

function ColorControl({
  name,
  spec,
  value,
  onChange,
}: {
  name: string
  spec: Extract<TweakSpec, { type: 'color' }>
  value: TweakValues[string] | undefined
  onChange(value: string | undefined): void
}) {
  const [tokens, setTokens] = useState<string[]>([])
  useEffect(() => setTokens(themeColorTokens()), [])
  const current = typeof value === 'string' ? value : spec.default
  const options = tokens.includes(current) ? tokens : [current, ...tokens]
  return (
    <label className="row">
      <span>{name}</span>
      <span className="swatch" style={{ background: `var(--color-${current})` }} />
      <select
        value={current}
        onChange={(event) =>
          onChange(event.target.value === spec.default ? undefined : event.target.value)
        }
      >
        {options.map((token) => (
          <option key={token} value={token}>
            {token}
          </option>
        ))}
      </select>
    </label>
  )
}

/**
 * The page's tokens, each value editable and written to `tokens.css`. After an Alt-click, the
 * tokens the picked element's own CSS rules use come first.
 */
function Tokens({
  picked,
  onMessage,
}: {
  picked: { element: Element; src: string } | null
  onMessage(message: string): void
}) {
  const [version, setVersion] = useState(0)
  const [filter, setFilter] = useState('')
  // biome-ignore lint/correctness/useExhaustiveDependencies: version re-reads the sheets after a save
  const tokens = useMemo(() => rootTokens(), [version])
  const used = useMemo(
    () => (picked ? usedTokens(picked.element).filter((name) => tokens.has(name)) : []),
    [picked, tokens]
  )
  const all = [...tokens.keys()].filter((name) => name.includes(filter.trim()))

  async function save(name: string, value: string) {
    const result = await post(TOKEN_ROUTE, { name, value })
    onMessage(result.ok ? `Saved ${name}` : `Not saved: ${result.reason}`)
    // The stylesheet updates on the next hot update; read the values again after it.
    setTimeout(() => setVersion((v) => v + 1), 500)
  }

  const row = (name: string) => (
    <TokenRow key={`${name}@${version}`} name={name} value={tokens.get(name) ?? ''} onSave={save} />
  )
  return (
    <Group title="Tokens" empty="No tokens on :root.">
      {tokens.size > 0 && (
        <>
          {picked && (
            <fieldset>
              <legend title={picked.src}>Picked element</legend>
              {used.length > 0 ? (
                used.map(row)
              ) : (
                <p className="hint">Its own CSS uses no tokens.</p>
              )}
            </fieldset>
          )}
          <details>
            <summary>All tokens ({tokens.size})</summary>
            <input
              type="search"
              className="filter"
              aria-label="Filter tokens"
              placeholder="Filter"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
            {all.map(row)}
          </details>
        </>
      )}
    </Group>
  )
}

function TokenRow({
  name,
  value,
  onSave,
}: {
  name: string
  value: string
  onSave(name: string, value: string): void
}) {
  // Enter and then leaving the input is one save, not two.
  const saved = useRef(value)
  const commit = (input: HTMLInputElement) => {
    const next = input.value.trim()
    if (next && next !== saved.current) {
      saved.current = next
      onSave(name, next)
    }
  }
  return (
    <label className="row token">
      <span title={name}>{name.slice(2)}</span>
      {name.startsWith('--color-') && (
        <span className="swatch" style={{ background: `var(${name})` }} />
      )}
      <input
        type="text"
        defaultValue={value}
        aria-label={name}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            commit(event.currentTarget)
          }
        }}
        onBlur={(event) => commit(event.currentTarget)}
      />
    </label>
  )
}

function StubControl({
  info,
  state,
  onChange,
}: {
  info: StubInfo
  state: StubState
  onChange(state: StubState): void
}) {
  const options: StubState[] = ['success', ...info.states.filter((s) => s !== 'success'), 'loading']
  const name = info.id.slice(info.id.indexOf('/') + 1)
  return (
    <label className="row">
      <span title={info.id}>{name}</span>
      <select
        value={state}
        className={state === 'success' ? '' : 'forced'}
        onChange={(event) => onChange(event.target.value as StubState)}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  )
}

function groupBySlug(ids: string[], separator: string): [string, string[]][] {
  const groups = new Map<string, string[]>()
  for (const id of ids) {
    const slug = id.slice(0, id.indexOf(separator))
    groups.set(slug, [...(groups.get(slug) ?? []), id])
  }
  return [...groups]
}

const ROOT_SELECTOR = /(^|,)\s*(:root|:host|html)\s*(,|$)/

/** Calls `visit` on every style rule the page's stylesheets can be read for, inside @media too. */
function eachStyleRule(visit: (rule: CSSStyleRule) => void) {
  const walk = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSStyleRule) {
        visit(rule)
      } else if ('cssRules' in rule) {
        walk((rule as CSSGroupingRule).cssRules)
      }
    }
  }
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      walk(sheet.cssRules)
    } catch {
      // A cross-origin sheet can't be read.
    }
  }
}

/** Every custom property declared on `:root`, `:host` or `html`, with its value as written. */
function rootTokens(): Map<string, string> {
  const tokens = new Map<string, string>()
  eachStyleRule((rule) => {
    if (ROOT_SELECTOR.test(rule.selectorText)) {
      for (const property of Array.from(rule.style)) {
        if (property.startsWith('--')) {
          tokens.set(property, rule.style.getPropertyValue(property).trim())
        }
      }
    }
  })
  return new Map([...tokens].sort(([a], [b]) => a.localeCompare(b)))
}

/** The tokens the element's own matching rules and inline style read with `var()`, in order. */
function usedTokens(element: Element): string[] {
  const names = new Set<string>()
  const collect = (css: string) => {
    for (const match of css.matchAll(/var\(\s*(--[\w-]+)/g)) {
      names.add(match[1] as string)
    }
  }
  eachStyleRule((rule) => {
    try {
      if (element.matches(rule.selectorText)) {
        collect(rule.style.cssText)
      }
    } catch {
      // A selector this browser can't match against, such as a pseudo-element.
    }
  })
  collect((element as HTMLElement).style?.cssText ?? '')
  return [...names]
}

/** Theme colour tokens: every `--color-<name>` declared on `:root`, `:host` or `html`. */
function themeColorTokens(): string[] {
  return [...rootTokens().keys()]
    .filter((name) => name.startsWith('--color-'))
    .map((name) => name.slice('--color-'.length))
}

function useStoredFlag(key: string, fallback: boolean): [boolean, (value: boolean) => void] {
  const [value, setValue] = useState(fallback)
  useEffect(() => {
    try {
      const stored = localStorage.getItem(key)
      if (stored !== null) {
        setValue(stored === '1')
      }
    } catch {}
  }, [key])
  const set = useCallback(
    (next: boolean) => {
      setValue(next)
      try {
        localStorage.setItem(key, next ? '1' : '0')
      } catch {}
    },
    [key]
  )
  return [value, set]
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.append(area)
    area.select()
    const copied = document.execCommand('copy')
    area.remove()
    return copied
  }
}
