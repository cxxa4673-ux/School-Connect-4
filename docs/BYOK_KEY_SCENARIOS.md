# BYOK key lifecycle — every scenario, one table

> Why this file exists. The same bug kept coming back in different clothes:
> *"meri key sahi hai, site galat bata rahi hai."* Each report was fixed in the
> one place that was named, and the next report was the **same defect in another
> code path** (paste-time check vs. chat; client vs. server cleaning; badge vs.
> quota engine). Fixing one report at a time is unbounded work, so the whole
> lifecycle is now written down as scenarios and pinned by tests:
> `src/services/__tests__/byokScenarios.test.ts`.

## The one rule

> A key is **good** only when Google answered a real question with it.
> A key is **bad** only when Google said no to the credential.
> Everything else — we could not reach Google, Google was busy, the answer was
> empty, our own server failed, the session expired — is **not a verdict**.

Everything below is that sentence applied to a situation.

## 1. Paste (before any request)

| Situation | What happens | Where |
|---|---|---|
| Clean `AQ.…` / `AIza…` key | accepted | `src/lib/apiKey.ts` |
| Key wrapped by a terminal/PDF (`\n`, `\t`, `\r`) | newlines stripped, accepted | same |
| Zero-width space / NBSP / BOM from a chat app | stripped, accepted | same |
| Leading/trailing spaces | trimmed, accepted | same |
| Interior space (`AIzaSy Key With Spaces …`) | refused as `shape` — that is text, not a key | same |
| 250-character key | **kept whole** (server used to truncate at 200) | `server.ts` |
| Wrapped key is *verified* cleaned | the SAME cleaned string is what gets stored — verifying one and storing the other used to break every later request | `byokKeyService.ts` |
| Empty box | `shape`, "key box khaali hai" — and the key is REMOVED | `byokKeyService.ts` |
| Garbage / very short | `shape`, names the actual problem | same |

## 2. Verification (one live Google call)

| Google says | Verdict | Activates? | Student reads |
|---|---|---|---|
| answered the question | `valid` | **yes**, saved with proof | "Key tested ✓ — AI ne … ka jawab diya: \"42\"" |
| `400 API key not valid` / `401` | `invalid` | no | "Google ne ye key reject kar di — nayi banayein" |
| `403` restriction / API disabled | `blocked` | no | "Key exist karti hai par Google ise use nahi karne de raha" |
| `429` | `quota` | no | "Key sahi hai par abhi limit lagi hui hai" |
| `404` model | `model` → catalogue → guesses | only if one answers | "Key sahi hai par koi model available nahi" |
| HTTP 200, **no text** (`MAX_TOKENS` from a thinking model) | `noreply` | no | "khaali jawab (thinking/limit) — dobara dabayein" |
| nothing reached Google | `network` | no | "Google tak nahi pahunch paye. **Key galat nahi hai**" + `dns/tcp` profile |

## 3. Our own server (not Google, not the key)

| Situation | Client shows | Never says |
|---|---|---|
| our limiter `429` | "bahut zyada checks — key galat nahi hai" | rejected |
| `401` / `403` (expired session) | "login session expire — refresh karke login karein" | rejected |
| `500` / `503` | "server par check chal hi nahi paaya (temporary)" | rejected |
| non-JSON body from a proxy | "server ne jawab nahi diya" | rejected |
| browser offline | "server tak pahunch nahi paye — key galat nahi hai" | rejected |

## 4. A normal conversation

| What the server reports | Own key stored proof | Badge |
|---|---|---|
| own key answered | `valid` recorded (proof) | "Your own key" |
| platform answered after own key failed **transiently** (network / 429 / 5xx / empty) | **untouched** | "Platform AI" + amber "key galat nahi hai, dobara try karein" |
| platform answered after Google **refused** the key | `invalid` (version 2) + Hinglish reason | "Platform AI" + "key hataiye / Test key" |
| community key answered | marked verified | "Community key" |
| community key refused | retired from the pool | "Platform AI" |
| campus key failed | backed off (skip for a while) | "Platform AI" |
| no verdict in the response (older deployment) | untouched | pre-call badge (never invented) |

## 5. Stored proofs

| Stored state | Shown as |
|---|---|
| no status | "Key saved — not tested yet" |
| proof without `version: 2` (the old prefix-based gate) | "Key saved — not tested yet" — **never** "rejected" |
| `{state:'valid', version:2}` | "Key tested ✓" (+ model) |
| `{state:'invalid', version:2}` | "Key rejected" (+ our reason) |
| quota engine | a key with `state:'invalid'` **and** `version:2` is skipped; anything less is still tried once |

## 6. Transport (why "Google tak nahi pahunch paye" can happen at all)

| Cause | Defence |
|---|---|
| IPv6 route blackholed (socket hangs, never errors) | `dns.setDefaultResultOrder('ipv4first')` + a one-shot `node:https` **IPv4-pinned** retry of the same request |
| slow cold start | 12 s per attempt, 20 s total, 1 retry, 350 ms backoff |
| header credential refused for credential reasons | one retry with `?key=` (documented form), then decide |
| thinking model eats the output budget | `thinkingBudget: 0`, then 512 → 2048 → 4096 tokens; `thought:true` parts never count as an answer |
| diagnosis without logs | `GET /api/ai/status` → `lastKeyCheck` (verdict/status/model/latency/detail) and `GET /api/ai/net-probe` (DNS, TCP v4/v6, key-less HTTPS) |
