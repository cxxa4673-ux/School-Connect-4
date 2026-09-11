# Frontend vs Database — schema audit (2026-09-11)

**Sawal:** *mere frontend code ke features (chat messages, calls, voice chat, aur
baaki data exchange) ke liye Supabase me zaroori tables hain ya nahi? Jo missing
hain unke CREATE / ALTER statements do.*

**Short answer:**

| Feature | Table | Status |
| --- | --- | --- |
| Chat messages | `chat_messages` | ✅ hai, aur poora hai (18/18 columns) |
| Conversations | `chat_channels` | ✅ hai, aur poora hai (34/34 columns) |
| Voice notes ("VC") | `chat_messages.attachments` + `uploads` bucket | ✅ table hai — **bucket missing tha**, ab fix |
| **Audio/video CALLS** | `calls` + `call_participants` + `call_signals` | ✅ **1:1 + GROUP** — real WebRTC mesh, migration 025 |
| Staff scoping | `institution_id` × 3 tables | ❌ **missing tha** — ab fix (021 bugfix + 024) |
| Cross-device prefs | `profiles.preferences` | ❌ **missing tha** — ab fix (020 folded in + 024) |

Neeche poora analysis hai.

---

## 1. Chat — tables hain, aur complete hain

`src/services/dataService.ts` ka `TABLE_MAP` frontend ka poora DB contract hai:

```
channels     -> chat_channels
chatMessages -> chat_messages
```

Aur `WRITABLE_COLUMNS` batata hai ki app kaunse fields likhta hai. Compare karne
par:

* `chat_channels` — **34/34 columns present**
* `chat_messages` — **18/18 columns present**

Realtime, RLS, policies — sab jagah hain. Ek real Postgres (PGlite) par
`dashboard_setup.sql` chala kar verify kiya:

```
publication supabase_realtime -> chat_channels, chat_messages   ✅
RLS enabled                   -> dono tables par true           ✅
policies                      -> channel_member_select/insert/update,
                                 message_member_select,
                                 message_insert_own/member,
                                 message_update_own/reactions    ✅
toggle_message_reaction()     -> present                        ✅
UNIQUE(profiles.school_connect_id) -> present                   ✅
```

**Yani chat ka schema theek hai.** Agar phir bhi message doosre device tak nahi
ja raha, to wajah schema nahi hai — `docs/CHAT_DELIVERY_2026-09-11.md` §1 ke 3
points check karo (sabse aam: deployment me `VITE_SUPABASE_URL` set nahi hai, to
app `local` mode me chal raha hai aur kuch bhi browser se bahar nahi jaata).
`npm run check:chat` — 20 second me bata deta hai.

---

## 2. Calls / "VC" — 1:1 aur group, dono real WebRTC se

Yeh sabse important clarification hai. Maine pure repo scan kiya:

* `src/types.ts` me koi `Call` interface nahi hai.
* Koi `.from('calls')` / `calls` / `voice_calls` / `call_logs` query kahin nahi
  hai — na `src/` me, na `server.ts` me, na kisi migration me.
* Koi WebRTC code nahi hai (`RTCPeerConnection` kahin nahi).

Jo kuch hai, wo **`src/components/chat/DoubtChatSystem.tsx`** me:

```tsx
const [activeCall, setActiveCall] = useState<{ type: 'audio' | 'video'; ... } | null>(null);
// ...
{/* Video Call (simulation — WebRTC not wired yet) */}
title="Video Call (Coming Soon — real WebRTC calling not wired yet)"
// ...
{activeCall.type === 'video' ? 'Video calls' : 'Audio calls'} aren't available yet
```

Yani 📞 / 🎥 buttons sirf **local React state** badalte hain aur ek "Coming Soon"
panel dikhate hain. Koi network call, koi persistence, koi DB row nahi.

**"Voice" is app me ka matlab hai VOICE NOTE** — `MediaRecorder` se record hua
audio blob → `POST /api/uploads` → `uploads` storage bucket → `chat_messages.
attachments` me `type: 'audio'` entry. Iske liye koi naye table ki zaroorat nahi
hai; yeh `chat_messages` + storage bucket se hi chalta hai.

### Schema: `supabase/migrations/025_voice_calls.sql`

`calls` + `call_participants` + `call_signals` — RLS ke saath, aur teeno tables
`supabase_realtime` publication me (bina iske callee ka phone ring hi nahi hota).

### Ab ye bhi code me wired hai

| File | Kaam |
| --- | --- |
| `src/services/callService.ts` | DB layer — call banana, participants seed karna, WebRTC signalling rows |
| `src/lib/webrtc.ts` | `RTCPeerConnection` wrapper, `getUserMedia`, ICE buffering |
| `src/context/CallContext.tsx` | Provider — incoming-call socket, WebRTC lifecycle, mute/camera/hangup |
| `src/components/chat/CallOverlay.tsx` | UI — incoming ring, dialling, connected call, timer |
| `src/components/chat/DoubtChatSystem.tsx` | 📞 / 🎥 buttons ab `startCall()` call karte hain |

Kaise chalta hai: caller `calls` + `call_participants` rows banata hai, phir
`call_signals` ke through SDP offer/answer aur ICE candidates exchange hote hain.
Callee ka client `call_participants` par subscribe hai, jisse turant ring hoti
hai — chahe wo kisi bhi screen par ho.

### Group calls — kaise kaam karte hain

`src/lib/webrtc.ts` ka `CallMesh` ek **full mesh** chalata hai: har participant
ka doosre har participant se apna `RTCPeerConnection`. Koi media server nahi —
app ke paas Postgres ke alawa koi infrastructure hai hi nahi.

Do cheezein is liye zaroori hain:

1. **Deterministic offerer.** Dono taraf se ek saath offer aaye (glare) to koi
   answer nahi karta aur call "connecting…" pe atak jaati hai — bina kisi error
   ke. Isliye har pair me wahi offer karta hai jiska userId sort order me pehle
   hai (`shouldOfferTo`). Ek device pe bhi, doosre pe bhi, hamesha ek hi offerer.
   Perfect negotiation ke rollbacks ki zaroorat hi nahi padti.
2. **Har signal ek specific peer ko address hota hai.** Group me bina address ke
   ICE candidate bekaar hai — wo ek particular connection ka hota hai. Isliye
   `call_signals.to_user_id` group call me hamesha bharaa jaata hai.

UI (`CallOverlay.tsx`) apne aap badal jaata hai: 1 remote ho to full-screen, 2
ho to side-by-side, 3-4 ho to 2x2, usse zyada ho to 3-column grid. Audio call
me har participant ka avatar tile, aur har remote stream ke liye alag hidden
`<audio>` (warna group call silent rahega).

**Limitations (jaan ke rakho):**
* sirf STUN hai, **TURN nahi** — symmetric NAT wale network par media connect
  nahi hoga (signalling chalu rahega). TURN server alag se host karna padega.
* demo/local mode (koi Supabase nahi) me calls kaam nahi karte — doosra device
  hi nahi hai ring karne ke liye. Button honest notice dikhata hai.
* mesh **O(n²)** connections hai, isliye cap hai **`MAX_MESH_PARTICIPANTS = 8`**.
  Ek "class group" channel me 45 students ho sakte hain; 45 peers mesh karna
  caller ki laptop ko uda dega. Cap se upar call refuse ho jaati hai with reason.
  Bade group (poori class) ke liye SFU chahiye — alag infrastructure hai.

---

## 3. Asli bug — jo actually missing tha (aur isiliye features toot rahe the)

### 3.1 `dashboard_setup.sql` se 2 migrations hamesha gayab rahe

`supabase/dashboard_setup.sql` = "fresh project me ye paste kar do" wali script.
Ye har migration ko concatenate karta hai — **sirf 2 ko chhod kar**:

* `020_profile_preferences.sql` → `profiles.preferences`
* `021_staff_institution_scoping.sql` → `institution_id` on
  `test_attempts`, `chat_channels`, `student_syllabus_records` (+ 3 triggers, 3 indexes)

Script phir bhi **bina error ke chal jaati thi**, isliye kisi ko pata hi nahi chala.
Ek real Postgres par chala kar confirm kiya:

```
profiles.preferences             -> MISSING
chat_channels.institution_id     -> MISSING
test_attempts.institution_id     -> MISSING
student_syllabus_records.inst_id -> MISSING
```

Iska asar:

* **`profiles.preferences` missing** → `src/lib/preferences.ts` theme /
  font-size / language / notification prefs sync nahi kar paata. Wo error ko
  jaan-bujh ke swallow karta hai (`isMissingColumnError`), to symptom hai
  *"mere settings doosre device par follow nahi karte"*, crash nahi.
* **`chat_channels.institution_id` missing** → `WRITABLE_COLUMNS.channels` field
  bhejta hai, PostgREST reject karta hai, `dataService` us column ko drop kar ke
  retry karta hai. Chat **save hoti rahegi**, lekin `filterScopedChannels()`
  (`src/lib/userScope.ts`) ke paas compare karne ke liye kuch nahi bacha, to
  **ek teacher ko platform ke HAR school ke class groups dikhte hain** — sirf
  apne school ke nahi. Yahi baat `filterScopedAttempts()` aur
  `filterScopedSyllabusRecords()` ke saath.
* **3 triggers missing** → `institution_id` server-side stamp hi nahi hota, to
  value wahi rehti hai jo client bolega. Trigger authoritative hone chahiye tha.

### 3.2 Migration 021 khud **invalid SQL** thi (aur isiliye kabhi apply hi nahi hui)

Ye root cause hai. 021 ka backfill aisa likha tha:

```sql
UPDATE chat_channels c
   SET institution_id = COALESCE(t.institution_id, m.institution_id)
  FROM profiles t
  LEFT JOIN profiles m ON m.id = c.moderator_id   -- ❌ target table in JOIN's ON
 WHERE ...
```

Postgres reject karta hai:

```
invalid reference to FROM-clause entry for table "c"
```

SQL editor poora file ek transaction me chalaata hai, to **saari file roll back
ho jaati thi** — `institution_id` banta hi nahi tha, kahin bhi, kabhi bhi. PGlite
par reproduce kiya:

```
021 standalone FAILED -> invalid reference to FROM-clause entry for table "c"
chat_channels.institution_id after failed 021 -> MISSING
```

Likely yahi wajah hai ki 021 ko kabhi `dashboard_setup.sql` me fold nahi kiya gaya.

---

## 4. Jo fix kiya gaya

### `supabase/migrations/021_staff_institution_scoping.sql` — bugfix

Backfill ko sub-select se rewrite kiya, aur 3 trigger functions me
`SET search_path = public` add kiya (security linter 0011 ke liye).

```sql
UPDATE chat_channels c
   SET institution_id = v.institution_id
  FROM (
    SELECT ch.id,
           COALESCE(t.institution_id, m.institution_id) AS institution_id
      FROM chat_channels ch
      LEFT JOIN profiles t ON t.id = ch.teacher_id
      LEFT JOIN profiles m ON m.id = ch.moderator_id
  ) v
 WHERE v.id = c.id
   AND c.institution_id IS DISTINCT FROM v.institution_id;
```

### `supabase/migrations/024_backfill_missing_columns.sql` — **Naya file, yahi run karo**

Purane projects ko theek karta hai. Fully idempotent, additive-only (koi column
drop nahi, koi policy narrow nahi). Do baar chalane se kuch nahi bigadta.

Isme hai: `profiles.preferences`, 3 × `institution_id`, backfill, 3 triggers,
3 indexes, **aur `uploads` storage bucket**.

> `uploads` bucket bhi koi migration banata hi nahi tha — isiliye voice notes /
> image / video attachments "Bucket not found" pe fail ho rahe the jabki message
> khud save ho jaata tha. Bucket **private** rehta hai (server signed URL deta
> hai), to permanent public listing ka risk nahi.

### `supabase/dashboard_setup.sql` — ab 020, 021, 024(bucket) aur 025 sab included

Ab fresh project sahi banta hai. Order:

```
… 019 → 020 → 021 → 022 → 023 → 024 (uploads bucket) → 025 (call schema)
```

Pehle is script me **020, 021, uploads bucket aur 025 — chaaron** missing the.
Script bina error ke chal jaati thi, isliye kisi ko pata hi nahi chalta. Ab
`npm run check:schema -- --setup` in sabko cover karta hai.

### `scripts/audit-schema-drift.mjs` + `npm run check:schema`

Naya guard: `WRITABLE_COLUMNS` ko schema se compare karta hai, dono
`supabase/migrations/` aur `supabase/dashboard_setup.sql` ke against. Yeh wahi
gap hai jiski wajah se 021 hafton tak chhupa raha — ab silently nahi ho sakta.

### `supabase/migrations/025_voice_calls.sql` — optional calls schema

Upar §2 dekho.

---

## 5. Verification

Real Postgres (PGlite) par chalaya:

```
A: dashboard_setup pass 1: CLEAN
A: dashboard_setup pass 2: CLEAN          (idempotent)
A: profiles.preferences         -> PRESENT
A: chat_channels.institution_id -> PRESENT
A: test_attempts.institution_id -> PRESENT
A: ssr.institution_id           -> PRESENT
A: chat realtime pub            -> chat_channels, chat_messages
A: triggers -> trg_stamp_attempt_institution,
               trg_stamp_channel_institution,
               trg_stamp_syllabus_institution

B: 025_voice_calls pass 1: CLEAN
B: 025_voice_calls pass 2: CLEAN
B: call tables -> call_participants, call_signals, calls
B: realtime pub -> calls, call_participants, call_signals, chat_channels, chat_messages
B: policies -> 8

C: legacy project (no 020/021) + 024 heal pass 1: CLEAN
C: heal pass 2: CLEAN
C: after heal -> profiles.preferences: PRESENT
                | chat_channels.institution_id: PRESENT
                | test_attempts.institution_id: PRESENT
                | ssr.institution_id: PRESENT
C: upload bucket -> uploads

npm run check:schema -> CLEAN (dono modes)
```

`src/` ko chhuna nahi gaya, to TypeScript/tests unaffected hain.

---

## 6. Ab aapko kya karna hai

**Agar project pehle se chal raha hai** (sabse common case) — Supabase → SQL
Editor me ye **ek hi file** paste kar ke Run:

```
supabase/migrations/024_backfill_missing_columns.sql
```

Phir confirm karo (sab `true` aana chahiye):

```sql
select
  (select count(*) from information_schema.columns
    where table_name='profiles' and column_name='preferences')          = 1 as profiles_preferences,
  (select count(*) from information_schema.columns
    where table_name='chat_channels' and column_name='institution_id')  = 1 as channels_institution_id,
  (select count(*) from information_schema.columns
    where table_name='test_attempts' and column_name='institution_id')  = 1 as attempts_institution_id,
  (select count(*) from information_schema.columns
    where table_name='student_syllabus_records'
      and column_name='institution_id')                                 = 1 as syllabus_institution_id;
```

**Agar naya project bana rahe ho** — `supabase/dashboard_setup.sql` chalao, ab
wo sab kuch include karta hai. 024 ki zaroorat nahi (par chalane se nuksan nahi).

### Verification (implement ke baad)

```
tsc --noEmit               -> clean
npm test                   -> 806 passed (70 files)
npm run build              -> success
npm run check:schema       -> CLEAN (dono modes)   [repo: code vs migrations]
npm run check:chat         -> deployment pe chat + CALL tables verify karta hai
```

Naye tests:
* `src/services/__tests__/callService.test.ts` (21) — caller apni row khud
  banata hai, failed insert par call `failed` mark hoti hai (warna hamesha
  ring karti rahegi), updates call_id **aur** user_id dono se scoped hain,
  doosre peer ke signals filter hote hain.
* `src/lib/__tests__/callMesh.test.ts` (10) — glare guard (ek hi offerer),
  ek peer = ek connection, group me 2 remote streams, sirf jaane wala peer
  drop hota hai, hangup par sab close.
* `src/lib/__tests__/incomingCall.test.tsx` (10, group ke 3 naye) — Accept karte
  hi call me maujood SABHI logon se connect hota hai (sirf caller se nahi),
  har offer kisi ek peer ko address hota hai, aur jo `left` ho chuka hai use
  dial nahi kiya jaata.
* (pehle ke 7) — ring aati hai, Accept par
  `joined` + `active`, Decline par mic khula bhi nahi, ended call par ring nahi.
  Is test ne ek asli bug pakda: ring screen callee ko **uska apna naam**
  dikha rahi thi (`participant.userName` uski apni row hai) — ab caller ka
  naam dikhta hai.

---

## 7. Apne deployment pe verify kaise karein

Repo ke andar ke checks (`check:schema`) ye batate hain ki **code aur migrations**
ek doosre se match karte hain. Ye **nahi** batate ki aapke live Supabase project
me wo migrations actually chal gayi hain ya nahi. Uske liye:

```bash
# .env me SUPABASE_URL / SUPABASE_ANON_KEY daalo, phir:
npm run check:chat

# ya bina .env ke:
node scripts/check-chat-schema.mjs \
  --url https://<ref>.supabase.co --anon <anon-key>

# site ke build ke saath (kya deployment me backend configured hai?):
node scripts/check-chat-schema.mjs --site https://your-app.vercel.app
```

**Sabse aasan tariqa (koi key copy-paste nahi):** `--site` dene par script site ke
`/api/public-config` se Supabase URL + anon key **khud** utha leti hai aur phir
poora schema check chala deti hai:

```bash
npm run check:chat -- --site https://your-app.vercel.app
```

> Anon / publishable key **public** hoti hai (frontend bundle me bhi hoti hai),
> isliye ise script me dena safe hai. **SERVICE_ROLE key kabhi bhi** is script ya
> kisi chat/PR me mat daalna.

### 7.1 Live result — 2026-09-11 (project `igntipwjfzrcyvzikjql`, site `school-connect-4-bvtv.vercel.app`)

Values site ke apne `/api/public-config` se li gayi (public endpoint, koi secret
paste nahi hua). Saare probes `?limit=0` hain — **ek bhi row read nahi hui**.

| Check | Result |
| --- | --- |
| Site → `/api/public-config` me Supabase URL + anon key | ✅ dono maujood |
| `chat_delivery_health()` — 14/14 (tables, RLS, policies, realtime publication, `toggle_message_reaction`, unique SC-ID, 4 naye columns) | ✅ `ok: true`, `fixes: []` |
| `chat_channels` — 34/34 columns | ✅ |
| `chat_messages` — 18/18 columns | ✅ |
| `calls` | ❌ **`Could not find the table 'public.calls' in the schema cache`** |
| `call_participants` | ❌ **same — table hi nahi hai** |
| `call_signals` | ❌ **same — table hi nahi hai** |
| storage bucket `uploads` | ❌ **`{"error":"Bucket not found","code":"NoSuchBucket"}`** — bucket hai hi nahi (control: ek nikal-kata bucket name par bhi wahi jawab aaya, isliye ye `uploads` ka hi result hai) |

Bucket ka pata lagane ka tariqa (koi secret nahi chahiye): browser me kholo
`https://<ref>.supabase.co/storage/v1/object/public/uploads/probe.txt` —
`Bucket not found` = bucket nahi hai, koi aur error = bucket hai.

**Matlab:** chat poori tarah live hai; **calling aur uploads bucket, dono live
DB me abhi hain hi nahi** —
migration `025_voice_calls.sql` is project par kabhi run nahi hui. Call button
dabane par abhi `Could not find the table 'public.calls' in the schema cache`
aayega.

### Fix — EK file, 2 minute (`supabase/APPLY_CALLS_NOW.sql`)

| Step | Kya karna hai |
| --- | --- |
| 1 | Supabase dashboard → project → **SQL Editor** → **New query** |
| 2 | `supabase/APPLY_CALLS_NOW.sql` kholo, **poora** content copy karo, paste karo |
| 3 | **Run** (Ctrl/Cmd + Enter) — koi error nahi aana chahiye |
| 4 | Result grid me VERIFY query ka output dekho: `calls` 12, `call_participants` 12, `call_signals` 7, realtime 1/1/1, rls true/true/true, `bucket: uploads` 1 |
| 5 | `npm run check:chat -- --site https://school-connect-4-bvtv.vercel.app` → saare ❌ ✅ (bucket check ab isi script me hai, ❔ nahi rahega) |

Ye file kya karti hai: `uploads` bucket (agar nahi hai to), 3 call tables +
indexes, 8 RLS policies, aur 3 tables ko `supabase_realtime` publication me
daalna (iske bina doosra device ring hi nahi hoga). Poori tarah idempotent —
do baar chalane se kuch nahi bigdega, purana data delete nahi hota. Is file se
pehle `025_voice_calls.sql` alag se chalane ki zaroorat nahi (uska poora content
isi me inlined hai).

Ye file bucket bhi bana deti hai (upar wala ❌ bhi isi se theek hoga — alag se kuch nahi karna).

**Bucket public ya private?** Ye file `uploads` bucket ko **PRIVATE**
(`public = false`) banati hai — aur yehi sahi hai: app kahin bhi `getPublicUrl`
use nahi karta, har attachment/voice note `/api/uploads` se **signed URL** (400
din) ke roop me milta hai (`server.ts:4752`, `src/services/uploadService.ts:113`).
Private bucket ke saath bhi sab kuch chalta hai, aur purane uploads enumeration
se bach jaate hain. Agar aapke project me bucket **pehle se** hai to ye file use
chhota nahi karegi (`ON CONFLICT DO NOTHING`) — chahe wo public ho; use private
karna ho to Storage → bucket → **Public** toggle off kar do, app phir bhi chalega.

---

## 8. "Sab kuch hai?" — poori checklist

### Database (migration 025 + 024)

| Cheez | Status |
| --- | --- |
| `calls` (12 cols: kind, status, caller, duration, end_reason…) | ✅ |
| `call_participants` (12 cols — per-user state) | ✅ |
| `call_signals` (7 cols — SDP offer/answer + ICE) | ✅ |
| RLS on teeno tables, 8 policies (sirf participant hi dekh/likh sake) | ✅ |
| Realtime publication me teeno tables | ✅ |
| Indexes (channel, caller, status+time, inbox) | ✅ |
| `uploads` storage bucket (private, signed URLs) | ✅ |
| `dashboard_setup.sql` me sab folded | ✅ |
| `check:schema` guard call tables ko cover karta hai | ✅ |

### Frontend

| Cheez | File |
| --- | --- |
| DB layer (call banana, roster, signalling, history) | `services/callService.ts` |
| WebRTC (RTCPeerConnection, mesh, ICE buffering, getUserMedia) | `lib/webrtc.ts` |
| Orchestration (socket, media lifecycle, mute/camera/hangup) | `context/CallContext.tsx` |
| Incoming ring / dialling / connected UI | `components/chat/CallOverlay.tsx` |
| Call history panel | `components/chat/CallHistoryPanel.tsx` |
| 📞 / 🎥 / history buttons | `components/chat/DoubtChatSystem.tsx` |
| Provider + overlay mount (har screen pe ring) | `App.tsx` |

### UX jo hai

incoming ring (caller ka naam) · dialling · connected timer · mute · camera
toggle · hangup (Esc bhi) · group grid (1/2/2×2/3-col) · har peer ka apna
`<audio>` · **group tiles me naam** · call history (missed/answered alag) ·
error notices (permission denied, no backend, no peer) · 8 log ki cap ka reason.

### Backend

`server.ts` me calling ke liye kuch nahi chahiye — signalling aur state sidha
Supabase (PostgREST + Realtime) se hoti hain, RLS ke neeche. Attachments ke liye
`/api/uploads` pehle se maujood hai.

### Ab bhi jo intentionally nahi hai (aur kyu)

| Gap | Kyu | Fix kaise |
| --- | --- | --- |
| **TURN server** | Relayed media ka bandwidth kharcha hota hai; project ke saath bundle nahi kar sakte. Bina iske symmetric NAT (4G, school/corporate wifi) pe **media nahi aayega** — signalling chalegi, call "connected" dikhegi | `VITE_TURN_URL` / `VITE_TURN_USERNAME` / `VITE_TURN_CREDENTIAL` set karo, redeploy. Code change nahi |
| **8 se zyada log** | Mesh O(n²). Poori class (45) caller ki laptop uda degi | SFU chahiye — alag media server |
| **Push notification** | Missed call tab dikhega jab app khula ho | Edge Function + Web Push |
| **`call_signals` safai** | Rows hamesha badhti hain (post-call garbage) | Cron: `DELETE FROM call_signals WHERE created_at < now() - interval '24 hours'` |
| **ICE restart** | Network badle (wifi→4G) to call dead ho sakti hai | `restartIce()` — abhi nahi |

### Deployment verify

```bash
npm run check:chat -- --url https://<ref>.supabase.co --anon <key>
```
