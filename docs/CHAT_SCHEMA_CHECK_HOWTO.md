# Chat schema + Realtime check — step by step (kya karna hai, exactly)

> Ye usi line ka detail hai jo `CHAT_DELIVERY_2026-09-11.md` me table thi:
> **“migration `20260908120000_chat_realtime_and_columns.sql` lagi hai ya nahi?”**
> Ye migration do kaam karti hai —
> **A)** 4 columns add karti hai: `chat_messages.sent_at_iso`, `chat_messages.is_edited`,
> `chat_messages.is_deleted`, `chat_channels.last_read_at`
> **B)** `chat_channels` + `chat_messages` ko `supabase_realtime` **publication** me daalti hai
>
> A missing → client purane schema par degrade ho jaata hai (ab crash nahi karta, par
> order/read-state theek se persist nahi hota). B missing → **live delivery band**:
> dost ka browser instantly kuch nahi paayega, sirf 5-second poll ya reload par aayega.

Neeche 4 raste hain. **Sabse pehle Step 1 karo (10 second, bina kisi setup ke).**

---

## Step 1 — Browser me 10-second check (koi tool nahi chahiye)

Dono kholo aur dekho:

| URL | Kya dekhna hai | Matlab |
| --- | --- | --- |
| `https://school-connect-4-bvtv.vercel.app/api/public-config` | `supabaseUrl` aur `supabaseAnonKey` **khaali** (`""`) hain? | Haan khaali → aapka live build **local mode** me hai. Chat device se bahar hi nahi jaati. Migration se pehle **ye** theek karo (Step 4). |
| `https://school-connect-4-bvtv.vercel.app/api/chat/health` | `ok`, `checks`, `fixes` | Naya machine-check (latest code deploy hone ke baad). `checks.col_*` = migration A, `checks.published_*` = migration B. 404 aaye = abhi purana build live hai, pehle deploy karo. |

## Step 2 — Laptop se ek command (repo chahiye, Supabase dashboard nahi)

```bash
npm run check:chat -- --site https://school-connect-4-bvtv.vercel.app
# ya seedha project dekar:
npm run check:chat -- --url https://<PROJECT_REF>.supabase.co --anon <ANON_KEY>
```

`.env` mojood ho to flags ki zaroorat nahi (`SUPABASE_URL` / `SUPABASE_ANON_KEY` aaap
apne aap uth jaate hain). Output aisa hai:

```
✅  chat table: chat_messages
❌  column: chat_messages.sent_at_iso
    ↳ supabase/migrations/023_chat_delivery_guard.sql ko Supabase → SQL Editor me paste karke Run karo
✅  Realtime publication me chat_messages (live delivery ke liye ZAROORI)
VERDICT: ❌ abhi message doosre device tak nahi …
```

Ye **sirf public metadata** poochhta hai (`limit=0` reads — ek bhi row nahi padhta, koi
private data nahi jaata). Exit code: `0` = ready, `1` = kuch missing, `2` = poochha hi
nahi ja saka (network/URL galat). `--json` bhi hai.

## Step 3 — Supabase dashboard me confirm (read-only query)

Supabase → **SQL Editor** → **New query** → ye paste karo → **Run**:

```sql
select
  to_regclass('public.chat_channels') is not null                          as "table chat_channels",
  to_regclass('public.chat_messages') is not null                          as "table chat_messages",
  exists (select 1 from pg_attribute a where a.attrelid = to_regclass('public.chat_messages')
          and a.attname = 'sent_at_iso' and a.attnum > 0)                  as "col sent_at_iso",
  exists (select 1 from pg_attribute a where a.attrelid = to_regclass('public.chat_messages')
          and a.attname = 'is_edited' and a.attnum > 0)                    as "col is_edited",
  exists (select 1 from pg_attribute a where a.attrelid = to_regclass('public.chat_messages')
          and a.attname = 'is_deleted' and a.attnum > 0)                   as "col is_deleted",
  exists (select 1 from pg_attribute a where a.attrelid = to_regclass('public.chat_channels')
          and a.attname = 'last_read_at' and a.attnum > 0)                 as "col last_read_at",
  exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
          and tablename = 'chat_messages')                                  as "realtime chat_messages",
  exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
          and tablename = 'chat_channels')                                   as "realtime chat_channels";
```

**Sab `t` (true) hone chahiye.** Koi `f` = wo cheez migration ke bina hai.
`table chat_messages` / `table chat_channels` hi `f` ho to chat tables bane hi nahi →
pehle `20260826112805_create_school_connect_tables.sql` chalao, phir ye file.

GUI se dekhna ho to: **Database → Publications → `supabase_realtime`** → *Tables* me
`chat_channels` aur `chat_messages` ticked hone chahiye.

## Step 4 — Fix karna (do case)

### 4a. `api/public-config` me `supabaseUrl` khaali tha (sabse common)

1. Vercel → **Project → Settings → Environment Variables** → ye add/update karo
   (Production tick karna):
   ```
   VITE_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   SUPABASE_URL=https://<PROJECT_REF>.supabase.co
   SUPABASE_ANON_KEY=<anon key>
   SUPABASE_SERVICE_ROLE_KEY=<service role — sirf server, kabhi browser me nahi>
   ```
   Values: Supabase → **Project Settings → API** → *Project URL* + *anon public* key.
2. **Deployments → latest → ⋯ → Redeploy** (sirf save karne se purana bundle nahi badalta —
   `VITE_*` build ke waqt bundle me bake hote hain).
3. Step 1 + Step 2 dobara chalao.

### 4b. Tables hain par columns/publication missing

1. Repo me **`supabase/migrations/023_chat_delivery_guard.sql`** kholo → poora copy →
   Supabase → SQL Editor → **New query** → paste → **Run**.
   * Ye wahi kaam dobara karti hai jo `20260908120000` karti thi, par **idempotent** hai
     (dubara chalane se kuch nahi bigdega) aur publication ko catalog se check karke
     add karti hai — isliye safe rahegi.
   * Sath me ek `chat_delivery_health()` function bana deti hai, jisse Step 1 ka
     `/api/chat/health` aur Step 2 ka script poori detail bata paate hain (RLS, policies,
     `toggle_message_reaction`, aur `unique_school_connect_id` — jo nahi hai to do accounts
     ka same ID ho sakta hai aur “connect by ID” galat bande ki chat khol dega).
2. Step 3 ki query dobara → sab `t` aa jaana chahiye.
3. Kuch bhi restart karne ki zaroorat nahi; publication turant lagu hota hai.

---

## Step 5 — Live test (2 minute, asli proof)

1. Browser A: site kholo, **apne asli account** se login karo. Chat kholo — title ke neeche
   chip dekho:
   * **“Live”** (green) = Realtime chal raha hai ✅
   * **“Syncing every few seconds”** (amber) = socket nahi chal raha, poll se 5 sec me aa jayega
     (publication missing hona ya proxy block — Step 4b)
   * **“This device only”** (red) = backend configured hi nahi (Step 4a)
2. Browser B (Incognito): **dost ka account** (ya dusra real account) se login karo.
3. A me: **Add classmate** → B ka `SC-…` ID daalo → “Connected with …” aana chahiye.
   *“No account found with ID …”* = wo ID us project me registered hi nahi (dono accounts
   ek hi Supabase project me hone chahiye).
4. A me message bhejo → B ke browser me **1–5 second** me dikhna chahiye, aur A ke bubble ke
   neeche green ✓ *“Delivered to the server”*. ⚠️ “Not sent · Retry” dikhe → console/network
   me PostgREST ka error message copy karo (usually RLS ya missing column).
5. B se reply karo → A me aana chahiye. Reaction 🎉 try karo → dono taraf persist hona chahiye.

---

## Troubleshooting map

| Jo dikha | Matlab | Kya karo |
| --- | --- | --- |
| `/api/chat/health` → `storageMode: "local"` | Build me Supabase hi nahi | Step 4a |
| `checks.col_chat_messages_sent_at_iso: false` | Migration A nahi lagi | Step 4b |
| `checks.published_chat_messages: false` | Migration B (publication) nahi | Step 4b — live delivery isi se band hai |
| `reachable` null / “did not answer” | URL galat, key reject, ya **project paused** | Supabase dashboard kholo (free projects inactive rehne par pause ho jaate hain) |
| Sab `✅` par phir bhi message nahi ja raha | Browser side: dono tabs me login alag accounts ke hain? Ek hi account ke do tab “peer” nahi hote | Do alg accounts se dobara; console ka network tab me `chat_messages` POST ka response dekho |

## Mujhe wapas bhejo (debug karwana ho to)

1. `https://school-connect-4-bvtv.vercel.app/api/chat/health` ka **poora JSON**
2. Step 3 ki query ka **result screenshot** (ya `t/f` list)
3. Jis browser me message *nahi* aaya, uska console + Network tab ka `chat_messages` wala response

---

*Files: `supabase/migrations/023_chat_delivery_guard.sql` (fix + health function),
`scripts/check-chat-schema.mjs` (CLI, `npm run check:chat`), `GET /api/chat/health`
(`src/server/chatDeliveryHealth.ts` — 60 s cached, rate-limited, bina row-data ke).*
