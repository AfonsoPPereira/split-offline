# Split Offline: instructions for Claude Code

Shared expenses for homes and trips that keep working without a connection and sync later without losing data.
This is a public portfolio project by a senior full-stack engineer. Code quality and a clear history matter.

Read `docs/PLAN.md` before any work. It is the source of truth for scope, data model and PR order.

## Structure

- `web/`: React, TypeScript, Vite, Dexie (IndexedDB), Vitest
- `api/`: Ruby on Rails (API mode), PostgreSQL, Action Cable, RSpec
- One repository. `api/` must not contain its own `.git`
- The sibling folder `../tarifa-watch` uses the same stack. Reuse its setup and CI once they exist. Do not change files there.

## Working rules

- Work on **one PR from the plan at a time**, on its own branch. Never commit to `main` after the initial commit.
- Check the real state of the repository first. Do not assume that earlier steps are done.
- Write tests with the code, and run tests and linters before saying a step is done.
- Small commits with conventional messages (`feat:`, `fix:`, `chore:`, `test:`, `docs:`).
- Show the diff and ask before you commit, push, open a pull request or create the GitHub repository.
- Code, comments, commits and docs in English. Talk to the author in European Portuguese.
- Explain non-obvious decisions briefly. The author must be able to defend them in an interview.
- Update `README.md` when setup or status changes. Never describe unfinished features as done.

## Domain rules

- Money is integer cents, never floats. Shares must always add up to the total.
- Offline first: write to IndexedDB, then sync. The UI never waits for the network.
- Every mutation has a UUID and is safe to send twice.
- Use the per-group revision counter for pulls, not timestamps or a global sequence.
- Never resolve a conflict about money silently.

## Never commit

`api/config/master.key`, `.env` files, credentials, or any code or data from an employer.
