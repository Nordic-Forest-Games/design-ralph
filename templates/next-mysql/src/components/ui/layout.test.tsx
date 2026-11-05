import { readFileSync } from 'node:fs'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  Card,
  Grid,
  Heading,
  type Length,
  Placeholder,
  Row,
  type Space,
  Stack,
  Text,
} from './layout'

const css = readFileSync(new URL('./layout.module.css', import.meta.url), 'utf8')

/** Each rule in layout.module.css: its selector and declarations. */
const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].map(
  ([, selector = '', body = '']) => ({
    selector: selector.trim(),
    declarations: Object.fromEntries(
      body
        .split(';')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const colon = line.indexOf(':')
          return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()]
        })
    ),
  })
)

/**
 * Renders the element and returns the declarations the module gives it: every rule that names
 * `className` and whose attribute and tag conditions the rendered element meets, in source order.
 */
function styleOf(element: ReactElement, className: string): Record<string, string> {
  const html = renderToStaticMarkup(element)
  const tag = html.match(/^<([a-z0-9]+)/)?.[1] ?? ''
  const attributes = new Map(
    [...(html.match(/^<[^>]*>/)?.[0] ?? '').matchAll(/(data-[\w-]+)="([^"]*)"/g)].map(
      ([, name, value]) => [name, value]
    )
  )
  const names = new RegExp(`\\.${className}(?![\\w-])`)
  const style: Record<string, string> = {}
  for (const rule of rules) {
    if (!names.test(rule.selector)) {
      continue
    }
    const conditions = [...rule.selector.matchAll(/\[(data-[\w-]+)(?:="([^"]*)")?\]/g)]
    const attributesMatch = conditions.every(([, name = '', value]) =>
      value === undefined ? attributes.has(name) : attributes.get(name) === value
    )
    const tagCondition = rule.selector.match(new RegExp(`([a-z0-9]+)\\.${className}`))?.[1]
    if (attributesMatch && (tagCondition === undefined || tagCondition === tag)) {
      Object.assign(style, rule.declarations)
    }
  }
  return style
}

const steps: Space[] = [1, 2, 3, 4, 5, 6, 7, 8]

/** A Length is that many --space-8 steps. */
const lengths: [Length, number][] = [
  ['xs', 2],
  ['sm', 3],
  ['md', 4],
  ['lg', 5],
  ['xl', 6],
]

describe('Stack', () => {
  it.each(steps)('gap and pad at step %i are that --space step', (step) => {
    const style = styleOf(<Stack gap={step} pad={step} />, 'stack')
    expect(style.gap).toBe(`var(--space-${step})`)
    expect(style.padding).toBe(`var(--space-${step})`)
  })

  it.each([
    ['start', 'flex-start'],
    ['center', 'center'],
    ['end', 'flex-end'],
    ['stretch', 'stretch'],
  ] as const)('align="%s" is align-items: %s', (align, value) => {
    expect(styleOf(<Stack align={align} />, 'stack')['align-items']).toBe(value)
  })

  it('is a column with gap 3, stretched, with no padding by default', () => {
    const style = styleOf(<Stack />, 'stack')
    expect(style).toMatchObject({
      'flex-direction': 'column',
      gap: 'var(--space-3)',
      'align-items': 'stretch',
    })
    expect(style.padding).toBeUndefined()
  })

  it('passes className and HTML props through', () => {
    const html = renderToStaticMarkup(
      <Stack className="mine" id="list" aria-label="Projects">
        <span>Billing</span>
      </Stack>
    )
    expect(html).toMatch(/class="[^"]* mine"/)
    expect(html).toContain('id="list"')
    expect(html).toContain('aria-label="Projects"')
    expect(html).toContain('<span>Billing</span>')
  })
})

describe('Row', () => {
  it.each(steps)('gap={%i} is --space-N', (step) => {
    expect(styleOf(<Row gap={step} />, 'row').gap).toBe(`var(--space-${step})`)
  })

  it.each([
    ['start', 'flex-start'],
    ['center', 'center'],
    ['end', 'flex-end'],
    ['baseline', 'baseline'],
    ['stretch', 'stretch'],
  ] as const)('align="%s" is align-items: %s', (align, value) => {
    expect(styleOf(<Row align={align} />, 'row')['align-items']).toBe(value)
  })

  it.each([
    ['start', 'flex-start'],
    ['center', 'center'],
    ['end', 'flex-end'],
    ['between', 'space-between'],
  ] as const)('justify="%s" is justify-content: %s', (justify, value) => {
    expect(styleOf(<Row justify={justify} />, 'row')['justify-content']).toBe(value)
  })

  it('wraps only when told to', () => {
    expect(styleOf(<Row wrap />, 'row')['flex-wrap']).toBe('wrap')
    expect(styleOf(<Row />, 'row')['flex-wrap']).toBeUndefined()
  })

  it('has gap 2, centred, from the start by default', () => {
    expect(styleOf(<Row />, 'row')).toMatchObject({
      display: 'flex',
      gap: 'var(--space-2)',
      'align-items': 'center',
      'justify-content': 'flex-start',
    })
  })
})

describe('Grid', () => {
  it.each(steps)('gap={%i} is --space-N', (step) => {
    expect(styleOf(<Grid gap={step} />, 'grid').gap).toBe(`var(--space-${step})`)
  })

  it.each([1, 2, 3, 4, 5, 6] as const)('cols={%i} is that many equal columns', (cols) => {
    expect(styleOf(<Grid cols={cols} />, 'grid')['grid-template-columns']).toBe(
      `repeat(${cols}, minmax(0, 1fr))`
    )
  })

  it.each(lengths)('min="%s" is columns at least %i × --space-8 wide', (min, times) => {
    expect(styleOf(<Grid min={min} />, 'grid')['grid-template-columns']).toBe(
      `repeat(auto-fill, minmax(min(calc(var(--space-8) * ${times}), 100%), 1fr))`
    )
  })

  it('takes min="md" and gap 4 by default', () => {
    expect(styleOf(<Grid />, 'grid')).toEqual(styleOf(<Grid min="md" gap={4} />, 'grid'))
  })
})

describe('Card', () => {
  it.each(steps)('pad={%i} is --space-N', (step) => {
    expect(styleOf(<Card pad={step} />, 'card').padding).toBe(`var(--space-${step})`)
  })

  it.each([
    ['surface', '--color-surface'],
    ['sunken', '--color-surface-sunken'],
    ['raised', '--color-surface-raised'],
    ['accent', '--color-accent-soft'],
    ['success', '--color-success-soft'],
    ['warning', '--color-warning-soft'],
    ['danger', '--color-danger-soft'],
  ] as const)('tone="%s" fills with %s', (tone, token) => {
    expect(styleOf(<Card tone={tone} />, 'card')['background-color']).toBe(`var(${token})`)
  })

  it('is a bordered surface with pad 4 by default', () => {
    expect(styleOf(<Card />, 'card')).toMatchObject({
      padding: 'var(--space-4)',
      border: '1px solid var(--color-border)',
      'border-radius': 'var(--radius-md)',
      'background-color': 'var(--color-surface)',
    })
  })
})

describe('Text', () => {
  it.each(['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'] as const)(
    'size="%s" is --text-%s',
    (size) => {
      expect(styleOf(<Text size={size} />, 'text')['font-size']).toBe(`var(--text-${size})`)
    }
  )

  it.each([
    ['default', '--color-text'],
    ['muted', '--color-text-muted'],
    ['subtle', '--color-text-subtle'],
    ['accent', '--color-accent'],
    ['success', '--color-success'],
    ['danger', '--color-danger'],
  ] as const)('tone="%s" is %s', (tone, token) => {
    expect(styleOf(<Text tone={tone} />, 'text').color).toBe(`var(${token})`)
  })

  it.each(['normal', 'medium', 'semibold'] as const)('weight="%s" is --weight-%s', (weight) => {
    expect(styleOf(<Text weight={weight} />, 'text')['font-weight']).toBe(`var(--weight-${weight})`)
  })

  it('is a <p> at the body size, colour and weight by default', () => {
    expect(renderToStaticMarkup(<Text>Saved</Text>)).toMatch(/^<p [^>]*>Saved<\/p>$/)
    expect(styleOf(<Text />, 'text')).toMatchObject({
      'font-size': 'var(--text-md)',
      color: 'var(--color-text)',
      'font-weight': 'var(--weight-normal)',
    })
  })

  it('renders a <span> with as="span", for text inside text', () => {
    expect(renderToStaticMarkup(<Text as="span">3 minutes</Text>)).toMatch(/^<span [^>]*>/)
  })
})

describe('Heading', () => {
  it.each([
    [1, '2xl'],
    [2, 'xl'],
    [3, 'lg'],
    [4, 'md'],
    [5, 'sm'],
    [6, 'xs'],
  ] as const)('level={%i} is an <h%i> at --text-%s', (level, size) => {
    const element = <Heading level={level}>Billing</Heading>
    expect(renderToStaticMarkup(element)).toMatch(
      new RegExp(`^<h${level} [^>]*>Billing</h${level}>$`)
    )
    expect(styleOf(element, 'heading')).toMatchObject({
      'font-size': `var(--text-${size})`,
      'font-weight': 'var(--weight-semibold)',
    })
  })
})

describe('Placeholder', () => {
  it.each(lengths)('height="%s" is at least %i × --space-8 tall', (height, times) => {
    expect(
      styleOf(<Placeholder label="Chart" height={height} />, 'placeholder')['min-height']
    ).toBe(`calc(var(--space-8) * ${times})`)
  })

  it('shows its label, and is sm by default', () => {
    const element = <Placeholder label="Weekly sign-ups chart" />
    expect(renderToStaticMarkup(element)).toContain('>Weekly sign-ups chart</div>')
    expect(styleOf(element, 'placeholder')['min-height']).toBe('calc(var(--space-8) * 3)')
  })
})

describe('types', () => {
  // tsc checks these: each line must fail to typecheck, or `pnpm typecheck` fails on the directive.
  it('rejects a step off the scale, a raw length, a token that does not exist, and cols with min', () => {
    const rejected = {
      // @ts-expect-error 0 is below the space scale
      gapZero: <Stack gap={0} />,
      // @ts-expect-error 9 is past the space scale
      padNine: <Stack pad={9} />,
      // @ts-expect-error a pixel count is not a step
      rowGap: <Row gap={12} />,
      // @ts-expect-error steps are whole
      gridGap: <Grid gap={2.5} />,
      // @ts-expect-error 10 is past the space scale
      cardPad: <Card pad={10} />,
      // @ts-expect-error cols and min are exclusive
      colsAndMin: <Grid cols={3} min="md" />,
      // @ts-expect-error 7 columns is past the scale
      cols: <Grid cols={7} />,
      // @ts-expect-error a raw length is not a Length
      gridMin: <Grid min="200px" />,
      // @ts-expect-error a raw length is not a Length
      height: <Placeholder label="Chart" height="300px" />,
      // @ts-expect-error a placeholder says what goes there
      noLabel: <Placeholder />,
      // @ts-expect-error there is no --text-4xl
      size: <Text size="4xl" />,
      // @ts-expect-error there is no text tone for --color-warning
      tone: <Text tone="warning" />,
      // @ts-expect-error there is no --weight-bold
      weight: <Text weight="bold" />,
      // @ts-expect-error there is no --color-primary-soft
      cardTone: <Card tone="primary" />,
      // @ts-expect-error there is no <h7>
      level: <Heading level={7} />,
      // @ts-expect-error a heading needs its level
      noLevel: <Heading>Billing</Heading>,
    }
    expect(Object.keys(rejected)).toHaveLength(16)
  })
})
