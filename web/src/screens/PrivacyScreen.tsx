import { BackLink } from '../components/BackLink'

export function PrivacyScreen() {
  return (
    <main>
      <BackLink to="/">Back</BackLink>
      <h1>Privacy</h1>
      <p>The server stores your name, your email, a hash of your password, and the groups you take part in.</p>
      <p>Members of a group see each other's names and all of its expenses. Nobody sees your email.</p>
      <p>One cookie keeps you signed in. There is no advertising.</p>
      <p>
        The public site counts visits with <a href="https://www.goatcounter.com/help/privacy">GoatCounter</a>, without
        cookies. It receives the type of page, the site you came from, your screen width, which demo account you open,
        and what every web request contains, such as your IP address and browser. It never receives names, expenses, or
        the addresses of groups and invites.
      </p>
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
