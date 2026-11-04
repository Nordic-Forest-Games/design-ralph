'use client'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { coerceTweak, type TweakSpec, type TweakValue, type TweakValues } from './tweak-spec'

export const TWEAKS_ROUTE = '/design-kit/tweaks'

interface TweakContextValue {
  values: TweakValues
  specs: Record<string, TweakSpec>
  setValue(key: string, value: TweakValues[string] | undefined): void
  register(key: string, spec: TweakSpec): () => void
}

const TweakContext = createContext<TweakContextValue | null>(null)

/**
 * A value the user changes live in the overlay panel. Outside design mode, and on main after the
 * bake, it is just `spec.default`.
 */
export function useTweak<const S extends TweakSpec>(key: string, spec: S): TweakValue<S> {
  const context = useContext(TweakContext)
  const specJson = JSON.stringify(spec)
  const register = context?.register
  useEffect(() => register?.(key, JSON.parse(specJson)), [register, key, specJson])
  return coerceTweak(spec, context?.values[key])
}

/** Holds the tweak values and the specs registered on the page; saves changes to tweaks.json. */
export function TweakProvider({
  initial,
  children,
}: {
  initial: TweakValues
  children: ReactNode
}) {
  const [values, setValues] = useState(initial)
  const [specs, setSpecs] = useState<Record<string, TweakSpec>>({})
  const counts = useRef(new Map<string, number>())
  const pending = useRef<{ set: TweakValues; unset: Set<string> }>({ set: {}, unset: new Set() })
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const flush = useCallback(() => {
    const { set, unset } = pending.current
    pending.current = { set: {}, unset: new Set() }
    void fetch(TWEAKS_ROUTE, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ set, unset: [...unset] }),
    }).catch((error: unknown) => console.warn('[design-kit] tweaks.json not saved', error))
  }, [])

  const setValue = useCallback<TweakContextValue['setValue']>(
    (key, value) => {
      setValues((current) => {
        const next = { ...current }
        if (value === undefined) {
          delete next[key]
        } else {
          next[key] = value
        }
        return next
      })
      if (value === undefined) {
        delete pending.current.set[key]
        pending.current.unset.add(key)
      } else {
        pending.current.set[key] = value
        pending.current.unset.delete(key)
      }
      clearTimeout(timer.current)
      timer.current = setTimeout(flush, 200)
    },
    [flush]
  )

  const register = useCallback<TweakContextValue['register']>((key, spec) => {
    counts.current.set(key, (counts.current.get(key) ?? 0) + 1)
    setSpecs((current) => ({ ...current, [key]: spec }))
    return () => {
      const left = (counts.current.get(key) ?? 1) - 1
      counts.current.set(key, left)
      if (left === 0) {
        setSpecs(({ [key]: _gone, ...rest }) => rest)
      }
    }
  }, [])

  const value = useMemo(
    () => ({ values, specs, setValue, register }),
    [values, specs, setValue, register]
  )
  return <TweakContext value={value}>{children}</TweakContext>
}

export function useTweakPanel(): TweakContextValue | null {
  return useContext(TweakContext)
}
