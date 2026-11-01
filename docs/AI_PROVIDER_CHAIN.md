See also: **`docs/BYOK_KEY_SCENARIOS.md`** — the complete scenario table for the
key lifecycle (paste → verify → save → chat → stored proof), pinned by
`src/services/__tests__/byokScenarios.test.ts`.

# AI provider chain — text: Groq → NVIDIA → Gemini → free.ai

Short version (Hinglish): **ek key download nahi, four-provider chain.** Text
request me pehle Groq ki key try hoti hai; agar woh fail ho (key expire, quota,
unavailable model, network) to *same request* NVIDIA, Gemini, phir free.ai pe
jaati hai. Image request ki deliberately alag safe priority hai: **Groq →
Gemini → free.ai → NVIDIA**. free.ai image read nahi kar sakta, isliye us point
par safely skip hoga; NVIDIA ko image tabhi milegi jab explicit vision model set
ho. App me kahin bhi "AI unavailable" nahi aata jab tak configured providers
fail na ho jayein. Aap sirf teen providers use karna chahte hain to
`AI_PROVIDER_ORDER` se kisi ek ko hata sakte hain.

---

## 1. Key daalo (`.env` me — server-side)

```env
# Text order: pehle Groq, phir NVIDIA, Gemini, phir free.ai (default; badal sakte ho)
AI_PROVIDER_ORDER=groq,nvidia,gemini,freeai
# Image order automatically: Groq → Gemini → free.ai → NVIDIA (configured subset only).

# Groq key sirf server environment me rakho (browser / VITE_ variable me nahi).
GROQ_API_KEY=gsk_...
# Apne Groq project me enabled koi model yahan set kar sakte ho.
GROQ_MODEL=openai/gpt-oss-20b
# Optional: uploaded images Groq se solve karne ke liye enabled vision model.
# GROQ_VISION_MODEL=qwen/qwen3.8-27b

NVIDIA_API_KEY=nvapi-xxxxxxxxxxxxxxxxxxxxx
# Recommended: select a currently listed safe text-chat model automatically.
NVIDIA_MODEL=auto
# Pinned NVIDIA_MODEL values stay pinned while valid; this retries once with a
# live catalogue model only after a model-specific 400, 404 or 410 retirement.
NVIDIA_AUTO_MODEL=true
# Per-instance model-catalogue cache (milliseconds; default 6 hours).
NVIDIA_MODEL_REFRESH_MS=21600000
# Optional and always explicit — only this model may receive image uploads.
# NVIDIA_VISION_MODEL=meta/llama-3.2-90b-vision-instruct

GEMINI_API_KEY=AIza...
GEMINI_MODEL=gemini-3.7-flash

FREEAI_API_KEY=
FREEAI_MODEL=qwen7b
```

Phir server restart karo. Boot pe log me dikhega:

```
[AI] provider chain: groq -> nvidia -> gemini -> freeai | active: groq (openai/gpt-oss-20b)
```

### Kaunsa NVIDIA model chunu? Pata nahi to yeh chalao

```bash
node scripts/nvidia-models.mjs                      # aapki key se available safe chat models
node scripts/nvidia-models.mjs --probe              # auto mode me current suggested model; pinned mode me configured model test
node scripts/nvidia-models.mjs --probe z-ai/glm-5.3-flash
```

Script authenticated `https://integrate.api.nvidia.com/v1/models` catalogue se
list laata hai aur unsafe endpoints (embedding, rerank, TTS, guard/safety,
image/video/vision) ko chat suggestions se hata deta hai. **Recommended setup
`NVIDIA_MODEL=auto` hai**: server live list se deterministic text-chat model
chunta hai aur 6 hours ke liye cache karta hai. Exact model pin karna ho to
`NVIDIA_MODEL=<id>` use karo; valid hone tak wahi use hoga.

> Key kabhi bhi `VITE_`-prefix ke saath mat daalo. `VITE_NVIDIA_API_KEY` browser
> bundle me chali jayegi aur koi bhi DevTools se copy kar sakta hai.

---

## 2. Order badalna

`AI_PROVIDER_ORDER` me sirf wahi naam likho jo chahiye, jis order me chahiye:

| Value | Behaviour |
| --- | --- |
| `groq,nvidia,gemini,freeai` | text default — Groq pehle, NVIDIA backup |
| `groq,gemini,freeai` | Groq pehle, Gemini backup, NVIDIA skip |
| `gemini,groq,nvidia,freeai` | text me Gemini pehle; image me Groq → Gemini → free.ai → NVIDIA (free.ai image skip) |
| `groq` | sirf Groq |
| `nvidia, gemini` (spaces) | spaces allowed hain; image request me Gemini pehle try hoga |

Galti se koi unknown naam (`geminn`) ya placeholder likh diya to wo silently
drop ho jata hai — server crash nahi hota.

---

## 3. Kaun jawab de raha hai — kaise check karein

```bash
curl -s http://localhost:3000/api/ai/status | jq
```

```json
{
  "configured": true,
  "activeProvider": "groq",
  "model": "openai/gpt-oss-20b",
  "order": ["groq", "nvidia", "gemini", "freeai"],
  "imageOrder": ["groq", "gemini", "freeai", "nvidia"],
  "chain": [
    { "name": "groq",   "configured": true, "model": "openai/gpt-oss-20b",           "vision": false },
    { "name": "nvidia", "configured": true, "model": "z-ai/glm-5.3-flash",          "vision": false },
    { "name": "gemini", "configured": true, "model": "gemini-3.7-flash",             "vision": true  },
    { "name": "freeai", "configured": true, "model": "qwen7b",                       "vision": false }
  ],
  "nvidiaModelAuto": true,
  "nvidiaAutoRecovery": true,
  "nvidiaResolvedModel": "z-ai/glm-5.3-flash",
  "configuredButExcluded": [],
  "lastSuccessProvider": "groq",
  "lastError": { "groq": { "message": "groq 429: rate limited", "at": "2026-09-17T11:45:12.221Z" } }
}
```

Har AI response me `source` field bhi hota hai (`groq` / `gemini` / `nvidia` /
`freeai` / `fallback`), to aapko pata chalega kisne jawab diya. `lastError` me
provider ka aakhri error hota hai (keys redact kar ke) — debugging ke liye.
`nvidiaModelAuto` means `NVIDIA_MODEL=auto`; `nvidiaAutoRecovery` says whether a
pinned retired model may be replaced; and `nvidiaResolvedModel` is the cached
safe model ID (or `null` until a catalogue lookup happens). `order` is the text
chain and `imageOrder` is the special image chain. These fields never contain a
key.

> `configuredButExcluded` mein koi naam aaye to uski key server mein hai, lekin
> woh `AI_PROVIDER_ORDER` mein nahi hai aur chatbot usse call nahi karega. Misaal:
> `GROQ_API_KEY` add karne ke baad old order `gemini,freeai` chhodna nahi — use
> `groq,nvidia,gemini,freeai` (ya desired order) se replace karna hai.

---

## 3a. User ki apni (BYOK) key — pehle test, phir bharosa

Student/teacher apni free Google AI Studio key add kar sakta hai. Us key ke liye
do sach hamesha sach rehne chahiye — **jo key likhi hai wahi jawab de**, aur
**jo jawab diya wahi label dikhe**. 2026-10-29 ka bug exactly isi jagah tha:
badge "Your own key" dikha raha tha, aur answer block me provider `groq` tha
(platform key). Do wajah thi — (1) chain ka `order` Groq se shuru hota tha aur
sirf `gemini.key` replace hota tha, (2) key ko kabhi test hi nahi kiya gaya tha,
isliye Google AI Studio se delete ki hui key bhi "Active ✓" dikhti thi.

### Flow (har AI surface par same)

```
paste key → POST /api/ai/key-check → verdict
                                      ├─ valid   → key + proof save (byokKeyStatus = valid)
                                      └─ others  → kuch save nahi, reason dikhta hai
```

- `POST /api/ai/key-check` body `{ "key": "<paste>" }`. Server koi **prefix**
  nahi maangta — AI Studio `AIza…` aur `AQ.Ab8RN6…` dono formats deta hai, aur
  pehle `AIza` demand karne se asli key "ye key jaisi nahi dikhti" bol kar bina
  Google se poochhe reject ho rahi thi. Sirf itna dekha jata hai: khaali nahi,
  space/newline nahi, 20–300 characters.
- Uske baad **asli test = ek sawal**: *"What is 19 + 23? Reply with the number
  only."* `generateContent` se, seedha. `ok: true` (verdict `valid`) sirf tab
  milta hai jab AI ne **jawab diya** ho, aur wahi jawab (`answer`) UI par proof ke
  roop me dikhta hai. Khaali jawab accept nahi hota (`noreply`).
- `/models` ab **fallback** hai, pehli shart nahi (ye 2026-10-29 ki doosri
  report thi: catalogue call khud fail ho jaye to key "Google tak nahi pahunch
  paye" ban jati thi). Healthy key = **ek hi call**. Configured model id retired
  ho (404) to catalogue se live model liya jata hai; catalogue bhi na chale to
  app ke jaane-maane model naam try hote hain.
- **Thinking models ka jaal (2026-10-30):** deployment `gemini-3.7-flash` jaisa
  "thinking" model use karta hai, jo sochne me hi poora output budget kha jata
  hai — request 200 aati thi par `finishReason: MAX_TOKENS` ke saath **zero text**,
  isliye ek valid key bhi "jawab nahi aaya" dikhti thi. Ab check `thinkingConfig.
  thinkingBudget = 0` bhejta hai (model na maane to 400 par bina uske retry) aur
  chhota budget aane par bada budget (512 → 2048 → 4096) try karta hai. Model ke
  `thought: true` parts ko jawab nahi gina jata.
- Har call ka apna timeout (15s) hai + ek retry + 25s ka overall budget, taaki
  ek slow hop poore check ko na girade. Credential `x-goog-api-key` header se
  jati hai; agar Google us par 401/403 de to wahi call `?key=` se ek baar retry
  hoti hai — key kis raaste gayi, usse verdict nahi badalna chahiye.
- **Reachability, not guesswork (2026-10-30, doosri report):** production ne
  `verdict: network`, `detail: timeout: timeout: out of time budget`, `25s`
  diya — yaani dono attempts bina koi error ke latak gaye. Ye ek unroutable IPv6
  path ka shape hai (Happy Eyeballs sirf *fail* hone par bachata hai, blackhole
  par nahi). Isliye ab: (a) `server.ts` boot par `dns.setDefaultResultOrder('ipv4first')`,
  (b) key check ek baar wahi request `node:https` se **IPv4 pin** karke bhejta hai,
  (c) har attempt 12s / total 20s (pehle 15s/25s).
- **`GET /api/ai/net-probe`** — bina key: DNS (kitne A/AAAA), TCP 443 per family
  (v4/v6) aur ek key-less `GET /v1beta/models` (Google ka 403 bhi proof hai ki
  TLS+HTTP chal rahe hain), saath me `api.groq.com` control. Yahi endpoint batata
  hai "server Google tak pahunch sakta hai ya nahi" — student ko bhi yahi kholne
  ko kaha ja sakta hai.
- `detail` ab `timeout: timeout:` double-label nahi karta, aur network verdict me
  reachability profile add hoti hai (`DNS: … · dns 2x4/2x6 tcp4 no 3500ms`).
- `GET /api/ai/status` me `lastKeyCheck` field hai (`verdict`, `status`, `model`,
  `detail`, `answeredCorrectly`) — "key Google me chalti hai par site par nahi"
  wala case server logs ke bina debug ho sake. Isme key kabhi nahi hoti. Jo bhi technically fail hua wo response
  ke `detail` field me aata hai (`DNS: ENOTFOUND`, `timeout: 15000ms`), UI me
  chhote grey text me — isse "network ki dikkat" aur "galat key" alag dikhte hain.
- Key `x-goog-api-key` header me jaati hai, URL me nahi (query strings access
  logs me pahunch jaati hain).
- Verdicts: `valid` · `invalid` (key deleted/revoked/galat) · `blocked` (API
  disabled / key restriction) · `quota` (429) · `model` (key theek, koi usable
  model nahi) · `noreply` (request accept hui par AI ne jawab nahi diya) ·
  `network` · `shape` (space/too short/empty). `retryable` batata hai ki dobara
  try karna chahiye ya nahi.
- Response me key kabhi nahi jaati — sirf `fingerprint` (`…abcd`) aur latency.
  Route par auth + 20/min AI limit + 30/hour key-check limit lagi hai.
- **Sirf Google ka "na" hi rejection hai.** `network`, `quota` aur `noreply`
  "abhi test nahi ho payi" hain — un par key ko `invalid` mark NAHI kiya jata,
  stored proof clear hota hai (panel "not tested yet" dikhata hai) aur button
  dobara dabane ko kehta hai. Pehle ek network blip header me "Key rejected"
  likh deta tha jabki neeche "key galat nahi hai" — dono ek saath sach nahi ho
  sakte the.
- Purani (version-1) check ki likhi hui proof `version: 2` ke bina hoti hai, isliye
  wo ignore hoti hai — kai users ke browser me "Key rejected — AIza se shuru…"
  jaisa galat status pada hua tha. Naya proof hamesha `version: 2` ke saath
  likha jata hai, aur quota engine sirf wahi rejection maanta hai.
- `verifyAndSaveByokKey()` (client) sirf `valid` par save karta hai, aur proof
  ke saath: `byokKeyStatus = { state: 'valid', checkedAt, model, fingerprint }`.
  Galat key purani chal rahi key ko overwrite nahi karti. Khaali box = key
  hataana (error nahi).
- "Test key" / "Test saved key" button `retestSavedByokKey()` chalata hai; fail
  hone par status `invalid` ho jata hai aur reason save hota hai.

### Kaun jawab de raha hai (runtime)

- Request me caller key aaye to `configForRequest()` us key ko Gemini me daalta
  hai **aur** `byokFirstOrder()` se Gemini ko chain me sabse aage le aata hai.
  Baaki providers/models/search settings waise hi rehte hain.
- Har `AiResult` me `keySource: 'byok' | 'platform'` hota hai; agar caller key
  refuse hui to redacted `byokError` bhi. `/api/ai/chat` ye dono client ko
  bhejta hai.
- Client `settleAiReplyKeySource()` se badge settle karta hai:
  - `byok` → "Your own key" (promise nibha).
  - `platform` → BYOK unit refund, plan quota charge, apni key `invalid` mark
    (ya community key retire, ya campus unit refund), badge "Platform AI", aur
    amber warning: kaunsi key ne jawab nahi diya + "Test key" dabane ko.
- Quota engine me jo key `byokKeyStatus.state === 'invalid'` hai wo source hi
  nahi hai — community → campus → plan par chala jata hai. Isse "koi bhi 12
  character string = 200 free AI runs" wala loophole band hota hai.
- Community pool me sirf tested (`verified: true`) key share hoti hai, aur pool
  selection tested keys ko pehle chunta hai. Kisi shared key se jab **asli jawab**
  aata hai to wo `verified: true` stamp ho jati hai (`markCommunityKeyVerified`);
  refuse hone par pool se retire ho jati hai. Yaani community key bhi "asli
  jawab" se prove hoti hai — string dekh kar assume nahi.

Related files: `src/server/aiKeyCheck.ts`, `src/services/byokKeyService.ts`,
`src/lib/aiKeySource.ts` (`describeSavedKeyStatus`), `src/services/monetizationService.ts`.

---

## 4. Code kahan hai

| File | Kya karta hai |
| --- | --- |
| `src/server/aiProvider.ts` | Poora chain. `generateWithFallback()` ek request leta hai, chain pe chalata hai, pehla successful answer return karta hai (ya `null`). |
| `server.ts` | 6 AI routes (`/api/ai/chat`, `weakness-analysis`, `smart-revision`, `study-content`, `progress-report`, `explain-question`) `generateWithFallback()` call karte hain (`getAIClient()` nahi). Plus `/api/ai/status` (chain + last error, keys redacted), `/api/ai/probe` (POST, platform provider ko live test karta hai) aur `/api/ai/key-check` (POST, **caller** ki BYOK key ko live test karta hai). |
| `src/server/aiKeyCheck.ts` | BYOK key ka asli test: shape, model list, chhoti generation, verdict + redacted message. |
| `src/services/byokKeyService.ts` | Client: `verifyAiKey`, `verifyAndSaveByokKey`, `retestSavedByokKey`, `settleAiReplyKeySource` (badge vs actual provider). |
| `scripts/nvidia-models.mjs` | Model dhoondhne / test karne ka helper. |

### Ek naya provider add karna

1. `AiProviderName` type me naam add karo.
2. `aiProviderConfig()` me key/model env vars add karo.
3. `dispatch()` me `call<Provider>()` likho (ek `AiRequest` → `AiResult` function).

Route ko chhune ki zarurat nahi — chain automatically use karega.

---

## 5. Behaviour ki details

- **Failure = skip, error nahi.** Provider fail hua to agla try hota hai; sab
  fail ho to route apna *honest local fallback* deta hai (kabhi invented marks
  ya solutions nahi).
- **Fallback order:** Normal text chat/study requests follow **Groq → NVIDIA →
  Gemini → free.ai**. Agar ek provider error/quota/model failure de, same request
  automatically next configured provider pe jaati hai. Image request follows
  **Groq → Gemini → free.ai → NVIDIA**; configured list se missing providers are
  not added back.
- **Timeout:** `AI_TIMEOUT_MS` (default 45s) per provider. Ek hung provider
  request ko hang nahi kar sakta.
- **NVIDIA model tracking:** `NVIDIA_MODEL=auto` pe server authenticated
  `/v1/models` se only vetted text-chat candidates choose karta hai. Result
  process memory me `NVIDIA_MODEL_REFRESH_MS` (default 6h) cache hota hai and
  concurrent lookups deduplicate hote hain. Pinned model normal requests pe
  bilkul respect hota hai; only model-specific 400/404/410 par, if
  `NVIDIA_AUTO_MODEL=true`, live replacement se same request one time retry
  hoti hai. 401/403/429 par lookup/replacement nahi hota. Account/key/quota
  issue ko hide karna unsafe hoga.
- **Images (vision):** Gemini hamesha image le sakta hai. Groq tabhi image
  le sakta hai jab `GROQ_VISION_MODEL` set ho (e.g. `qwen/qwen3.8-27b`), aur
  NVIDIA tabhi jab `NVIDIA_VISION_MODEL` set ho. free.ai bilkul nahi. Auto
  discovery **kabhi** vision model pick/use nahi karti; user image hamesha us
  explicit `NVIDIA_VISION_MODEL` ko hi milti hai. `free.ai` image order me
  Gemini aur NVIDIA ke beech visible hai, par image capability na hone ki wajah
  se deliberately skip hota hai — photo-text guess karwana unsafe hota. Ek
  photo-question aisa provider ko nahi bheja jata jo use dekh hi nahi sakta —
  warna jawab aise aata jaise usne photo dekh li ho.
- **JSON mode:** Groq aur NVIDIA ko `response_format: json_object` bheja jata
  hai; agar model 400 de to bina uske ek baar phir try hota hai (prompt me JSON
  mangna hai hi). Baaki providers ke liye reply se JSON object nikaal liya jata
  hai (`tightenJson()`), chahe model ne ```` ```json ```` fence ya "Here is the
  JSON:" prose laga di ho.
- **Live data (search grounding):** free-form chat turns pe Gemini ka
  `google_search` tool attach hota hai (default ON; `GEMINI_ENABLE_SEARCH=false`
  se band). Isse current-affairs sawaal ("abhi CM kaun hai?", election result)
  training-cutoff ke bajaye live data se jawab paate hain. Tool ko model/plan
  reject kare (400) to server ek baar bina grounding ke khud retry karta hai.
  JSON-mode analysis calls kabhi ground nahi hoti — wo app ke apne recorded
  data pe chalti hain.
- **Bina-grounding wale providers (Groq / NVIDIA / free.ai):** inke paas app
  ka Gemini Google Search grounding tool nahi hai, isliye chat persona me saaf
  rule hai — private context block jawab me repeat nahi karna, aur time-sensitive
  facts (office-holder, result, price) ya to "as of my training — outdated ho
  sakta hai" caveat ke saath dena ya saaf mana karna. Naam/tareekh invent karna
  forbidden hai.
- **Token cap:** per-user daily token cap Groq/NVIDIA ke `usage.total_tokens`
  aur Gemini ke `usageMetadata.totalTokenCount` se count hota hai.
- **Security:** keys sirf `process.env` (platform) ya request body (BYOK, transient)
  se padhi jaati hain, kabhi return nahi hoti. `/api/ai/status` aur
  `/api/ai/chat` ke error messages me se `gsk_…` / `nvapi-…` / `AIza…` /
  `Bearer …` redact kar diya jata hai; BYOK key ka error bhi `redactKeyFromError()`
  se guzarta hai, isliye `byokError` me bhi key nahi aati.

---

## 6. Troubleshooting

| Symptom | Kya karein |
| --- | --- |
| `activeProvider: null` | Koi key nahi mili. `.env` me key daalo, server restart karo. |
| Chat me `source: "fallback"` | Saare configured providers fail ho gaye. `/api/ai/status` ka `lastError` dekho. |
| `configuredButExcluded: ["groq"]` | Groq key hai, par old `AI_PROVIDER_ORDER` mein `groq` nahi. Order ko `groq,nvidia,gemini,freeai` (ya apni priority) set karke redeploy karo. |
| `groq 401` | Groq key galat/revoked hai. Groq Console se nayi server-side key banao. |
| `groq 404` | `GROQ_MODEL` aapke project mein available nahi hai. Groq Models page / `/openai/v1/models` se enabled model choose karke redeploy karo. |
| `groq 429` | Groq account ka rate limit/quota hit hua. Chain automatically Gemini, NVIDIA, phir free.ai par jaayegi. |
| `nvidia 401` / `403` | Key galat/expired ya account permission issue. Live model lookup intentionally nahi hota; build.nvidia.com pe key/account fix karo. |
| `nvidia 404` / `410` ("Gone") | Pinned model invalid/retired. `NVIDIA_AUTO_MODEL=true` me server current text-chat model discover karke same request ek baar retry karega. Agar failure still aaye, `nvidiaResolvedModel`/`lastError` dekho and `node scripts/nvidia-models.mjs` chalao. |
| `nvidia 429` | Free tier rate limit. Model replacement intentionally nahi hota; Gemini key daalo backup ke liye — chain automatically shift karegi. |
| `nvidia 400` (JSON mode) | Handle ho gaya: bina JSON mode ke retry hota hai. Model-specific `not found` / `unavailable` 400 par auto recovery bhi apply hoti hai. |
| Badge "Platform AI" par aa gaya jabki apni key saved thi | Key ne jawab nahi diya — amber warning me reason dikhega. "Test key" dabao; `invalid` aaye to AI Studio me nayi key banao. Purani key ka proof `byokKeyStatus` me dikhta hai. |
| "Test & Save Key" par `invalid` verdict | Key delete/revoke ho chuki hai, ya galat paste hui, ya us project me Generative Language API off hai (`blocked`). `shape` aaye to poori key copy karo (space/newline nahi) — format se matlab nahi, `AIza…` aur `AQ…` dono chalte hain. |
| `noreply` verdict | Google ne request accept ki par AI ne jawab nahi diya (safety/empty stop). Key activate nahi hoti — thodi der baad dobara "Test key". |
| `quota` verdict key check par | Key-check ka 30/hour limit laga hai — kuch minute ruk kar dobara try karo. |
| `gemini 503` ("high demand") | Free-tier pe temporary load spike — kuch minute me thik hota hai; tab tak chain ka agla provider jawab deta hai. |
| Bot purana/galat current-affairs jawab de raha hai | `lastSuccessProvider` dekho: `"groq"`, `"nvidia"` ya `"freeai"` ka matlab Gemini search-grounding nahi chala. Current-affairs ke liye order me Gemini aage karo. `"gemini"` pe bhi galat ho to check karo `GEMINI_ENABLE_SEARCH` false to nahi. |
