import { Badge } from '@/components/ui'
import type { Prd } from '@/lib/features/types'
import { Markdown } from '../shared/markdown'
import { Empty } from './empty'
import styles from './prd-view.module.css'

/** prd.md rendered as markdown, then one row per slice. Read-only (D18, D19, D20). */
export function PrdView({ prd }: { prd: Prd | null }) {
  if (!prd) {
    return <Empty>The PRD is written once the design tests and the backend are settled.</Empty>
  }
  return (
    <div className={styles.prd}>
      <Markdown>{prd.markdown}</Markdown>
      <section className={styles.slices}>
        <h2 className={styles.heading}>Slices</h2>
        {prd.slices.length === 0 ? (
          <Empty>They appear here once the PRD is cut into slices.</Empty>
        ) : (
          <div className={styles.wrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Slice</th>
                  <th scope="col">Type</th>
                  <th scope="col">Design tests</th>
                  <th scope="col">Blocked by</th>
                </tr>
              </thead>
              <tbody>
                {prd.slices.map((slice) => (
                  <tr key={slice.key}>
                    <th scope="row">
                      <span className={styles.key}>{slice.key}</span>
                      {slice.title}
                      {slice.type === 'HITL' && slice.hitlReason && (
                        <span className={styles.reason}>{slice.hitlReason}</span>
                      )}
                    </th>
                    <td>
                      <Badge tone={slice.type === 'HITL' ? 'warning' : 'neutral'}>
                        {slice.type}
                      </Badge>
                    </td>
                    <td className={styles.numbers}>
                      {slice.designTests.length > 0
                        ? slice.designTests.map((number) => `T${number}`).join(', ')
                        : '—'}
                    </td>
                    <td className={styles.numbers}>
                      {slice.blockedBy.length > 0
                        ? slice.blockedBy
                            .map((blocker) =>
                              typeof blocker === 'number' ? `Slice ${blocker}` : blocker
                            )
                            .join(', ')
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
