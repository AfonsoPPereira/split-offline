import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'

const ACTIONS = { create: 'added', update: 'edited', delete: 'deleted' }

export function Issues({ groupId }: { groupId: string }) {
  const issues = useLiveQuery(() => db.issues.where({ groupId }).toArray(), [groupId])
  return issues?.map((issue) => (
    <div key={issue.id} className="card" role="alert">
      <p>
        The server refused {issue.changes.description ? `"${issue.changes.description}"` : `a ${issue.recordType}`} you{' '}
        {ACTIONS[issue.action]}: {issue.message}.
      </p>
      <button type="button" className="secondary" onClick={() => db.issues.delete(issue.id)}>
        OK
      </button>
    </div>
  ))
}
