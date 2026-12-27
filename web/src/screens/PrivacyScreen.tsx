import { BackLink } from '../components/BackLink'

export function PrivacyScreen() {
  return (
    <main>
      <BackLink to="/">Back</BackLink>
      <h1>Privacy</h1>
      <p>The server stores your name, your email, a hash of your password, and the groups you take part in.</p>
      <p>Members of a group see each other's names and all of its expenses. Nobody sees your email.</p>
      <p>One cookie keeps you signed in. There is no advertising and no tracking.</p>
      <p>
        Your groups are also stored on this device, so that they open without a connection. Signing out removes them
        from it.
      </p>
      <p>
        You can delete your account at any time. Your name and email are removed, and your expenses stay in the groups
        under "Deleted user".
      </p>
    </main>
  )
}
