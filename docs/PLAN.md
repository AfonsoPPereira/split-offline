# Split Offline: project plan

> Working name. Shared expenses for homes and trips that **keep working without a connection** and sync later without losing data.

Start this after Tarifa Watch is public. It reuses the same setup (Rails API, React + TypeScript, PostgreSQL, CI).

## 1. Scope

**MVP user story:** On a trip with no signal, two people add expenses on their own phones. When both are back online, they see the same list and the same balances.

| In the MVP | Later | Out |
|---|---|---|
| Groups with an invite link | Several currencies | Real payments |
| Expenses split equally or by exact amounts | Receipt photos | Bank connections |
| Balances and suggested settlements | Recurring expenses | |
| Full offline use, sync, conflict screen | Desktop app with Tauri | |
| Live updates when online | CSV export | |

Splitting bills is a common idea. **The sync is what makes this project worth showing**, so protect that time and keep the rest simple.

## 2. How sync works

### On the device
1. Every change is written to IndexedDB (via Dexie) first, so the UI never waits for the network.
2. The same transaction adds an entry to a local `outbox`.
3. Record IDs are UUIDs created on the device, so new records need no server round trip.

### Push: `POST /groups/:id/sync`
Sends the outbox in order. Each mutation has its own UUID:

```json
{
  "mutation_id": "uuid",
  "type": "expense.update",
  "record_id": "uuid",
  "base_version": 3,
  "changes": { "amount_cents": 4200 }
}
```

The server stores processed mutation IDs. If the connection drops and the phone retries, the change is **not applied twice**.

### Pull: `GET /groups/:id/changes?after=128`
Returns everything after the last revision the device has seen, including deletions.

Each group has a `revision` counter, increased while its row is locked. A global sequence is not safe here: a slower transaction can commit a lower number after a client has already moved past it, and that change would be missed.

### Conflicts

| Situation | Result |
|---|---|
| Two people add different expenses | Both kept |
| Edits to different fields | Merged |
| Edits to the same field | Server value stays, the second person chooses |
| Edit against delete | Delete wins, the edit can be restored as a new expense |
| Amount and split edited separately | Treated as one field, so shares always add up |

Money is never resolved silently by "last write wins".

### Live updates
Action Cable sends only "group X is now at revision 131". Clients then pull. If a message is lost, the next pull still brings everything.

## 3. Money rules

- Integer cents, never floats.
- **Shares must add up to the total.** EUR 10.00 split by 3 is 3.34 + 3.33 + 3.33. The extra cent goes to members in a fixed order, so every device gets the same answer.
- Balances are calculated from expenses and settlements, never stored as the source of truth.
- Settlements: match the largest debtor with the largest creditor. This needs at most `n - 1` payments for `n` people. It is not always the minimum possible, and the README should say so.

## 4. Data model

| Table | Main columns |
|---|---|
| `users` | email, password_digest, name |
| `groups` | id (uuid), name, currency, revision |
| `memberships` | group_id, user_id, role |
| `invites` | group_id, token_digest, expires_at |
| `expenses` | id (uuid), group_id, payer_id, description, amount_cents, spent_on, split_mode, version, field_versions, revision, deleted_at |
| `expense_shares` | expense_id, user_id, amount_cents |
| `settlements` | id (uuid), group_id, from_id, to_id, amount_cents, version, revision, deleted_at |
| `processed_mutations` | mutation_id (unique), group_id, user_id, result |

`field_versions` stores the version in which each field last changed. This is how the server tells edits to the same field from edits to different ones.

Deleted rows keep `deleted_at`, so other devices learn about the deletion.

## 5. Screens

1. **Groups**
2. **Group:** expenses, balances, sync status (synced, pending, offline)
3. **Add or edit expense**
4. **Settle up**
5. **Resolve conflict:** both versions side by side

## 6. Work plan

One pull request per row. At about one per week, roughly 3 months.

| PR | Content | Done when |
|---|---|---|
| 1 | Repo and CI, copied from Tarifa Watch | CI is green |
| 2 | Split and settlement logic in TypeScript | Property tests: shares always equal the total |
| 3 | Local-only app with IndexedDB | Fully usable in airplane mode |
| 4 | Accounts, groups, invites | Non-members get 404 |
| 5 | Push with idempotent mutations | Sending the same batch twice changes nothing |
| 6 | Pull by revision, including deletions | A new device rebuilds the full group |
| 7 | Conflict detection and screen | Every row in the conflict table has a test |
| 8 | Live updates | Two browsers update within about a second |
| 9 | Two-device end-to-end test | Offline edits on both sides converge |
| 10 | PWA, public demo | Installs, works offline after the first visit |
| 11 | README with sync diagram and a short GIF | Conflict demo understood in 30 seconds |

PR 3 comes before any backend on purpose: if the app works offline first, sync is an addition and not a rewrite.

## 7. Known risks

- **Browser storage can be cleared**, notably on iOS. Show clearly when changes are still pending and ask for persistent storage.
- **Background sync is not supported in every browser.** Sync when the app opens, regains focus or comes back online.
- **App updates change the local database.** Version the Dexie schema from the first release.
- **Removed members** may still have pending changes. The server rejects them with a clear message.

## 8. Before going public

- [ ] No secrets in the Git history
- [ ] Commits use a personal email
- [ ] Demo group with invented people, reset daily
- [ ] Short privacy note and account deletion
