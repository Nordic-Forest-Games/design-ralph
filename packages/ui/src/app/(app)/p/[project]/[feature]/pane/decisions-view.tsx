import { Badge } from '@/components/ui'
import type { Decision } from '@/lib/features/types'
import { Empty } from './empty'
import { RecordCard } from './record-card'
import { RecordList } from './record-list'

/** The decision log, one card each, in log order. Read-only (D16, D19). */
export function DecisionsView({ decisions }: { decisions: Decision[] }) {
  if (decisions.length === 0) {
    return <Empty>Decisions you settle in the chat are logged here.</Empty>
  }
  return (
    <RecordList>
      {decisions.map((decision) => (
        <RecordCard
          key={decision.number}
          id={`D${decision.number}`}
          title={decision.question}
          badge={decision.byAgent ? <Badge tone="accent">agent</Badge> : undefined}
          fields={[
            { label: 'Answer', text: decision.answer },
            { label: 'Why', text: decision.why },
          ]}
        />
      ))}
    </RecordList>
  )
}
