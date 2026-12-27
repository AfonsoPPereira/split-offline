import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api, errorMessage } from '../api/client'
import { BackLink } from '../components/BackLink'
import { syncGroups } from '../sync/groups'

/** The token is in the URL fragment, which browsers never send, so it stays out of server logs. */
export function JoinScreen() {
  const token = useLocation().hash.slice(1)
  const navigate = useNavigate()
  const [error, setError] = useState('')

  async function join() {
    setError('')
    try {
      const { group_id } = await api.acceptInvite(token)
      await syncGroups()
      navigate(`/groups/${group_id}`, { replace: true })
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  return (
    <main>
      <BackLink to="/">Groups</BackLink>
      <h1>Join a group</h1>
      <p>Members see each other's names and all the expenses of the group.</p>
      {error && <p role="alert">{error}</p>}
      <button type="button" onClick={join}>
        Join group
      </button>
    </main>
  )
}
