import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { db } from '../db/db'

export function Conflicts({ groupId }: { groupId: string }) {
  const conflicts = useLiveQuery(() => db.conflicts.where({ groupId }).toArray(), [groupId])
  return conflicts?.map(({ recordId, mine }) => (
    <div key={recordId} className="card conflict" role="alert">
      <p>Someone else also changed "{mine.description}". Nothing was overwritten.</p>
      <Link className="button" to={`/groups/${groupId}/conflicts/${recordId}`}>
        Compare and choose
      </Link>
    </div>
  ))
}
