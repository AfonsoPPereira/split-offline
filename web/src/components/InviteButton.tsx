import { useState } from 'react'
import { api, errorMessage } from '../api/client'
import { syncGroups } from '../sync/groups'

export function InviteButton({ groupId }: { groupId: string }) {
  const [link, setLink] = useState('')
  const [error, setError] = useState('')

  async function invite() {
    setError('')
    try {
      await syncGroups() // The group may have been created offline.
      const { token } = await api.createInvite(groupId)
      setLink(`${location.origin}/join#${token}`)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  if (link) {
    return (
      <label>
        Invite link, valid for 7 days
        <input readOnly value={link} onFocus={(event) => event.target.select()} />
      </label>
    )
  }
  return (
    <>
      <button type="button" className="secondary" onClick={invite}>
        Invite people
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
