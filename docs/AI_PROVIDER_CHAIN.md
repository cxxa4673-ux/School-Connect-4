# AI provider chain — NVIDIA (build.nvidia.com) → Gemini → free.ai

Short version (Hinglish): **ek key download nahi, teen keys ka chain.** Pehle
NVIDIA ki key try hoti hai; agar woh fail ho (key expire, quota, model retire,
network) to *same request* Gemini pe jaati hai, phir free.ai pe. App me kahin
bhi "AI unavailable" nahi aata jab tak teeno fail na ho jayein.

---

## 1. Key daalo (`.env` me — server-side)

```env
# Order: pehle NVIDIA, phir Gemini, phir free.ai  (default; badal sakte ho)
AI_PROVIDER_ORDER=nvidia,gemini,freeai

NVIDIA_API_KEY=nvapi-xxxxxxxxxxxxxxxxxxxxx
NVIDIA_MODEL=meta/llama-3.3-70b-instruct

GEMINI_API_KEY=AIza...
GEMINI_MODEL=gemini-3.7-flash

FREEAI_API_KEY=
FREEAI_MODEL=qwen7b
```

Phir server restart karo. Boot pe log me dikhega:

```
[AI] provider chain: nvidia -> gemini -> freeai | active: nvidia (meta/llama-3.3-70b-instruct)
```

### Kaunsa NVIDIA model chunu? Pata nahi to yeh chalao

```bash
node scripts/nvidia-models.mjs                      # aapki key se chalne wale sab chat models
node scripts/nvidia-models.mjs --probe              # .env wala NVIDIA_MODEL live test karo
node scripts/nvidia-models.mjs --probe deepseek-ai/deepseek-v3.1
```

Script `https://integrate.api.nvidia.com/v1/models` se list laata hai, phir
suggested model print karta hai — use `NVIDIA_MODEL=` me paste kar do.

> Key kabhi bhi `VITE_`-prefix ke saath mat daalo. `VITE_NVIDIA_API_KEY` browser
> bundle me chali jayegi aur koi bhi DevTools se copy kar sakta hai.

---

## 2. Order badalna

`AI_PROVIDER_ORDER` me sirf wahi naam likho jo chahiye, jis order me chahiye:

| Value | Behaviour |
| --- | --- |
| `nvidia,gemini,freeai` | default — NVIDIA pehle |
| `gemini,nvidia,freeai` | Gemini pehle, NVIDIA backup |
| `gemini` | sirf Gemini (purana behaviour) |
| `nvidia` | sirf NVIDIA |
| `nvidia, gemini` (spaces) | spaces allowed hain |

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
  "activeProvider": "nvidia",
  "model": "meta/llama-3.3-70b-instruct",
  "order": ["nvidia", "gemini", "freeai"],
  "chain": [
    { "name": "nvidia", "configured": true,  "model": "meta/llama-3.3-70b-instruct", "vision": false },
    { "name": "gemini", "configured": true,  "model": "gemini-3.7-flash",            "vision": true  },
    { "name": "freeai", "configured": false, "model": "qwen7b",                      "vision": false }
  ],
  "lastSuccessProvider": "nvidia",
  "lastError": { "nvidia": { "message": "nvidia 429: rate limited", "at": "2026-09-10T11:45:12.221Z" } }
}
```

Har AI response me `source` field bhi hota hai (`nvidia` / `gemini` / `freeai` /
`fallback`), to aapko pata chalega kisne jawab diya. `lastError` me provider ka
aakhri error hota hai (keys redact kar ke) — debugging ke liye.

---

## 4. Code kahan hai

| File | Kya karta hai |
| --- | --- |
| `src/server/aiProvider.ts` | Poora chain. `generateWithFallback()` ek request leta hai, chain pe chalata hai, pehla successful answer return karta hai (ya `null`). |
| `server.ts` | 6 AI routes (`/api/ai/chat`, `weakness-analysis`, `smart-revision`, `study-content`, `progress-report`, `explain-question`) ab `getAIClient()` nahi, `generateWithFallback()` call karte hain. |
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
- **Timeout:** `AI_TIMEOUT_MS` (default 45s) per provider. Ek hung provider
  request ko hang nahi kar sakta.
- **Images (vision):** Gemini hamesha image le sakta hai. NVIDIA tabhi jab
  `NVIDIA_VISION_MODEL` set ho (e.g. `meta/llama-3.2-90b-vision-instruct`).
  free.ai bilkul nahi. Ek photo-question aisa provider ko nahi bheja jata jo
  use dekh hi nahi sakta — warna jawab aise aata jaise usne photo dekh li ho.
- **JSON mode:** NVIDIA ko `response_format: json_object` bheja jata hai; agar
  model 400 de to bina uske ek baar phir try hota hai (prompt me JSON mangna
  hai hi). Baaki providers ke liye reply se JSON object nikaal liya jata hai
  (`tightenJson()`), chahe model ne ```` ```json ```` fence ya "Here is the
  JSON:" prose laga di ho.
- **Live data (search grounding):** free-form chat turns pe Gemini ka
  `google_search` tool attach hota hai (default ON; `GEMINI_ENABLE_SEARCH=false`
  se band). Isse current-affairs sawaal ("abhi CM kaun hai?", election result)
  training-cutoff ke bajaye live data se jawab paate hain. Tool ko model/plan
  reject kare (400) to server ek baar bina grounding ke khud retry karta hai.
  JSON-mode analysis calls kabhi ground nahi hoti — wo app ke apne recorded
  data pe chalti hain.
- **Bina-grounding wale providers (NVIDIA / free.ai):** inke paas search tool
  nahi hai, isliye chat persona me saaf rule hai — private context block jawab
  me repeat nahi karna, aur time-sensitive facts (office-holder, result, price)
  ya to "as of my training — outdated ho sakta hai" caveat ke saath dena ya
  saaf mana karna. Naam/tareekh invent karna forbidden hai.
- **Token cap:** per-user daily token cap ab NVIDIA ke `usage.total_tokens` aur
  Gemini ke `usageMetadata.totalTokenCount` dono se count hota hai.
- **Security:** keys sirf `process.env` se padhi jaati hain, kabhi return nahi
  hoti. `/api/ai/status` error messages me se `nvapi-…` / `AIza…` / `Bearer …`
  redact kar diya jata hai.

---

## 6. Troubleshooting

| Symptom | Kya karein |
| --- | --- |
| `activeProvider: null` | Koi key nahi mili. `.env` me key daalo, server restart karo. |
| Chat me `source: "fallback"` | Teeno providers fail ho gaye. `/api/ai/status` ka `lastError` dekho. |
| `nvidia 401` | Key galat/expired. build.nvidia.com pe nayi key banao. |
| `nvidia 404` | Model naam galat hai ya retire ho gaya. `node scripts/nvidia-models.mjs` chalao. |
| `nvidia 410` ("Gone") | Model EOL — e.g. `meta/llama-3.3-70b-instruct` 2026-08-26 ko retire hua. `node scripts/nvidia-models.mjs` se live model chuno, `NVIDIA_MODEL` update karo + redeploy. |
| `nvidia 429` | Free tier rate limit. Gemini key daalo backup ke liye — automatic switch ho jayega. |
| `nvidia 400` (JSON mode) | Handle ho gaya: bina JSON mode ke retry hota hai. |
| `gemini 503` ("high demand") | Free-tier pe temporary load spike — kuch minute me thik hota hai; tab tak chain ka agla provider jawab deta hai. |
| Bot purana/galat current-affairs jawab de raha hai | `lastSuccessProvider` dekho: `"freeai"` matlab chhota model jawab de raha (qwen7b hallucinate karta hai) — order me gemini aage karo. `"gemini"` pe bhi galat ho to check karo `GEMINI_ENABLE_SEARCH` false to nahi. |
