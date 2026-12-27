import { Link } from 'react-router'
import { AuthForm } from '../components/AuthForm'

export function AuthScreen() {
  return (
    <main>
      <h1>Split Offline</h1>
      <p>Shared expenses that keep working without a connection. You only need one to sign in.</p>
      <AuthForm />
      <p>
        <Link to="/privacy">Privacy</Link>
      </p>
    </main>
  )
}
