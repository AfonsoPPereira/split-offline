# Split Offline

> **Status: planning.** No features are available yet.

Split Offline will let homes and groups of friends share expenses **even without a connection**. Changes are saved on the device first and synced later, without losing or duplicating data.

## Planned for the first version

- Groups with an invite link
- Expenses split equally or by exact amounts
- Balances and suggested settlements
- Full offline use, with sync when the connection returns
- A screen to resolve conflicting edits
- Live updates while online

## Planned stack

- **Web:** React, TypeScript, Vite, IndexedDB, installable as a PWA
- **API:** Ruby on Rails, PostgreSQL, Action Cable
- **Quality:** Vitest, RSpec, GitHub Actions

The sync design and the roadmap are in [docs/PLAN.md](docs/PLAN.md).
