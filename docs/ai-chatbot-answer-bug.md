# AI chatbot galat/tota answer de raha hai — diagnosis + fix list

Repo: `School-Connect-4` · Branch: `arena/01a0b277-school-connect-4`
Date: 2026-09-18 · Status: **diagnosis only, no code changed yet**

## TL;DR

Bot "solve karo (a)-(e)" pe jo reply de raha hai woh **AI ka answer nahi, hardcoded fallback text hai**.
Exact wahi string repo me pari hai:

- `server.ts:1612` → `` `Here's a reliable 3-step approach for ${exam} questions: 1. Identify the exact concept… 2. Apply it carefully — most lost marks are sign/unit slips… 3. Verify with a boundary case… tell me the subject and chapter (e.g. "Physics — Ray Optics" or "Chemistry — Aldehydes"). You can also upload an image of the question!` ``

Fallback tab chalta hai jab **koi bhi AI provider key configured nahi** (ya saare providers us request me fail ho gaye):
`server.ts:6537 withoutProvider()` → `server.ts:1203 fallbackRoleReply()` → default template at `server.ts:1612`.
Isliye reply me `You asked: "…"` bhi hai — woh fallback ka echo hai, model ka answer nahi.

## 6 alag problems (ek saath mix ho gaye hain)

| # | Symptom | Root cause | Fix location |
|---|---------|-----------|--------------|
| 1 | Generic 3-step text, koi solution nahi | Server pe AI key nahi → fallback path | `.env` (GROQ/NVIDIA/GEMINI/FREEAI) + `server.ts:1203` |
| 2 | Fallback bhi confident "advice" de deta hai | `fallbackRoleReply()` student ke liye ~25 canned topic branches rakhta hai, unmatched pe generic template | `server.ts:1203-1620` |
| 3 | Math notation kharab (`)x( 1· )x( f f f +`) | PDF paste me Private-Use-Area/control chars; `sanitizeString` sirf `.trim().slice()` karta hai, zero normalisation | `server.ts:1040` + `server.ts:6456` |
| 4 | (d)–(e) gayab | User text `sanitizeString(rawMessage, 4000)` pe **truncate** ho jata hai | `server.ts:6456` |
| 5 | `**bold**`, `$$…$$`, `\\frac` dikh rahe, render nahi | `CleanMessageContent` sirf `ConnectAIAssistant.tsx:1249` pe laga hai; doosri chat surfaces (`DoubtChatSystem.tsx:1867`) plain text hain | `src/utils/cleanFormatter.tsx` ko har AI surface pe wire karo |
| 6 | "Bhojpur ke MP = Dr. Manju Kumari" jaisa galat factual answer | Model bina search grounding ke current-affairs answer kar raha; prompt me rule hai (`server.ts:6694` "Answer hygiene" #2–3) par fallback path us rule ko bypass karta hai | `GEMINI_ENABLE_SEARCH=true` + #2 ka fix |

Extra knobs jo is case me quality bigaadte hain:
- `server.ts:6722` chat `temperature: 0.6` (math ke liye high), `explain-question` `0.4` (`server.ts:7386`)
- `src/server/aiProvider.ts:687` OpenAI-compatible path pe `max_tokens: req.maxTokens ?? 2048` → 4-part solution adhoora cut ho sakta hai
- `src/utils/mathTokenizer.ts` sirf `$…$` / `$$…$$` samajhta hai; model `\( \)` / `\[ \]` de to raw dikhega

## 2-minute self-check (confirm karne ke liye ki problem #1 hi hai)

```bash
# 1) Server boot log me yeh line dhundo
#    "[Security Notice] No AI provider key is set (looked for groq, nvidia, gemini, freeai ...)"
#    agar yeh dikhi = AI bilkul OFF hai, har reply canned fallback hai
grep -n "Security Notice" <server log>

# 2) Ya live status endpoint
curl -s http://localhost:3000/api/ai/status | python3 -m json.tool
```

Repo me `.env` file hi nahi hai (sirf `.env.example` committed hai), isliye dev machine pe #1 guaranteed hai.

## Fix order (sasta → mehenga)

### A. `.env` banao, ek key daalo (is 1 se 80% case solve)
```bash
cp .env.example .env
# koi ek bhar do:
NVIDIA_API_KEY=nvapi-...      # https://build.nvidia.com/settings/api-keys  (FREE, sabse easy)
GROQ_API_KEY=gsk_...          # https://console.groq.com/keys               (FREE tier)
GEMINI_API_KEY=...            # https://aistudio.google.com/apikey          (search grounding deta hai)
```
Restart karo; log me ab `[AI] provider chain: groq -> nvidia -> gemini -> freeai | active: …` dikhna chahiye.
Note: `GROQ_MODEL` default `openai/gpt-oss-20b` hai — math ke liye bada model set karo, aur image wale sawal ke liye `GROQ_VISION_MODEL` khali hi chhodo (Gemini handle karega).

### B. Fallback ko honest banao (fake "advice" band)
`fallbackRoleReply()` ke student branch ko **sirf** itna bolo: "AI service is offline right now, isliye main solve nahi kar sakta. Ask your teacher / try again." Jo `You asked:` + generic 3-step template hai woh hata do. Saath me:
- response me `source: 'fallback'` already aa raha hai (`server.ts:6742`) → UI pe badge/amber banner dikhao
- `explain-question` (`/api/ai/explain-question`) ke 3 no-provider blocks (`server.ts:7350`, `7388`, `7408`) me se 3rd block me `note` field **missing** hai, aur `AIStudyTools.tsx` woh note render hi nahi karta (sirf `PYQExplorer.tsx:492` karta hai) → woh "solution" boilerplate pure confidence ke saath dikhta hai. Yeh sabse dangerous bug hai: shape sahi, content kachra.

### C. Math input sanitiser (garbage-in rokne ke liye)
`server.ts:1040` ke paas ek `sanitizeMathText()` banao aur `message` pe apply karo:
1. PUA + control chars hatao: `/[\uE000-\uF8FF\uFFF9-\uFFFB\u0000-\u0008\u000B\u000C\u000E-\u001F]/g`
2. zero-width clear karo: `/[\u200B-\u200D\uFEFF]/g`
3. kharab glyphs normalise: `– —` → `-`, `−` → `-`, `·` → `*`, curly `’“”` → straight
4. whitespace collapse, `(a) (b) (c)` markers intact rakho
5. **garbage detector**: agar sanitized text me unmatched parens / math glyph ratio zyada ho (PDF paste ka fingerprint) to model ko bhejne se pehle ek chhota note append karo: "The question text was pasted from a PDF and may be corrupted — restate the formula you can read, and ask the student to re-type the relation or attach a photo. Do NOT guess the relation."
6. reply ke top pe bot student ko uska hi question plain notation me **restate** karke de, taaki pata chale usne kya padha.

### D. Limits aur sampling
- `server.ts:6456`: `sanitizeString(rawMessage, 4000)` → **12000** (multi-part problem + Hindi + LaTeX paste ke liye chhota hai); saath me client pe hard-split prompt bhejo: "ek baar me ek part"
- `server.ts:6722`: `temperature: 0.6` → `0.2` (doubt-solving/math), creative tools ke liye alag se high rakho
- `src/server/aiProvider.ts:687`: default `max_tokens 2048` → `4096` for chat label, warna 4-part solution beech me katega
- system instruction (`server.ts:6662-6692`) me line add karo: "If the message contains multiple sub-parts (a)…(e), solve every part in order, one display equation per step, and print `PART NOT RECEIVED` for any part missing from the text instead of inventing it."

### E. Render pipeline ek karo
- `DoubtChatSystem.tsx:1867` ke `{msg.text}` (aur doosre AI/attachment surfaces) ko `<CleanMessageContent text={msg.text} />` se replace karo
- `src/utils/mathTokenizer.ts` me `\( \)`, `\[ \]` bhi accept karo
- agar model `\\(` / escaped backslash return kare to un-escape karke tokenize karo

## Verify (fix ke baad yeh 3 prompt)
1. Paste corrupted (a)-(e) text → bot pehle question restated kare, phir (a)(b)(c) solve, aur bole "(d)-(e) text nahi aaya" (invent na kare)
2. `f(x+f(x))=4f(x), f(1)=4 → f(21)=?` plain typed → sirf LaTeX rendered answer (koi `**`, `$$` literal nahi)
3. Current-affairs: "Bhojpur ke MP kaun hain" → ya to grounded answer with source, ya "mere paas live data nahi" — koi naam confidently galat nahi


---

# UPDATE: keys Vercel me daale hain — phir bhi fallback?

Important pehle: **`generateWithFallback()` ek bhi provider fail hone pe `null` return karta hai**
(`src/server/aiProvider.ts:922-946`) → `withoutProvider()` → `fallbackRoleReply()` → wahi "3-step approach" text.
Matlab key ka *maujood hona* kaafi nahi — key **valid + quota me + timeout ke andar + model enabled** hona chahiye.
Fallback 5 alag wajah se chal sakta hai, aur UI abhi sabko ek jaisa dikha raha hai. Yahi real bug #2 hai.

## Vercel pe check order (5 gotchas, sabse common pehle)

1. **Kaunsa environment test kar rahe ho?** Arena/sandbox me koi env var nahi hai
   (`env | grep -c "GROQ\|NVIDIA\|GEMINI\|FREEAI"` → `0`), aur repo me `.env` bhi nahi.
   Sandbox preview ka har AI reply **guaranteed fallback** hoga — Vercel prod URL pe test karo.
2. **Redeploy zaroori hai.** Vercel env vars deploy-time pe inject hote hain; key add karne ke
   baas redeploy nahi kiya to function ke paas `process.env.GROQ_API_KEY === undefined`.
   Set → redeploy, aur **Production + Preview** dono environments me tick karo.
3. **Key me space / newline / quotes = silently DROPPED.**
   `src/lib/envValue.ts:36-38` (`configuredValue`): `if (/[\s"'`<>{}]/.test(value)) return ''`
   — poore value me koi bhi whitespace/quote mila to key "unset" maan li jaati hai, koi error nahi.
   Vercel UI me key dobara paste karo (end me newline mat chhodo), `Save` ke baad redeploy.
   Verify: `/api/ai/status` me us provider ka `configured: true` dikhna chahiye.
4. **Timeout math bigad gaya hai (multi-part sawaal ka direct killer).**
   `vercel.json` → `"maxDuration": 30` (Hobby pe max 60s), lekin
   `AI_TIMEOUT_MS` default **45000** (`src/server/aiProvider.ts:182`) aur client deadline
   **60000** (`src/services/requestDeadline.ts:13`). Matlab pehla hi provider Vercel ke 30s se
   pehle kill ho jata hai aur fallback/function-timeout dikh jaata hai — chain kabhi try hi nahi hoti.
   Fix: `maxDuration: 60`, `AI_TIMEOUT_MS=18000`, aur chat pe `max_tokens` 4096 (niche).
5. **Photo wale sawaal:** image chain `groq,gemini,freeai,nvidia` hai
   (`src/server/aiProvider.ts:118`) aur **groq/nvidia free models vision nahi karte**.
   `GEMINI_API_KEY` ke bina image hamesha "image nahi padh paye" fallback dega —
   ya Gemini rakho, ya `GROQ_VISION_MODEL`/`NVIDIA_VISION_MODEL` explicitly set karo.

## Diagnostic commands

```bash
./scripts/check-vercel-ai.sh https://<your-app>.vercel.app   # status + live chat probe, koi key bahar nahi jaati
curl -s https://<your-app>.vercel.app/api/ai/status | python3 -m json.tool
```
`activeProvider: null` → gotcha 1–3 (key function tak pahunch hi nahi rahi).
`activeProvider` set par phir bhi fallback → gotcha 4–5; Vercel **Logs → Functions** me yeh line dhoondo:
`[ai:chat] groq failed — …` / `every provider failed — groq: … | nvidia: …`
(`src/server/aiProvider.ts:937,942` inhe print karta hai). Wahi actual wajah hai — 401 invalid key,
429 rate limit, 404 model not found, ya timeout.

## Code fix jo abhi missing hai (recommend karta hoon)

| Fix | Kahan | Kyun |
|-----|-------|------|
| fail reason user tak lao | `server.ts:6537 withoutProvider()` — `diagnostics.lastError` / `attempts` string ko response me `providerError` field do; UI me "AI providers fail: groq 401 invalid_api_key" | abhi 5 alag wajah = 1 generic reply, debug impossible |
| "key dikhi nahi" ka clear signal | boot log `server.ts:219` + `/api/ai/status` me per-provider `present-but-whitespace` flag | gotcha 3 ki khamicheek silence todo |
| `maxDuration` / `AI_TIMEOUT_MS` align | `vercel.json:11`, `.env` | gotcha 4 |
| Vercel pe `REDIS_URL` (Upstash free) | `server.ts:261` warn already karta hai | AI cache + budget per-instance memory me hai; bina Redis multi-instance pe cache/quota kaam nahi karte |
| `source: 'fallback'` ko UI badge | `ConnectAIAssistant.tsx` | student ko pata chale yeh model ka answer nahi |
| max_tokens math ke liye | `src/server/aiProvider.ts:687` (`2048` → `4096`) | 4-part solution truncation |
| `max_tokens` ke saath finish_reason check | `src/server/aiProvider.ts` OpenAI path | `finish_reason:'length'` pe dobara maango / note do, warna adhoora answer "final" lagta hai |

---

# IMPLEMENTED (patch) — what changed and how to verify

`npm test` green (targeted 262 + 4 new invariant tests), `tsc --noEmit` clean.
One pre-existing failure unrelated to this work: `src/lib/__tests__/chatThreadPresentation.test.tsx`
(day-divider assertion; fails identically on a clean `main`).

## 1. The answer you see now says WHY it is not an answer
- `server.ts` — new `aiUnavailableReason()`: distinguishes **no key**, **key set but rejected as
  malformed** (space/newline/quote in the paste), **providers failed** (with the upstream message), and
  **per-IP budget**. Appended to the fallback reply AND returned as `note`.
- `src/lib/envValue.ts` — `envValueState()`/`aiProviderKeyStates()`: `unset | empty | ok | rejected`, plus the
  "had leading/trailing whitespace, trimmed before use" case (previously silent on both sides).
- `/api/ai/status` now carries `keyStates`; boot log names the difference between "no key" and
  "key present but discarded".
- `aiGuard` no longer caches a `null` (no-answer) result for 5 minutes, and reports
  `fallbackReason: 'budget' | 'failed' | 'error'`.
- `ConnectAIAssistant` renders an amber band from `source: 'fallback'` / `note`
  (`data-ai-note="fallback|caveat"`), so "3-step advice" cannot be read as a solution.

## 2. A probe route for "keys are set but it still falls back"
`POST /api/ai/probe` (optional `{"provider":"groq"}`) → `{ ok, provider, model, latencyMs, truncated, attempts, keyStates }`.
Backed by the new `generateAndReport()` in `src/server/aiProvider.ts` (chain + `only` filter). Same auth and
budget as other AI routes.

```bash
curl -s -X POST https://<app>.vercel.app/api/ai/probe -H 'content-type: application/json' -d '{}' | python3 -m json.tool
```

## 3. Math-aware input pipeline
`src/lib/mathSanitize.ts` (new, pure, tested) used by `/api/ai/chat` and `/api/ai/explain-question`:
- strips PUA/control/zero-width junk from PDF pastes; normalises `– — − · • ⋅ ’ “` and NBSP; collapses space runs
  but keeps newlines (part markers, `$$…$$` blocks); collapses `--` runs to `-`;
- `detectGarbledMath()` → appends a note telling the model to **restate and ask, never guess**;
- `detectSubParts()` → appends "solve (a)…(e) in order; print 'not received' for a part you did not get";
- input ceiling **4000 → 12000** chars, with an explicit truncation note;
- a paste that cleans to nothing no longer 400s: it gets "I could not read your question" + the student's own text back.
Cache key includes the appended notes, so a garbled paste and a clean one never share a reply.

## 4. Sampling / output size for maths
chat: `temperature 0.6 → 0.2`, `max_tokens → 4096` (was the 2048 default), and `finish_reason: 'length'`
is now `result.truncated` — `/api/ai/explain-question` surfaces it as a note. `normalizeExplanation()` no longer
drops `note` when the model's own JSON carries one (`src/server/aiResponse.ts`).

## 5. Serverless timeout math
`vercel.json` `maxDuration 30 → 60`; `.env.example` documents `AI_TIMEOUT_MS` vs the function budget;
boot warns when `AI_TIMEOUT_MS >= the declared budget` (set `VERCEL_FUNCTION_MAX_DURATION_MS` to enable the check);
`src/server/__tests__/vercelAiBudget.test.ts` pins the invariant so it cannot silently regress.

## 6. LaTeX that renders
`normalizeMathDelimiters()` in `src/utils/mathRenderer.tsx` accepts `\( … \)` / `\[ … \]` (and double-escaped
`\\(`) and normalises to `$…$` / `$$…$$`, trimming inner spacing so the `$ x $` currency guard does not reject it.

## 7. Second pass — the answer itself (same symptoms, other half of the cause)

The first pass made failures honest. The second pass attacks the other half: the bot
answered a one-line general-knowledge question like an essay and a five-part maths
question like a two-part one, because ONE length rule ("under 300 words") was applied
to both, and it printed notation it had mis-read without saying so.

**`src/lib/questionStyle.ts` (new, 10 tests)** — reads the shape of the question and
returns `{style, maxTokens, temperature, guidance, brief}` for this turn only:

| style | maxTokens | temp | what it demands |
|---|---|---|---|
| `math-solve` | 4096 | 0.15 | every part sent, own `(x)` heading each, restate → derive → `**Answer:**`, and **substitute the result back before printing it** |
| `numerical` | 2048 | 0.15 | given data with units, formula, carry units, one sanity line |
| `explain-topic` | 1200 | 0.40 | fixed 5-part structure, **two** micro-examples, "do not …" pitfalls, ≤250 words |
| `definition-fact` | 512 | 0.20 | 1-4 sentences + one useful extra fact, then stop |
| `current-affairs` | 512 | 0.10 | direct answer, 3-6 bullets, no exam framing, "as of my training data — verify" |
| `exam-advice` | 900 | 0.50 | only recorded numbers, plan in ≤5 lines |
| `image-task` | 4096 | 0.20 | transcribe the photo first, name every illegible symbol instead of filling it in |
| `general` | 768 | 0.40 | sized to the question |

Routing is word-shape based, so it is deterministic and testable (no extra model call).
Two traps the tests lock: `\bcurrent\b` alone made *"calculate the value of current"*
current affairs — it now needs a person/place/affairs next to it, and `PM|CM|MP|MLA`
are matched case-SENSITIVELY so "cmp" or "value of mp" cannot hijack a route. A photo
short-circuits (`classifyQuestion(text, true) === 'image-task'`), and the profile is
REPLACED rather than merged, otherwise the "transcribe first" instruction was silently
overridden by the maths one.

Padding is now explicitly forbidden in every short profile: no restating the question,
no generic study-method lecture, no invented "next steps", no unrequested practice-test
offer — with the line that makes it safe to be brief: *"a short answer to a short
question is the correct answer, not a lazy one."*

**`src/lib/answerPolicy.ts` (new)** — the anti-hallucination rule, appended to the
system instruction on every turn: do not write what you would not write on a board-exam
answer sheet; never replace a missing fact with a plausible one (a wrong value inside
an `Answer:` block is trusted as if it had been marked correct); label reasoning as
"estimated"; and for time-sensitive lookups ("who is the …", `isFactLookup()`) either
tag it *as of my training data — please verify* or say a news source is the right place.

**`sanitizeChatMessage()` now returns `rewrites`**, and `mathSanitize.ts` gained
`deMangleMath()`: it repairs the four shapes a PDF extraction actually produces
(ligature glyphs, unicode superscripts → `^n`, `)x(f` → `f(x)` and `(xy)f]` → `[f(xy)]`
reversed groups, `] 2` → `]^2`, `f (x)` → `f(x)` when the argument is one short token),
and records each repair. Two safety properties, both tested:

- **Never worse than the original.** Every rule is gated on a bracket-balance check
  against the text as it came in — an early version happily turned `(a) f(1)=4 (b) …`
  into `(a(f)1)=4 (b(find f)21)` because "the whole group is reversed" matched a normal
  multi-part stem. If a repair would unbalance the text, it is dropped and the original
  stands. A confidently wrong "helpful" rewrite is worse than weird-but-readable text,
  because then the student cannot even see the machine mis-read them.
- **Every rewrite is reported to the model** via `deMangleModelNote()`: *treat the
  reading as a hypothesis, not the exam question — restate the equation you are solving,
  and if it still is not well-posed, say which symbol is uncertain and ask for a photo
  instead of answering a guessed question.* `detectGarbledMath()` also counts a re-read
  as a reason to keep the answer short.

`vercel.json`, budgets and `temperature` are per-turn now (`styleProfile.*` replaces the
hard-coded `0.2 / 4096`), the cache key includes `questionStyle` so a short answer
cached for a greeting cannot be served to a derivation, and `explain-question` got
`temperature: 0.2` + `maxTokens: 3072` + the same notes (its 5 JSON fields were being
cut off mid-`commonPitfall` by the 2048 default).

**Rendering.** `plainMath()` (`src/utils/mathRenderer.tsx`) flattens an AI reply for the
one-line widget preview, which could never run KaTeX: `$\frac{a}{b}$` → `a/b`,
`\sqrt{x}` → `sqrt(x)`, fences/markup dropped. Fixing it exposed a real bug in
`normalizeMathDelimiters()`: its optional trailing `\s?` glued `$a$ and $b$` into
`$a$and$b$` (visible as "a/bandsqrt"), and the `$ x $` trim rule reached ACROSS two
math spans. Both fixed: nothing around a delimiter is consumed, and the trim only
applies when the inside looks like maths — otherwise `Cost is $5 and $10 here` (which
KaTeX must not eat) would have been rewritten into a formula.

**Observability + cost honesty.** Every turn logs
`[ai:chat] style=… maxTokens=… temp=… re-read=N TRUNCATED-INPUT?`, and the per-user
daily token cap answers with the number instead of a wall:
`You have used 52,140 of the 50,000 AI tokens allowed today, so the tutor is paused
until midnight. Shorter questions use far fewer tokens — ask the important ones first.`
plus `tokensUsedToday` / `tokenCap` / `resetsAt`. Numbers, never the constant's name —
`src/server/__tests__/apiResponseBody.test.ts` exists to stop credential-shaped tokens
reaching a client, and it caught exactly that here.

## 8. Third pass — symbols, question-shaped answers, and a check that can say "wrong"

Three asks drove this pass, all from the same complaint: *(a)* "it could not even recognise
half the words in my maths", *(b)* "a simple question (current affairs) should just be
answered simply, plus the important points; a topic should be explained with two examples,
how to remember it, and what not to do", and *(c)* "never give a wrong answer".

### (a) The symbol vocabulary — `src/lib/mathNotation.ts` (+ `mathGlyphMaps.ts`)

The model is not blind, it is *unfamiliar*: `𝑥`, `²⁽ˣ⁾`, `√`, `Δ`, `∠`, `∈`, `⊂`, `× ÷`,
`′`, `0.2̅7̅`, fullwidth `（ｘ）`, `3 10^8` (figure space inside a number) and math-bold
letters are all codepoints a textbook PDF hands over and a model then GUESSES. So the
server translates them into the ASCII/word spelling the model was trained on, and reports
what it translated:

| input | what the model now receives |
|---|---|
| `x² + y² = 9` | `x^2 + y^2 = 9` |
| `f²⁽ˣ⁾` / `e⁻ⁿ` / `x¹²` | `f^(x)` / `e^-n` / `x^12` (a run gets ONE `^`, so `x¹²` is not `x^^12`) |
| `f′(x) = √(x²+1)` | `f'(x) = sqrt(x^2+1)` |
| `3 × 10⁸ ÷ 4` | `3 * 10^8 / 4` |
| `Δs`, `θ = 30`, `∆ = 5` | `Delta s`, `theta = 30`, `Delta = 5` (both Δ codepoints, incl. the PDF's `∆`) |
| `x ∈ ℝ`, `n → ∞`, `AB̅ = CD̅` | `x in R`, `n -> infinity`, `AB = CD` (bar dropped, **not** reinterpreted) |
| `0.2̅7̅ as a fraction` | `0.27 (repeating) as a fraction` |
| `find ｘ² in （0,1）` | `find x^2 in (0,1)` |
| math-bold/italic letters (U+1D400–1D7CB) | plain letter, **reported** as a stylistic fold |
| Devanagari, `₹`, `°`, math-bold digits | left exactly as they are — they are text, not broken maths |

Guarantees, each locked by a test: typed ASCII comes back **byte-identical** with
`rewrites: []`; the pass is **idempotent**; nothing is ever "cleaned up" beyond a
substitution (an early revision deleted the space around `=` and turned `at x = 2` into
`at x=2`, which broke the identity guarantee — so the only spacing change allowed is the
PDF's `x ^ 2` → `x^2`); and a symbol with no safe reading is **reported, never guessed**.

Reporting matters as much as translating, and it is graded (`inputCleaningModelNote`):
a transliterated `√` is a *faithful reading of what the file contained*, while an
un-reversed `)x(f` group or a re-attached exponent is a **guess at the structure** — so
only the second class is flagged to the model as "restate the equation you are solving;
if it is not well-posed, name the symbol and ask for a photo instead of answering a
question you invented". One note, two confidence levels: two separate notes previously
told the model the same thing twice with different words.

### (b) Question-shaped answers (refit profiles)

* `current-affairs`: **first line = the direct answer**, then 3-6 bullets of only the
  important things worth knowing (what, when, who, why it matters, what is usually asked
  with it). No headings, no exam framing, no "how this helps your preparation", no
  follow-up offer, 512 tokens.
* `explain-topic`: five named parts and nothing else — **In plain words / The rule /
  Two examples / How to remember it / Do not make these mistakes** — under 250 words.
* `definition-fact` (short "what is X"): 1-4 sentences + one useful extra fact.
* Hinglish is routed like English now (`kya hai`, `kya hota hai`, `samajh`, `batao`,
  `hal karo`, `kitna`, `hisaab`), because these students type exactly that.

### (c) "Never a wrong answer" — an arithmetic check that can actually disagree

Prompting lowers error rates; only a second computation can catch an error. For the large
share of doubts that reduce to one linear equation, `src/lib/answerCheck.ts` solves it
**on the server** and compares with the number the model committed to:

* `agree` → a green band: *"✓ Answer verified: the app re-solved the equation you typed
  and got the same value."*
* `mismatch` → a red band: *"⚠️ This answer does not satisfy the equation you typed"* +
  the equation, the server value and the printed value. Never a silent overwrite — the
  model may legitimately have been shown only part of a multi-part paste.
* `skip` → nothing at all. Most questions are not linear, and a tick that is always green
  is worse than no tick because the student stops reading.

Dropped sub-parts are now impossible to miss: if the message contains `(a) … (e)` and the
answer derives `(a)` and `(b)`, the check reports `mismatch` with "…(c) (d) (e) are not
answered". `note` + `check` are threaded through `res.json` → `aiService` →
`AppContext` → `AIChatMessage` → the bubble, and the caveat text is ALSO inside the reply,
so a client that ignores the extra fields still cannot show a wrong answer unmarked.

`extractClaimedAnswer` stops at the first explicit `Answer:` line (a model that wrote
`Answer: 5 - 3` committed to 5), returns `null` when several values compete ("either 18 or
20" is not verifiable), and strips the markup it would otherwise trip on. The parser
refuses instead of throwing: `f(x)`, `x^2`, `sin x`, two unknowns and `0/0` all end as
`skip`.

### The offline solver was the worst offender

The canned path had its **own second copy** of a linear solver, with no guards at all:
`x² + 5 = 20` parsed `x²` as an unparseable term, so the app announced *"This equation has
no solution (contradiction)"* for an equation whose answer is x = ±√15. A hand-written
solver next to the checker that grades it is two implementations of the same maths, and
only one of them had been hardened. So:

* `fallbackRoleReply`'s solver now **delegates to `answerCheck.solveLinearEquation`** — the
  exact solver the online verification uses. If it refuses, nothing is printed; the
  honest "no provider" text is, instead.
* The input goes through `normalizeNotation` first, so `3x² ÷ 2 = 6` is readable offline as
  well as online.
* A wrong **slice** was worse than no slice: the candidate extractor was lazy on both
  sides, so `5x = 2x + 21` became `5x = 2x` — a *solvable* equation with the wrong answer
  (x = 0). Both sides now end at an operator-less space, and `find` / `calculate` /
  `compute` are stripped as labels, because `find 5x = 2x + 21` used to fall through to
  the generic "tell me the subject" template.
* When the app **does** compute an answer offline, the wrapper no longer contradicts it.
  `aiUnavailableReason()` used to bolt "nothing was actually solved" onto every fallback,
  including a correctly worked `x = 5`; `offlineReplySuffix()` keeps that warning for the
  canned text and says "solved by the app itself, checked twice" when it is true — and
  carries `check: 'agree'` so the green band matches the sentence.

### Truncation and the budget

A `finish_reason: length` reply now says so to the student, through ONE shared line
(`TRUNCATION_HINT` in `questionStyle.ts`) — both routes used to word the same event
differently, which is how a student gets two different instructions for getting the rest
of an answer. `explain-question` also got an explicit 3072-token budget with `temperature`
0.4 → 0.2, so the same question stops producing different steps on every refresh.

## Deliberately NOT done (updated after pass 2)
- `fallbackRoleReply()`'s ~25 canned topic branches still exist — now always labelled
  offline with a reason. Making the student branch refuse instead of advise is a product call.
  (Pass 3 removed the one branch that could be WRONG rather than generic: the algebra branch
  now defers to the graded solver, so it either prints a checked value or says nothing.)
- A second model call to grade the answer is still NOT done — for one linear equation the
  server solves it exactly and free; anything else (quadratics, proofs, numericals with
  tables) would need a real re-solve request per doubt. Say the word and I will add it
  behind a flag.
- Peer/teacher chat still renders `whitespace-pre-line` (human text, their own `**`). The
  AI paths all go through `CleanMessageContent` → `renderRichText` → KaTeX.
- The classifier is regex-shaped, not an LLM call. It will mis-route a question written
  in an unusual way; the cost of a mis-route is one paragraph's length, never a lost answer.


## 9. Fourth pass — answer with the student's own mistakes attached, and remember the thread

Two more asks: *(a)* "jab answer de to **dab ke** de" — the reply should also show what the
student got wrong on that topic in a test, why, and how to fix it, and then ask a related
follow-up like ChatGPT does — **not** ask "would you like to know this?". *(b)* "chat history
yaad rakhe" — so a follow-up like "woh wala example do" is understood.

### (a) `src/lib/answerTail.ts` — the tail is computed, not improvised

A model told "mention their weak areas" invents them, so the app does the matching instead:

1. The client sends `context.recentWrong` — the student's own recorded wrong answers
   (`recentMistakes()` in `studyKit.ts`, newest first, max 25). The CBT engine now writes
   `chapter` / `topic` / `snippet` into the wrong `questionResponses` rows as well, because
   `incorrectDetails` is not a Supabase column: after a reload that is the only copy left.
2. `matchWeakness(question, rows)` keeps a row only if a chapter/topic keyword overlaps the
   question, or the chapter/topic **name appears in the question** (singular or plural).
   Ranking is a counted overlap, not a similarity score, so every claim in the tail can be
   pointed at a row.
3. `weaknessTailInstruction` tells the model to add at most 2 lines headed exactly
   `**From your own mistakes:**`, naming the specific slip and one correction step — and,
   explicitly, to never end by asking whether the student wants this. If nothing matched:
   `recurringTailInstruction` may say one line about a repeated chapter (`**Pattern from
   your tests:**`), labelled as a pattern and not as a link to this question.
4. Nothing matched at all → the model is told to say NOTHING about weaknesses. The route
   returns `tail` + `weaknessKind: 'linked' | 'pattern'`, and the bubble renders a violet
   band so the paragraph is visibly data-derived, not the model's opinion.

Deliberately **not** subject-word matching: an earlier revision counted `Physics` as a hit,
so "who won the 2024 Nobel prize in physics" produced "you keep losing marks in Physics —
Rotational Motion". True data, absurd conclusion — a shared subject is not a signal about
the question on screen.

### (b) Thread memory, at zero extra cost

The provider was given the last **8** turns and the cache the last **2** — enough to be
cheap, not enough to remember. A summariser call per turn would fix that and cost a second
request, so instead `digestThread()` derives the shape of the whole conversation from the
turns themselves (what was asked, what was already solved, how many replies carried a
caveat, what the assistant left open) and injects it as `[THREAD MEMORY …]`. History is
widened to 16 turns; the digest keys the cache (`threadMemory`) so one thread's reply is
never served into another. The instruction closes with "never re-explain what was already
answered here — extend it", because memory that makes the model repeat itself is worse than
amnesia.

## Verified live — pass 4 (weakness tail + thread memory)
| input | observed |
|---|---|
| `solve x/2 - 3 = 1` + 2 wrong rows on `Algebra · equation` | no fake topic link; instead *"**Pattern from your tests:** Maths — Algebra · equation — 2 wrong. Not linked to this particular question…"* |
| `what is torque` with a `Rotational motion · Torque and moment` wrong row | `weaknessKind: 'linked'`, `tail` names the label, the count and the example question; offline reply adds the same line honestly |
| any 2-message thread | log shows `memory=2turns`, so the widening is visible in prod logs without adding a key |

## Verified live — pass 3 (notation + arithmetic check)
| input | observed |
|---|---|
| `solve 3x + 5 = 20` (no key at all) | real worked solution from the local solver + "Solved by the app itself … checked twice", `check: agree` — the offline wrapper no longer calls a correct answer "not actually solved" |
| `solve x² + 5 = 20` (no key) | declines instead of announcing "no solution (contradiction)" (x = ±√15 does exist) |
| `find 5x = 2x + 21` (no key) | `✅ x = 7` — the extractor's lazy slice used to truncate this to `5x = 2x` and solve x = 0 |
| `⌘ find ⚡⊗⊘⊛ the value of x² when x=3` | routes as `numerical`, offline reply names exactly the unreadable glyphs and says nothing about them; `note` leads with "5 symbol(s) could not be read" |
| `x² ÷ √` + PUA glyphs typed as a PDF paste | model received the raw glyphs; now receives `x^2 / sqrt`, and the log records how many rewrites were applied |
| `f (x + f (x))` from a PDF | the one-token call is joined (`f (x)`→`f(x)`), the multi-token group is left alone — no half-rewrite |
| `(a) prove (b) find (c)` | byte-identical (an over-eager reversal rule used to produce `(ab(prove)c(find))`; the `(` now needs an adjacent name) |
| answer that does not satisfy `3x + 5 = 20` | red band naming both values, plus the same text inside the reply; a matching answer gets the green verified band |
| `(a)…(e)` question answered in two parts | `mismatch`: "…(c) (d) (e) are not answered" instead of a silent short answer |

## Verified live — pass 2 (dev server, `POST /api/ai/chat`)
| input | observed |
|---|---|
| `Bhojpur ke MP kaun hain` | `[ai:chat] style=current-affairs maxTokens=512 temp=0.1` — short-answer profile, honesty note appended |
| `\uF070\uF0A0 f (x + f (x)) = 4 f (x) and f (1) = 4 … (a)…(e)` | `[ai:chat] style=math-solve maxTokens=4096 temp=0.15 re-read=2` — PUA stripped, two notation repairs reported to the model |
| `f (3)` typed plainly | → `f(3)`, one rewrite recorded, model told to verify the relation |
| `(a) f(1)=4 (b) find f(21)` multi-part stem | **untouched** (`rewrites=[]`), blank lines kept so each part stays on its own line |
| `Cost is $5 and $10 here` | unchanged by the renderer and by `plainMath` |
| `xÂ² + yÂ² = 9`, `[ f(xy) ]Â²` | superscripts → `x^2`, `]^2` |

## Verified live (dev server, no provider key — i.e. the worst case)
| input | before | now |
|---|---|---|
| PDF paste with PUA glyphs + parts (a)-(e) | generic 3-step advice, no clue why | same advice + `⚠️ AI is offline — this is a canned reply, not a solution.` and `note: "no AI provider key is configured on this server"` |
| message that cleans to nothing | `400 Bad Request` | `200` + "I could not read your question" + the student's own text echoed |
| 6 000-char multi-part paste | silently cut at 4 000 | received whole (ceiling 12 000), no note |
| 13 000-char paste | silently cut at 4 000 | cut at 12 000 **and** `✂️ I could only receive the first 12,000 characters…` |
| key with a newline inside it in Vercel | looked "unset" everywhere | boot log + `/api/ai/status` + chat reply all say *key present but rejected as unreadable (contains a space or newline inside the value)*; `key:'nvapi-ok '` (trailing space) now reports `ok (trimmed before use)` instead of nothing |
| provider configured, upstream fails | "canned reply" with no cause | `Provider errors: nvidia: fetch failed` in both the bubble and `note` |
| one provider only, probe | impossible to see | `POST /api/ai/probe {"provider":"nvidia"}` → `{ok:false, attempts:["nvidia: fetch failed"], latencyMs:12}` |
| one-line GK question | 300-word exam sermon, ~4 000 tokens | `current-affairs` profile: 512-token ceiling, no padding, "verify with a source" (log-verified above) |
| corrupted PDF paste | mis-read notation printed as fact | notation re-read **and** declared to the model as a hypothesis; unverifiable → ask for a photo |
