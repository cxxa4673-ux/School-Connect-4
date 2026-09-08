# Brevo email setup using a FREE subdomain

> Target: `https://school-connect-4-bvtv.vercel.app`
> Problem: `.vercel.app` is NOT your domain, so Brevo cannot verify DNS records there.
> Solution: Use a **free subdomain** you control (e.g. `dynv6.net` / `dedyn.io`) so
> Brevo can authenticate it and you can use a branded subdomain without buying a domain.

---

## First: The very easy route (skip DNS/NS entirely)

If you only want email OTP to work now, you do **not** need to set up a domain
or custom DNS at all. Do this instead:

1. Brevo → Settings → Senders & IP → **Senders** → **Add a sender**.
2. Enter the **same email you used to sign up for Brevo** (must be a real inbox
   you can open, e.g. `xyz@gmail.com`).
3. Open that inbox, open Brevo's verification email, click the verification link.
4. Copy that exact address (e.g. `xyz@gmail.com`).
5. Set it as `EMAIL_FROM_EMAIL` in `.env` + Vercel.

For this project the verified sender is already set:

```env
EMAIL_PROVIDER=brevo
EMAIL_API_KEY=xkeysib-...
EMAIL_FROM_EMAIL=cxxa4673@gmail.com
EMAIL_FROM_NAME=School-Connect
```

> Do **not** enter `gmail.com` alone, `vercel.app`, or a weird mix like
> `gmail.comschool-connect-4-bvtv.vercel.app` as a domain. That cannot be
> authenticated.
>
> Without domain authentication, Brevo may rewrite the visible sender to
> `@brevosend.com`. That is expected; emails still send. Later, when you
> authenticate a real domain, the visible sender becomes your own domain.

---

## What is a subdomain?

A normal domain looks like this:

```
example.com
```

A subdomain is a **prefix** added to the left of a domain:

```
mail.example.com        ← subdomain "mail"
school.example.com      ← subdomain "school"
```

Your current site is already a subdomain:

```
school-connect-4-bvtv.vercel.app    ← subdomain under "vercel.app"
```

The problem: **`vercel.app` is owned by Vercel**, and you cannot add DNS
records there. That is why Brevo cannot verify it.

So we create a **different subdomain under a free DNS service** where you
control the records:

```
schoolconnect.dynv6.net   ← your free subdomain
mail.schoolconnect.dynv6.net   ← your branded subdomain for Brevo
```

You can add Brevo records (TXT / CNAME / DMARC) there, and Brevo can verify them.

---

## Step 1 — Create a free DNS subdomain

Recommended free providers that support **TXT / CNAME / MX / DMARC / DKIM**:

| Provider | Free subdomain example | Records supported | Notes |
|---|---|---|---|
| **dynv6.net** | `schoolconnect.dynv6.net` | A, CNAME, TXT, MX, NS | easiest web panel |
| **desec.io** | `schoolconnect.dedyn.io` | all record types | good, non-commercial |
| **freedns.afraid.org** | `schoolconnect.afraid.org` | TXT, CNAME, A, MX | community DNS; may be slower to verify |

### How to create the free subdomain (dynv6.net)

Recommended: **dynv6.net** — free, easy, and supports TXT/CNAME records needed
for Brevo.

1. Open https://dynv6.net
2. Create a free account (email + password).
3. Confirm your email.
4. In the dashboard, click **Create New Zone / New subdomain**.
5. Enter a short subdomain name, e.g. `schoolconnect`.
6. It becomes your free subdomain:
   ```
   schoolconnect.dynv6.net
   ```
7. Keep the dynv6 DNS dashboard open. You will paste Brevo records here.

Alternative free provider: **deSEC.io** → create e.g. `schoolconnect.dedyn.io`.
It also supports the record types Brevo needs.

> Do **not** use `gmail.com`, `yahoo.com`, etc. Brevo does not allow free mailbox
> domains as your sending domain. Also do **not** use `school-connect-4-bvtv.vercel.app`.

---

## Step 2 — In Brevo, choose the right provider

Brevo shows **"Choose your domain provider"**. If **`Other` is not visible**,
that usually means you are still on the **automatic** authentication flow. Do
this instead:

1. On the authentication screen, select:
   ```
   Authenticate the domain yourself
   ```
   (the **Manual** option)
2. In the provider dropdown:
   - Use **`Other`** if it appears.
   - If `Other` still does not appear, select **any provider** from the list
     (e.g. `Cloudflare`, `Namecheap`, `GoDaddy`, `Hostinger`). You are **not**
     logging in there; you just need Brevo to show the DNS records. The records
     are standard DNS records and are identical regardless of which provider you
     pick.
3. Then continue with sending domain and branded subdomain as below.

### If you only see a provider login screen

- This is the **automatic** flow. Click **Back** and choose
  **Authenticate the domain yourself** (Manual).
- Do **not** enter your dynv6 credentials into "Automatic" unless Brevo
  explicitly supports it — you do not need automatic DNS setup here.

### If selecting Cloudflare opened a Cloudflare window

- **Close that Cloudflare window.** Do NOT log in to Cloudflare — you do not
  need it. `school-connect-4-bvtv.vercel.app` is not on Cloudflare, and this
  setup is for your **free subdomain** (e.g. `dynv6.net`), not Cloudflare.
- Press **Back / Cancel** in Brevo and re-select the manual option
  (**Authenticate the domain yourself**).
- On the manual screen, pick **any** provider from the list (you will not be
  asked to log in this time) just to see the DNS records. Add those records in
  your free DNS provider (dynv6/deSEC) instead.

---

### If Brevo asks you to add NS records instead of TXT/CNAME

Some Brevo flows will ask for **2 NS records**. That is normal if you chose a
DNS-delegation style setup. Copy both NS record **names** and **values** from
Brevo into dynv6 (or your free DNS provider) as `NS` records on your free
subdomain, then click **Verify records**.

> Do **not** copy these records into Vercel or into `.vercel.app`. That domain is
> owned by Vercel and cannot host your DNS records.

If NS delegation is too complicated, close that wizard and use the **very easy
route** above (add a sender from your Brevo account email), or choose the
manual TXT/CNAME records route that follows.

---

## Step 3 — Add Brevo DNS records to dynv6

Brevo will show several records. Add each one into dynv6's DNS dashboard as described.

### a) Brevo code (proves you own the domain)

| Type | Hostname | Value |
|---|---|---|
| `TXT` | `schoolconnect.dynv6.net` | `brevo-code:...` (copy from Brevo) |

### b) DKIM record(s)

Copy exactly which records Brevo shows. Usually one of these patterns:

**Pattern 1 (CNAME):**

| Type | Hostname | Value |
|---|---|---|
| `CNAME` | `brevo1._domainkey.schoolconnect.dynv6.net` | `b1.<domain>.dkim.brevo.com` |
| `CNAME` | `brevo2._domainkey.schoolconnect.dynv6.net` | `b2.<domain>.dkim.brevo.com` |

**Pattern 2 (TXT):**

| Type | Hostname | Value |
|---|---|---|
| `TXT` | `mail._domainkey.schoolconnect.dynv6.net` | `v=DKIM1; ...` |

> If you use automatic auth, Brevo may also give `brevo1`/`brevo2` CNAME records.
> Copy the exact host + value from Brevo, not from this example.

### c) DMARC record

| Type | Hostname | Value |
|---|---|---|
| `TXT` | `_dmarc.schoolconnect.dynv6.net` | `v=DMARC1; p=none; rua=mailto:...` |

---

## Step 4 — Back in Brevo

1. Click **Verify** / **Recheck**.
2. DNS verification can take **a few minutes up to ~48 hours**.
3. Once verified, the domain shows as **authenticated**.
4. Create/add sender:
   ```
   noreply@schoolconnect.dynv6.net
   ```
   On an authenticated domain, Brevo usually does not require individual sender
   verification (but follow whatever Brevo asks).

---

## Step 5 — Update app config

In `.env` (local) and **Vercel Environment Variables** (production):

```env
EMAIL_PROVIDER=brevo
EMAIL_API_KEY=xkeysib-...
EMAIL_FROM_EMAIL=noreply@schoolconnect.dynv6.net
EMAIL_FROM_NAME=School-Connect

SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=b7f2b7001@smtp-brevo.com
SMTP_PASS=xsmtpsib-...
```

Do **not** set:

```env
EMAIL_FROM_EMAIL=no-reply@school-connect-4-bvtv.vercel.app
EMAIL_FROM_EMAIL=b7f2b7001@smtp-brevo.com
```

---

## Step 6 — Deploy / redeploy

1. Vercel → Settings → Environment Variables → update `EMAIL_FROM_EMAIL`.
2. Redeploy latest deployment.
3. Send a test email and check the inbox (also check spam).

---

## If dynv6 does not work

Try **deSEC.io**:

1. Create an account at https://desec.io.
2. Create a subdomain like `schoolconnect.dedyn.io`.
3. Use **`Other`** in Brevo.
4. Add the same Brevo TXT / CNAME records in the deSEC DNS panel.

Free subdomains can have lower sender reputation than a paid domain. That is
acceptable for small usage and testing; when the project grows, buy a real
domain (e.g. `myschool.in`) and re-authenticate it in Brevo — the rest of the
app does not change.

---

## Quick checklist

- [ ] Free subdomain created (`schoolconnect.dynv6.net` or similar)
- [ ] Brevo provider set to **`Other`**
- [ ] Brevo code TXT added
- [ ] DKIM record(s) added
- [ ] DMARC record added
- [ ] Domain authenticated in Brevo
- [ ] `EMAIL_FROM_EMAIL` points to `noreply@<your-free-subdomain>`
- [ ] Vercel env vars updated + redeployed
- [ ] Test email received

---

## Status note — 2026-09-08

Unchanged by today's session (no email-provider work; OTP honesty re-verified
via the dev `devOtp` path instead). Research references used earlier: Brevo
free = 300 emails/day shared marketing+transactional; Supabase built-in mail =
2 msgs/hr project-wide; Resend sandbox restricted to own signup email.
