# AI Study Tools (provider chain)

Sidebar → **AI Tools** page ka main section. Student subject, level aur topic
chunta hai, tool choose karta hai (Explain, Quiz, Note Taker, Flashcards…), aur
jawab screen par neatly render hota hai.

## Setup

```env
FREEAI_API_KEY=sk-free-xxxxxxxxxxxxx
FREEAI_MODEL=qwen7b            # default
FREEAI_TIMEOUT_MS=45000        # optional: upstream deadline (tts/image/translate; study tools use AI_TIMEOUT_MS via the chain)
FREEAI_BASE_URL=https://api.free.ai   # optional: regional endpoint ya local mock
FREEAI_TTS_MODEL=kokoro        # optional: TTS model (account ke hisaab se alag ho sakta hai)
FREEAI_TTS_VOICE=default       # optional

# Study tools text chain par chalte hain (Groq -> NVIDIA -> Gemini -> free.ai):
# koi EK key kaafi hai, aur quota/network fail par automatic agla provider.
# AI_PROVIDER_ORDER=groq,nvidia,gemini,freeai   # default — likhne ki zaroorat nahi
```

Server restart karo. Key **sirf server** par hai (`.env`), browser me kabhi nahi
jati — `VITE_FREEAI_API_KEY` kabhi mat banana.

## Local testing (bina asli key ke)

```bash
node scripts/mock-freeai.mjs &            # chhota fake free.ai: chat + /v1/tts/
FREEAI_API_KEY=sk-test FREEAI_BASE_URL=http://127.0.0.1:8787 npm run dev
```

Mock do JSON shapes deta hai (quiz + flashcards), TTS me `FORCE_FAIL` (402 quota)
aur `SLOW` (8s stall, timeout dikhane ke liye) triggers hain — poora failure path
bina paise kharch kiye check ho jata hai.

## Kaise kaam karta hai

Kisi provider ke paas koi "study tools" endpoint nahi hai — isliye har study
tool ek **prompt template** hai jo standard provider chain ko bheja jata hai
(Groq → NVIDIA → Gemini → free.ai, `AI_PROVIDER_ORDER` se badal sakta hai). Pehle jo
jawab de, wahi; quota/network fail par automatic agla provider:

```
browser  →  POST /api/freeai/study  →  chain (groq → nvidia → gemini → freeai)  →  JSON / text  →  UI
             (keys yahin hain)            (pehla jawab jeetta hai)
```

(Raste ka naam `/api/freeai/study` purana hai — clients na tooten isliye rakha
hai. Andar ab sirf free.ai nahi, poori chain chalti hai.)

| File | Kaam |
| --- | --- |
| `src/server/freeaiStudy.ts` | Tool catalogue, prompt templates, chain call, JSON cleanup |
| `server.ts` → `POST /api/freeai/study` | Input validation, auth, rate limit, budget, error codes |
| `src/services/freeaiStudyService.ts` | Client wrapper (same-origin, Hinglish errors) |
| `src/lib/studyTools.ts` | UI ke liye tool list (server list se test se match hoti hai) |
| `src/lib/studyToolOptions.ts` | Subject/Level dropdown ke values — student ke data se |
| `src/components/ai/AIStudyTools.tsx` | Pura UI: tool picker, form, result, quiz, flashcards, history |

## Subject aur Level hardcoded nahi hain

Dropdown **us student ke hisaab se** banta hai:

- **Subject:** `profile.subjects` (onboarding me chuna) + syllabus chapters ke
  subjects + student ka khud add kiya hua
- **Level:** `profile.standardClass` → `profile.targetExam` → syllabus ke
  `standardClass` tags → student ka khud add kiya hua

Agar profile me kuch nahi hai to list **khali** rahegi (koi default
"Physics/Class 12" nahi) aur UI bolega "add karein". Student `+ Add new
subject…` / `+ Add new level…` se naya daal sakta hai — wo localStorage me
**per-account** save hota hai.

## Yaad rakhta hai

Student ki aakhri pasand (tool, language, number of questions) **per account**
yaad rakhi jati hai — page dobara khole to wahi tool chuna hota hai. Topic box
ke niche **"Try:" chips** hote hain jo student ke apne subject ke hisaab se
bante hain (hardcoded nahi).

## Tools

| Tool | Output |
| --- | --- |
| Explain | Rich text (LaTeX + markdown) |
| Note Taker | Structured notes |
| Summary | Short revision wrap-up |
| Flashcards | Flip cards → "Save all to my deck" (`addFlashcard`) |
| Quiz | Interactive MCQs — option dabao, sahi/galat + explanation, score |
| Step-by-Step Solve | Given → steps → answer → shortcut |
| Exam Questions | Practice set + answer key end me |
| Formula Sheet | Formula + symbols + units |
| Mnemonics | Hinglish tricks, stories |
| Explain Like I’m 5 | Simple analogy + real version |

Naya tool add karna: `STUDY_TASKS` (server) + `STUDY_TOOLS` (client) me ek entry.
Test fail hoga agar dono sync me nahi hain.

## Result ke saath milne wale actions

Copy · `.txt` download · Sunen (free.ai TTS) · Regenerate · Flashcards ko deck
me save · Recent history (last 6, per account, localStorage)

## Error handling

| Status | Matlab |
| --- | --- |
| 503 | server par koi AI key set nahi hai (koi EK key chahiye) |
| 429 | Rate limit / AI budget khatam — thodi der baad |
| 401 | Sign-in zaroori hai |
| 400 | Galat task id ya khali topic |
| 502 | kisi provider se jawab nahi mila — `detail` me asli wajah |
| 504 | budget khatam: bade question par provider time limit ke andar poora jawab nahi bana paya |

Chain ki wajah se kisi EK provider ka fail hona error nahi hai — request
automatically agle provider pe jati hai, aur response me `provider` batata hai
kisne jawab diya (`groq` / `gemini` / `nvidia` / `freeai`).

JSON tasks (quiz/flashcards) me agar model galat JSON de to **ek baar retry**
hota hai, phir bhi na bane to raw answer text ke roop me dikhaya jata hai —
kabhi blank screen nahi.

## Failures chhupaye nahi jate

Har failure ka **asli karan** screen par dikhta hai (`error — detail`), chahe
wo free.ai ka quota ho (`402 insufficient tokens`), galat model naam ho, key
missing ho, ya server unreachable ho. "Kuch galat ho gaya" type ke generic
message nahi hain.

- Server: har proxy upstream ka status + body (200 chars) `detail` me bhejta hai
  aur `console.warn` karta hai — `[freeai/tts] upstream failed: …`.
- Browser: har AI call par deadline hai (study 55s, TTS 100s, baaki 60s).
  TTS ka deadline alag hai kyunki lambi text ka voice clip banana chat se
  kai der zyada leta hai — server par uska apna `FREEAI_TTS_TIMEOUT_MS`
  (default 90s, text-length ke hisaab se scaled) budget hai. Network dead ho
  to "Server se connect nahi ho paya (fetch failed)", server slow ho to "Server
  ne 60 second me jawab nahi diya".
- Quiz me duplicate options hata diye jate hain aur answerIndex sahi copy par
  re-point hota hai; ek hi question do baar nahi poocha jata.

## Bade question (2026-09-18) — teen asli bugs

*"Mera AI tool bade question ke liye kaam nahi kar rha"* ke peeche teen alag
cheezein thi, aur teeno ek hi jagah fix hui hain — `src/lib/aiTimeBudget.ts`:

| Kya hota tha | Kyun | Ab |
| --- | --- | --- |
| Lamba answer beech me kat jata tha | har tool provider ka default **2048 output tokens** le raha tha; "complete notes" jo aadhe topic par ruk jaye, wo poora lagta hai | per-tool budget (`solve`/`notes`/`explain` 4096, `exam-questions`/`quiz` 5120), aur `truncated` flag UI tak — response me flag, screen par amber warning |
| Multi-part question ke aakhri parts model tak pahunchte hi nahi the | topic **1200 chars** par teen jagah clip ho raha tha (textarea, client request, prompt builder) | `STUDY_TOPIC_MAX_CHARS = 4000`, ek hi constant teeno jagah (`maxLength`, request, server sanitiser) |
| Bada question "chalta hi nahi" tha | koi overall time budget nahi tha: har provider ko poore `AI_TIMEOUT_MS` (45s) milte the, isliye serverless function (60s) beech me kill ho jata tha — student ko canned "try again", logs me kuch nahi | ek **absolute deadline** (browser 45s bhejta hai → chain usi ke andar providers try karta hai, `min(perCall, bacha hua time)`), aur budget khatam hone par **504 + asli sentence**, platform kill nahi |

Extra jo isi ke saath aaya:

- **`provider` field** ab UI me dikhta hai (`groq · llama-…`), pehle hamesha
  "free.ai" likha tha — chahe jawab kisi bhi provider ka ho.
- **Sampling per tool**: `solve` 0.15 (pehle 0.6 — same numerical har refresh par
  alag steps deta tha), `mnemonics`/`eli5` 0.7/0.6 (creative rehne do).
- **Load hone par honest progress**: "Jawab ban raha hai… 12s" aur 20s ke baad
  "bade sawal me time lagta hai" — pehle 45 second tak sirf shimmer dikhta tha,
  student dobara Generate dabata tha, aur wahi in-flight request abort ho jati
  thi (wajah #4: "kaam nahi kar raha").
- **JSON retry budget-aware**: quiz/flashcards ka retry tabhi hota hai jab 15s+
  bacha ho — warna pehla (usable) jawab text ke roop me dikhta hai.

Same deadline discipline **chat** (`CHAT_BUDGET_MS = 50s`) aur
`/api/ai/explain-question` (`EXPLAIN_BUDGET_MS = 45s`) par bhi lagayi gayi hai —
wahi failure wahan bhi tha, aur wahi user complaint ne wahan se shuru hui thi.

Verify: `npm test` (naye tests — `src/server/__tests__/studyBudgets.test.ts`,
`src/server/__tests__/aiProviderDeadline.test.ts`) aur live check:

```bash
node scripts/mock-freeai.mjs &
FREEAI_API_KEY=sk-test FREEAI_BASE_URL=http://127.0.0.1:8787 npm run dev
# ek 1600-char multi-part question bhejo — poora prompt upstream tak pahunchta hai,
# aur slow upstream par request budget ke andar 504 (hang nahi) deti hai
```
