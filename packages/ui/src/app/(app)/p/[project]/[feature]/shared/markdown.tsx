import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import styles from './markdown.module.css'

/**
 * A whole document: headings, lists and GFM tables. Raw HTML in the source is not rendered.
 * `compact` sets it in chat scale: body-size headings and tighter gaps.
 */
export function Markdown({ children, compact }: { children: string; compact?: boolean }) {
  return (
    <div className={compact ? `${styles.prose} ${styles.compact}` : styles.prose}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          table: ({ children: rows }) => (
            <div className={styles.tableWrap}>
              <table className={styles.table}>{rows}</table>
            </div>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}

/** One run of text with code spans, bold and italics, and nothing else: no block elements. */
export function InlineMarkdown({ children }: { children: string }) {
  return (
    <span className={styles.inline}>
      <ReactMarkdown
        allowedElements={['p', 'code', 'em', 'strong']}
        unwrapDisallowed
        components={{ p: ({ children: text }) => <>{text}</> }}
      >
        {children}
      </ReactMarkdown>
    </span>
  )
}
