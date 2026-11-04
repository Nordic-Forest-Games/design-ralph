import { Fragment, type ReactNode } from 'react'
import { InlineMarkdown } from '../shared/markdown'
import styles from './record-card.module.css'

export interface RecordField {
  label: string
  text: string
}

/** One entry of a log, as a list item: its number, a heading, and labelled fields. */
export function RecordCard({
  id,
  title,
  badge,
  fields,
}: {
  id: string
  title: string
  badge?: ReactNode
  fields: RecordField[]
}) {
  return (
    <li className={styles.card}>
      <div className={styles.head}>
        <span className={styles.id}>{id}</span>
        {badge}
      </div>
      <h2 className={styles.title}>
        <InlineMarkdown>{title}</InlineMarkdown>
      </h2>
      <dl className={styles.fields}>
        {fields.map((field) => (
          <Fragment key={field.label}>
            <dt className={styles.label}>{field.label}</dt>
            <dd className={styles.value}>
              <InlineMarkdown>{field.text}</InlineMarkdown>
            </dd>
          </Fragment>
        ))}
      </dl>
    </li>
  )
}
