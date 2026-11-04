export type TweakSpec =
  | { type: 'slider'; min: number; max: number; step?: number; default: number }
  | { type: 'toggle'; default: boolean }
  | { type: 'select'; options: readonly string[]; default: string }
  | { type: 'color'; default: string }
  | { type: 'text'; default: string }

export type TweakValue<S extends TweakSpec> = S extends { type: 'slider' }
  ? number
  : S extends { type: 'toggle' }
    ? boolean
    : S extends { type: 'select'; options: readonly (infer O)[] }
      ? O
      : string

export type TweakValues = Record<string, number | boolean | string>

/** `<slug>.<what>`, both kebab-case; `<what>` may itself have dots. */
export const TWEAK_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+$/

/** The stored value if it still fits the spec, otherwise the default. */
export function coerceTweak<S extends TweakSpec>(spec: S, value: unknown): TweakValue<S> {
  return (fits(spec, value) ? value : spec.default) as TweakValue<S>
}

function fits(spec: TweakSpec, value: unknown): boolean {
  switch (spec.type) {
    case 'slider':
      return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= spec.min &&
        value <= spec.max
      )
    case 'toggle':
      return typeof value === 'boolean'
    case 'select':
      return typeof value === 'string' && spec.options.includes(value)
    case 'color':
    case 'text':
      return typeof value === 'string'
  }
}
