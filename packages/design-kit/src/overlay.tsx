'use client'
import { useRouter } from 'next/navigation'
import { type ReactNode, useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { createPortal } from 'react-dom'
import { OVERLAY_CSS, PAGE_CSS } from './overlay-css'
import { postPick } from './pick'
import { STUB_STATE_COOKIE, type StubInfo, type StubState, type StubStates } from './stub-states'
import type { TweakSpec, TweakValues } from './tweak-spec'
import { useTweakPanel } from './tweaks'

const OPEN_KEY = 'design-kit.open'
const OUTLINE_KEY = 'design-kit.outline'

/**
 * The design-mode overlay: the tweak panel, stub states, stub outlines, and alt-click to copy an
 * element's `file:line` (and, in a frame, to post it to the parent window). Lives in a shadow
 * root so the app's CSS and the panel's never meet.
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
    const timer = setTimeout(() => setToast(null), 1600)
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
      postPick(element, src, event.shiftKey, parentOrigin)
      void copyText(src).then((copied) => setToast(copied ? `Copied ${src}` : src))
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Alt') {
        setHover(null)
      }
    }
    const clear = () => setHover(null)

    document.addEventListener('mousemove', onMove, true)
    document.addEventListener('click', onClick, true)
    document.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('blur', clear)
    window.addEventListener('scroll', clear, true)
    return () => {
      document.removeEventListener('mousemove', onMove, true)
      document.removeEventListener('click', onClick, true)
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
            <Panel stubs={stubs} initialStates={states} />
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

function Panel({ stubs, initialStates }: { stubs: StubInfo[]; initialStates: StubStates }) {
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

        <p className="hint">
          Hold <kbd>Alt</kbd> and click an element to copy its <code>file:line</code>. In the chat's
          preview it also picks the element for your message; add <kbd>Shift</kbd> to pick several.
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

/** Theme colour tokens: every `--color-<name>` declared on `:root`, `:host` or `html`. */
function themeColorTokens(): string[] {
  const names = new Set<string>()
  const walk = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (
        rule instanceof CSSStyleRule &&
        /(^|,)\s*(:root|:host|html)\s*(,|$)/.test(rule.selectorText)
      ) {
        for (const property of Array.from(rule.style)) {
          if (property.startsWith('--color-')) {
            names.add(property.slice('--color-'.length))
          }
        }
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
  return [...names].sort()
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
