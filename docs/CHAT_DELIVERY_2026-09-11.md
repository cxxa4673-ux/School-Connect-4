# Peer chat delivery — audit + fixes (2026-09-11)

**Sawal (as asked):** *“Main apne dost ki unique ID connect karke message bhejunga —
jayega ya nahi? Agar nahi, to kyu? Aur kaise theek kar sakte ho?”*

**Short answer:** the code path is now correct end-to-end **for a real Supabase
account** — but only when three things outside the code are also true, and on
this checkout none of them are (there is no `.env`, so `/api/public-config`
answers `{"supabaseUrl":"","supabaseAnonKey":""}`). A message can only travel
between two devices that share a backend; with no backend, "chat works" means
"it works on my screen".

---

## 1. What actually has to be true for a DM to reach your friend

| # | Requirement | How to check in 20 seconds | If it is false |
| --- | --- | --- | --- |
| 1 | The deployment has `SUPABASE_URL` + `SUPABASE_ANON_KEY` (and the `VITE_` twins) | open `https://<your-site>/api/public-config` → both fields non-empty | the app runs in `local` mode: nothing leaves the browser, **no message can reach anybody** |
| 2 | Your friend's `SC-…` ID belongs to a **registered account in the same project** | their Profile shows that ID, and they signed up on the same site | `addPeerChatByUniqueId` refuses with “No account found with ID …” (by design — no ghost chats) |
| 3 | `supabase/migrations/20260908120000_chat_realtime_and_columns.sql` is applied | Supabase → SQL editor: `select last_read_at from chat_channels limit 1;` and `select sent_at_iso from chat_messages limit 1;` both parse | the columns and the `supabase_realtime` publication are missing → live delivery off, writes degraded (the client now survives this — see fix 2.2 — but you lose instant delivery) |

Both accounts must also stay signed in somewhere; the receiving side learns
about the conversation from Realtime, or from the 5 s / 20 s poll fallback.

**Checking those three does not need dashboards any more** — see
[`CHAT_SCHEMA_CHECK_HOWTO.md`](./CHAT_SCHEMA_CHECK_HOWTO.md) for the step-by-step, and:

* `GET /api/chat/health` on the deployment — backend, columns, publication, RLS,
  unique-ID constraint, as booleans + fixes (60 s cached, rate-limited, returns no
  row data). Backed by `src/server/chatDeliveryHealth.ts`.
* `npm run check:chat` — the same questions from a laptop, against a URL + anon key
  (`scripts/check-chat-schema.mjs`; `--site` also checks what the deployed build was
  configured with).
* `select * from chat_delivery_health();` in the Supabase SQL editor, once
  `supabase/migrations/023_chat_delivery_guard.sql` has been run — that file also
  re-applies migration `20260908120000`'s columns and the publication membership,
  idempotently, and decides publication from the catalog instead of relying on
  `EXCEPTION WHEN duplicate_object OR undefined_object` (which does NOT catch
  `undefined_table`, so the original block would abort the whole script on a
  project where the chat tables were missing).

---

## 2. Defects found in this pass, and what changed

PR #33 fixed the ordering race (channel row before its first message) and PR
#34 the `is_edited` not-null batch killer. This pass found **four more ways the
same conversation still silently died**. All four were silent: your bubble
looked sent, and the other device had nothing to fetch.

### 2.1 One readable-but-unwritable channel poisoned every chat write (permanent)

`filterScopedChannels()` keeps a conversation a user may **look at**: a teacher
or admin keeps every class group of their school, a student keeps a channel that
names them as `studentId`. The database is stricter on writes
(`channel_member_insert` / `channel_member_update` accept a row only when
`auth.uid()` is in `participant_ids`, or the account is the moderator).

Bulk upserts are sent as **one SQL statement**, so Postgres aborts every row in
the batch as soon as one row fails. A staff account therefore failed *every*
chat write, forever — and for a student it was enough that a cached class-group
row sat in the same batch as the brand-new peer DM.

**Fix** — `src/lib/chatWriteScope.ts` (`canWriteChannelRow`) is applied to the
channel write in `AppContext`: read scope and write scope are now two different
things, and a row this account cannot save is never sent. It is still saved by
whoever *is* a member.

### 2.2 One bad row still sank the good ones (any table, any cause)

A rejected message (deleted channel, a channel id colliding with another
account's primary key, a not-null edge) aborted its whole batch.

**Fix** — `upsertCollectionResult()` in `src/services/dataService.ts`
recognises row-level rejections (`isRowLevelRejection`: RLS 42501, not-null
23502, FK 23503, check 23514, unique 23505, plus their PostgREST wordings) and
**bisects** the batch until the offenders stand alone. Good rows land; the
caller receives `failed: [{ id, error }]` — so the per-message “Not sent” tick
marks exactly the messages that failed instead of the whole chat. Bounded
(`QUARANTINE_MAX_ROWS = 200`, and only for row-level errors, so a dead network
still costs one attempt).

### 2.3 Every send re-wrote the entire transcript

The write-through upserted **all** of the account's messages on **every** state
change. A long chat = a multi-thousand-row request per keystroke-driven render
(slow, easy for the backend to refuse, and it dragged unrelated rows into the
same statement as your new message).

**Fix** — `rowFingerprint()` (content hash, key-order independent) records what
the server confirmed; only changed or never-saved rows are sent. A send now
writes: the conversation row (if its content changed) + the new message.
Confirmed rows are recorded even when a later render supersedes the run, so an
in-flight write can no longer force a full re-send.

Two related stability bugs fixed on the way: seeded/auto messages carried no
`sentAtIso`, and rows whose only timestamp was the display clock (`"10:34 AM"`)
fell back to `new Date()` — a different value every run, so those rows hashed
differently forever and were re-upserted on every change (and kept bumping
`lastMessageTime`, reordering the peer's list). New messages carry
`sentAtIso`, and the fallback instant is frozen per row id.

### 2.4 `chan_peer_${Date.now()}` — ids that collide across accounts

`chat_channels.id` is `text PRIMARY KEY` and every write is an upsert on it. Two
accounts pressing “Add classmate” in the same millisecond minted the **same**
channel id, turning one student's create into an UPDATE of the other's row —
rejected by RLS, which then aborted the whole batch (see 2.2). `msg_init_…`
had the same flaw.

**Fix** — `src/lib/localId.ts` (`uniqueLocalId`) = readable prefix + base36 time
+ UUID/random suffix, used for every locally-minted channel and greeting id.

### 2.5 A failed send now self-heals, and local mode says so

* `AppContext` pumps the chat write-through again on `online` and when the tab
  regains focus, if anything is still pending or flagged failed. Before this,
  “⚠️ Not sent · Retry” waited on the user finding the button.
* `DoubtChatSystem` shows a red **“This device only”** chip when storage mode is
  `local`. Silence used to look like “the backend is slow” while the truth was
  “there is no backend”.

---

## 3. Evidence

`npx tsc --noEmit` clean · `npm test` → **759 passed** (25 new).

* `src/lib/__tests__/chatBatchIsolation.test.ts` (14) — a batch carrying one
  RLS-rejected row still delivers the other rows; `failed` names only the
  offender; isolation costs ~log₂(n) requests, not n; non-row-level errors are
  not re-attempted; oversized batches are not split; unknown-column recovery
  still works alongside it. **All three delivery assertions fail without the
  fix** (verified by re-running with the code disabled).
* `src/lib/__tests__/chatWriteScope.test.ts` (8) — write-scope predicate,
  fingerprint stability under key reordering, `uniqueLocalId` uniqueness.
* `src/lib/__tests__/peerChatDelivery.test.tsx` (3 new, 6 total) — provider
  level: a read-only class group in my cache is never sent while my new peer DM
  is; the greeting + follow-up still persist; a send writes only the new
  message; two conversations added in the same millisecond get different ids.

---

## 4. Known limitations (not bugs introduced here)

1. ~~`unread_count` / `is_online` / `last_message` live on one shared
   `chat_channels` row, so two devices last-write-win on those cosmetic fields.
   Per-viewer state needs its own table (`channel_reads`), not a client fix.~~
   **Fixed 2026-10-27** — migration `20261027120000_channel_reads.sql` adds
   `channel_reads (user_id, channel_id, last_read_at)`, RLS-scoped to the caller.
   `markChannelRead` writes my own row, sign-in merges my positions onto the
   channel list (`src/lib/chatUnread.ts`) and counts what arrived after them
   (`countUnreadSince`). The old shared columns stay as a fallback for a project
   that has not applied the migration, and `is_online` / `last_message` remain
   cosmetic shared fields.
2. No read receipts: the tick stops at “Delivered to the server”.
3. Local/demo mode has no directory to resolve IDs against — by design, the
   modal now says so.
4. Reactions/edits on a peer's row are mirrored locally and re-sent by the
   sender's device; the DB `toggle_message_reaction` function remains the
   authority for cross-user reactions.
