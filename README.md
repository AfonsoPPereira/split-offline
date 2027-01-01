# Split Offline

Shared expenses for homes and trips that **keep working without a connection**. Changes are saved on the device first and synced later, without losing or duplicating data.

![Two phones edit the same expense offline. When they reconnect, the second person compares both versions and chooses.](docs/images/conflict.gif)

> **[Try the demo](https://split-offline.onrender.com)** as Alice, Bruno or Carla, without signing up. The first visit after a quiet period takes about a minute, because the free plan sleeps. The data is invented, shared by all visitors, and starts over about once a day.

## What it does

- Groups with an invite link
- Expenses split equally or by exact amounts, always to the cent
- Balances and suggested payments to settle up
- Everything above works offline, except signing in and inviting people
- Changes reach other online devices in about a second
- When two people change the same field, the second one sees both versions and chooses

## How sync works

```mermaid
sequenceDiagram
    participant A as Ana's phone
    participant S as Server
    participant R as Rui's phone

    Note over A: Offline
    A->>A: Save expense + outbox entry (one transaction)
    Note over A: Online again
    A->>S: Push the outbox (each change has a UUID)
    S->>S: Lock group, skip known UUIDs, revision 130 to 131
    S-->>A: applied, version 1
    S-)R: "The group is at revision 131"
    R->>S: Pull changes after 130
    S-->>R: New, edited and deleted rows
```

The decisions behind it:

- **Every change can be sent twice.** The server stores the UUID and result of each change. If the answer is lost, the phone sends exactly the same change again and nothing is duplicated.
- **Each group has its own revision counter**, increased under a row lock. Timestamps depend on clocks. With a global sequence, a slow transaction can commit a lower number after a device has moved past it, and that change would be missed.
- **Conflicts are found per field.** Edits to different fields merge. For the same field, the server value stays until the second person chooses. The amount and its split count as one field, so shares always add up.
- **Live messages carry no data**, only the new revision. A lost message costs nothing, because the next pull brings everything.
- **Money is integer cents.** Leftover cents go to members in a fixed order, so every device calculates the same split.

The data model and the full conflict table are in [docs/PLAN.md](docs/PLAN.md).

## Stack

- **Web:** React, TypeScript, Vite, Dexie (IndexedDB), installable as a PWA
- **API:** Ruby on Rails, PostgreSQL, Action Cable
- **Tests:** Vitest with property tests, RSpec, Playwright with two browsers

## Run it locally

You need Docker.

```sh
docker compose up
```

- Web: http://localhost:5183
- API health check: http://localhost:3010/health

For a group with example data, run `docker compose exec api bin/rails demo:reset`. Then sign in as `alice@demo.example` or `bruno@demo.example`, with the password `split-offline-demo`.

### Tests

These need Ruby 4.0.10 and Node.js 26. Run each block from the root of the repository.

```sh
docker compose up -d db
export DB_PORT=5442
```

```sh
cd api
bundle install
bin/rails db:prepare
bundle exec rspec
```

```sh
cd web
npm install
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
```

## Deploy

The [Dockerfile](Dockerfile) builds one image in which Rails also serves the web app. It needs `DATABASE_URL`, `SECRET_KEY_BASE` and a proxy that handles HTTPS. Rate limits are counted per instance; live updates go through PostgreSQL, so they work with several.

### Public demo

[render.yaml](render.yaml) describes a free demo on Render, with a database on Neon. With `DEMO=true`, the sign-in page offers the demo accounts, and the data starts over when the app starts and is more than a day old. The first visit after a quiet period takes about a minute, because the free plan sleeps.

Visits to the demo are counted with GoatCounter, without cookies and without IDs of groups or expenses. Other installations send nothing: see [analytics.ts](web/src/analytics.ts).

## License

[MIT](LICENSE)
