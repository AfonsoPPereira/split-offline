import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { Route, Routes } from 'react-router'
import { usePageViews } from './analytics'
import { NotFound } from './components/NotFound'
import { db } from './db/db'
import { AccountScreen } from './screens/AccountScreen'
import { AuthScreen } from './screens/AuthScreen'
import { ConflictScreen } from './screens/ConflictScreen'
import { ExpenseScreen } from './screens/ExpenseScreen'
import { GroupScreen } from './screens/GroupScreen'
import { GroupsScreen } from './screens/GroupsScreen'
import { JoinScreen } from './screens/JoinScreen'
import { PrivacyScreen } from './screens/PrivacyScreen'
import { SettleScreen } from './screens/SettleScreen'
import { useSync } from './sync/useSync'

export default function App() {
  usePageViews()
  const profile = useLiveQuery(async () => (await db.profile.toCollection().first()) ?? null)
  if (profile === undefined) return null
  // Keeps the URL, so an invite link still works after signing in.
  return (
    <Routes>
      <Route path="/privacy" element={<PrivacyScreen />} />
      <Route path="*" element={profile ? <SignedIn key={profile.id} /> : <AuthScreen />} />
    </Routes>
  )
}

function SignedIn() {
  useSync()
  useEffect(() => {
    // Without this, the browser may delete unsent changes when the device runs out of space.
    void navigator.storage?.persist?.()
  }, [])
  return (
    <Routes>
      <Route path="/" element={<GroupsScreen />} />
      <Route path="/account" element={<AccountScreen />} />
      <Route path="/join" element={<JoinScreen />} />
      <Route path="/groups/:groupId" element={<GroupScreen />} />
      <Route path="/groups/:groupId/expenses/new" element={<ExpenseScreen />} />
      <Route path="/groups/:groupId/expenses/:expenseId" element={<ExpenseScreen />} />
      <Route path="/groups/:groupId/conflicts/:recordId" element={<ConflictScreen />} />
      <Route path="/groups/:groupId/settle" element={<SettleScreen />} />
      <Route path="*" element={<NotFound what="page" />} />
    </Routes>
  )
}
