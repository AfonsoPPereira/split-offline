import { BackLink } from './BackLink'

export function NotFound({ what }: { what: string }) {
  return (
    <main>
      <BackLink to="/">Groups</BackLink>
      <h1>Not found</h1>
      <p>This {what} does not exist on this device.</p>
    </main>
  )
}
