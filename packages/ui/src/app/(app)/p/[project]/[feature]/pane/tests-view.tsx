import type { DesignTest } from '@/lib/features/types'
import { Empty } from './empty'
import { RecordCard } from './record-card'
import { RecordList } from './record-list'

/** The design tests, one card each: Arrange, Act, Assert. Read-only (D17, D19). */
export function TestsView({ tests }: { tests: DesignTest[] }) {
  if (tests.length === 0) {
    return <Empty>Design tests are written once the frontend is settled.</Empty>
  }
  return (
    <RecordList>
      {tests.map((test) => (
        <RecordCard
          key={test.number}
          id={`T${test.number}`}
          title={test.title}
          fields={[
            { label: 'Arrange', text: test.arrange },
            { label: 'Act', text: test.act },
            { label: 'Assert', text: test.assert },
          ]}
        />
      ))}
    </RecordList>
  )
}
