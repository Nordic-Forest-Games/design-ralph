import type { ComponentProps, HTMLAttributes } from 'react'
import styles from './layout.module.css'

/*
 * Layout primitives. Lay a screen out with these, and write a CSS Module only for what they
 * can't express. Each prop becomes a data attribute, and `layout.module.css` maps each value to
 * one token. Every one passes `className` and the usual HTML props through.
 *
 * <Card>
 *   <Stack gap={2}>
 *     <Heading level={2}>Billing</Heading>
 *     <Text tone="muted">Invoices, payment methods and the customer portal.</Text>
 *     <Row justify="end">
 *       <Button>Edit</Button>
 *     </Row>
 *   </Stack>
 * </Card>
 */

/** A step on the spacing scale: `gap={3}` is `--space-3`. 1–8 are 4, 8, 12, 16, 24, 32, 48 and 64px. */
export type Space = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

/** A length in steps of `--space-8`: xs 128px, sm 192px, md 256px, lg 320px, xl 384px. */
export type Length = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

export interface StackProps extends ComponentProps<'div'> {
  /** Space between children. Default 3. */
  gap?: Space
  /** Where children sit across the column. Default `stretch`, full width. */
  align?: 'start' | 'center' | 'end' | 'stretch'
  /** Padding on all four sides. Default none. */
  pad?: Space
}

/** Children in a column. */
export function Stack({ gap = 3, align = 'stretch', pad, className, ...props }: StackProps) {
  return (
    <div
      {...props}
      className={`${styles.stack} ${className ?? ''}`}
      data-gap={gap}
      data-align={align}
      data-pad={pad}
    />
  )
}

export interface RowProps extends ComponentProps<'div'> {
  /** Space between children. Default 2. */
  gap?: Space
  /** Where children sit across the row. Default `center`. */
  align?: 'start' | 'center' | 'end' | 'baseline' | 'stretch'
  /** Where children sit along the row; `between` pushes the first and last to the ends. Default `start`. */
  justify?: 'start' | 'center' | 'end' | 'between'
  /** Let children wrap onto more lines when the row is too narrow. Default false. */
  wrap?: boolean
}

/** Children side by side. */
export function Row({
  gap = 2,
  align = 'center',
  justify = 'start',
  wrap = false,
  className,
  ...props
}: RowProps) {
  return (
    <div
      {...props}
      className={`${styles.row} ${className ?? ''}`}
      data-gap={gap}
      data-align={align}
      data-justify={justify}
      data-wrap={wrap ? '' : undefined}
    />
  )
}

/** `cols` or `min`, never both. With neither, the grid takes `min="md"`. */
type GridColumns =
  | {
      /** That many equal columns, at every width. */
      cols?: 1 | 2 | 3 | 4 | 5 | 6
      min?: never
    }
  | {
      /** Columns at least this wide, as many as fit, so the grid reflows on narrow screens. */
      min?: Length
      cols?: never
    }

export type GridProps = ComponentProps<'div'> &
  GridColumns & {
    /** Space between cells, both ways. Default 4. */
    gap?: Space
  }

/** Children in equal columns. */
export function Grid({ cols, min, gap = 4, className, ...props }: GridProps) {
  return (
    <div
      {...props}
      className={`${styles.grid} ${className ?? ''}`}
      data-cols={cols}
      data-min={cols ? undefined : (min ?? 'md')}
      data-gap={gap}
    />
  )
}

export interface CardProps extends ComponentProps<'div'> {
  /** Padding on all four sides. Default 4. */
  pad?: Space
  /**
   * The fill: `surface`, `sunken` and `raised` are the `--color-surface*` tokens, with a border;
   * `accent`, `success`, `warning` and `danger` are their `--color-*-soft` tokens. Default `surface`.
   */
  tone?: 'surface' | 'sunken' | 'raised' | 'accent' | 'success' | 'warning' | 'danger'
}

/** A bordered surface that groups related content. Lay out its inside with a Stack. */
export function Card({ pad = 4, tone = 'surface', className, ...props }: CardProps) {
  return (
    <div
      {...props}
      className={`${styles.card} ${className ?? ''}`}
      data-pad={pad}
      data-tone={tone}
    />
  )
}

export interface TextProps extends HTMLAttributes<HTMLElement> {
  /** A `--text-*` size. Default `md`, the body size. */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl'
  /** `default` is `--color-text`, `muted` and `subtle` are `--color-text-*`, the rest `--color-*`. Default `default`. */
  tone?: 'default' | 'muted' | 'subtle' | 'accent' | 'success' | 'danger'
  /** A `--weight-*`. Default `normal`. */
  weight?: 'normal' | 'medium' | 'semibold'
  /** `span` for text inside other text, a button or a label, where a `p` isn't allowed. Default `p`. */
  as?: 'p' | 'span'
}

/** A run of text on the type scale. */
export function Text({
  size = 'md',
  tone = 'default',
  weight = 'normal',
  as: Tag = 'p',
  className,
  ...props
}: TextProps) {
  return (
    <Tag
      {...props}
      className={`${styles.text} ${className ?? ''}`}
      data-size={size}
      data-tone={tone}
      data-weight={weight}
    />
  )
}

export interface HeadingProps extends HTMLAttributes<HTMLHeadingElement> {
  /** The outline level: `level={2}` renders an `<h2>`. Its size follows: 1 is `--text-2xl` down to 6 at `--text-xs`. */
  level: 1 | 2 | 3 | 4 | 5 | 6
}

/** A heading, semibold, sized by its level. */
export function Heading({ level, className, ...props }: HeadingProps) {
  const Tag = `h${level}` as const
  return <Tag {...props} className={`${styles.heading} ${className ?? ''}`} />
}

export interface PlaceholderProps extends ComponentProps<'div'> {
  /** What will go here, shown in the box: "Weekly sign-ups chart". */
  label: string
  /** The box's least height. Default `sm`, 192px. */
  height?: Length
}

/** A dashed grey box that holds the place of content not built yet. Children show under the label. */
export function Placeholder({
  label,
  height = 'sm',
  className,
  children,
  ...props
}: PlaceholderProps) {
  return (
    <div {...props} className={`${styles.placeholder} ${className ?? ''}`} data-height={height}>
      {label}
      {children}
    </div>
  )
}
