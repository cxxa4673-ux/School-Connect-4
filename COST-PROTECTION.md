# Billing & Cost Protection Guide (`COST-PROTECTION.md`)

Prevent unexpected cloud or AI "bill shock" by combining **in-code rate limiters** (already active in this repository) with **hard provider spend caps**.

---

## 1. Built-In Application AI & API Quotas (Already Active in Code)

School-Connect enforces multi-layer server-side quotas across `/api/ai/*` and `/api/freeai/*`:

| Protection Layer | Default Cap | Env Override | Where Enforced |
|---|---|---|---|
| **Per-User Per-Minute AI Cap** | **10 calls / min** | `AI_USER_CALLS_PER_MIN=10` | `src/server/aiUserRateLimit.ts` + `server.ts` |
| **Per-User Per-Day AI Cap** | **100 calls / day** | `AI_USER_CALLS_PER_DAY=100` | `src/server/aiUserRateLimit.ts` + `server.ts` |
| **Per-User Daily Token Cap** | **50,000 tokens / day** | — | `server.ts` (`aiUserOverTokenCap`) |
| **Per-IP Burst Limiter** | **20 calls / min** | — | `server.ts` (`aiRateLimiter` + `aiIpOverBudget`) |
| **Server-Wide Daily AI Ceiling** | **5,000 calls / day** | — | `server.ts` (`aiServerOverBudget`) |
| **5-Minute Response Cache** | Deduplicates repeats | — | `server.ts` (`aiGuard`) |

> **Important for Serverless (Vercel):** Set `REDIS_URL` (e.g., Upstash Redis TCP `rediss://`) in Vercel Environment Variables so counters are shared atomically across all serverless function instances.

---

## 2. AI Provider Hard Monthly Limits ($10–$20 Cap)

### Google Gemini / Google Cloud (AI Studio)
1. Open [https://console.cloud.google.com/billing](https://console.cloud.google.com/billing).
2. Go to **Budgets & alerts → Create Budget**:
   - Set **Target amount**: `$15 / month` (or ₹1,200).
   - Set alert thresholds at **50%**, **80%**, and **100%** emailed to your admin inbox.
3. In **APIs & Services → Enabled APIs → Generative Language API → Quotas & System Limits**:
   - Lower **Requests per minute (RPM)** and **Requests per day (RPD)** to match your expected traffic so a leaked key cannot exceed your daily budget.

### OpenAI (if used)
1. Open [https://platform.openai.com/settings/organization/limits](https://platform.openai.com/settings/organization/limits).
2. Set **Monthly budget (Hard limit)** to **$15.00** and **Email notification threshold** to **$10.00**.
3. Disable auto-recharge on prepaid credit balances if you want a strict hard stop.

### Groq & NVIDIA NIM
1. **Groq Console** ([https://console.groq.com/settings/billing](https://console.groq.com/settings/billing)): Keep on Free/Developer tier or set a monthly spend limit of **$10–$20**.
2. **NVIDIA NIM**: Monitor API credits in [https://build.nvidia.com](https://build.nvidia.com) and rotate keys immediately if unexpected usage appears.

---

## 3. Vercel Spend Management

1. Open **Vercel Dashboard → Settings → Billing → Spend Management**.
2. Enable **Spend Management** and set a monthly **Spend Amount** (e.g., `$20` on Pro; Hobby already hard-caps at `$0` with usage pauses).
3. Enable notifications at **50%**, **75%**, and **100%** via Email/Webhook.
4. Keep `vercel.json` function limits bounded (`maxDuration: 60`, `memory: 1024`).

---

## 4. Supabase & Firebase Billing & Storage Alerts

### Supabase
1. Open **Supabase Dashboard → Organization → Billing → Cost Control**.
2. Keep **Spend Cap ON** (prevents automatic overage charges beyond your plan's included quota).
3. Set `STORAGE_BUCKET_LIMIT_MB=950` in Vercel env vars on the Free 1 GB plan so uploads fail gracefully before hitting storage overages.

### Firebase / Google Cloud (SMS Phone Auth & Storage)
1. In **Firebase Console → Usage and billing → Details & settings → Modify plan limit**, set a budget alert at **$10/month**.
2. In **Authentication → Settings → SMS region policy**, allow **ONLY India (+91)** (or your exact target country) and set daily SMS quota caps in Google Cloud Identity Platform to prevent SMS pumping fraud.
3. Enable **Firebase App Check** for Authentication and Storage.

---

## 5. Payment Gateway Fraud Rules (Razorpay / Stripe)

### Razorpay (Primary Gateway in School-Connect)
1. Open **Razorpay Dashboard → Settings → Webhooks & Risk/Shield**:
   - Always verify webhook & checkout signatures server-side (`RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` — never in `VITE_*`).
   - Enable **International Card Block** unless serving international buyers.
   - Set maximum per-transaction amount limits matching your highest course/book/seat-plan price.

### Stripe Radar (if Stripe is enabled)
1. Open **Stripe Dashboard → Radar → Rules**:
   - Enable **Block if CVC check fails** (`:cvc_check: = 'fail'`).
   - Enable **Request 3D Secure** when supported.
   - Block high-risk payments (`:risk_level: = 'highest'`) and velocity spikes (> 5 failed attempts per card/IP per hour).
