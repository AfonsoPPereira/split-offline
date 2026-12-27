# Split Offline

> **Status: in development.** Accounts, groups and invites work. Expenses, balances and settlements work without a connection and sync between devices later. Conflicting edits are refused, but cannot be resolved in the app yet.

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

## Run it locally

You need Docker.

```sh
docker compose up
```

- Web: http://localhost:5183
- API health check: http://localhost:3010/health

To run the checks outside Docker (Ruby 4.0.10 and Node.js 26), start only the database:

```sh
docker compose up -d db
cd api && bundle install && DB_PORT=5442 bin/rails db:prepare && DB_PORT=5442 bundle exec rspec
cd web && npm install && npm run lint && npm test
```

The sync design and the roadmap are in [docs/PLAN.md](docs/PLAN.md).
