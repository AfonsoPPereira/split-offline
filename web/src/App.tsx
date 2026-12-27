import { Route, Routes } from 'react-router'
import { NotFound } from './components/NotFound'
import { ExpenseScreen } from './screens/ExpenseScreen'
import { GroupScreen } from './screens/GroupScreen'
import { GroupsScreen } from './screens/GroupsScreen'
import { SettleScreen } from './screens/SettleScreen'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<GroupsScreen />} />
      <Route path="/groups/:groupId" element={<GroupScreen />} />
      <Route path="/groups/:groupId/expenses/new" element={<ExpenseScreen />} />
      <Route path="/groups/:groupId/expenses/:expenseId" element={<ExpenseScreen />} />
      <Route path="/groups/:groupId/settle" element={<SettleScreen />} />
      <Route path="*" element={<NotFound what="page" />} />
    </Routes>
  )
}
