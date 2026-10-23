# Versioning & rollback — v1, v2, aur "agar kuch toot jaye"

Ek line me: **release = ek git tag.** Tag ek frozen point hai — branch ki tarah
aage nahi badhta. Rollback = us tag ka code chalana. Aapko kuch yaad rakhne ki
zaroorat nahi, sirf ek command.

---

## 1. Aaj ka setup

| Ref | Kya | Kab |
|---|---|---|
| **`v1.0.0`** | Aakhri `main` commit jo v2 line **se pehle** tha (`1c5c10c`) — QA sweep, teacher/institution classroom records, timetable, submissions, uploads | 2026-10-17 · **frozen** |
| `v2.0.0` | Demo school + ye versioning setup (PR #192) | 2026-10-22 · **frozen** |
| `v2.1.0` … `v2.1.5` | Demo seeding + classroom fixes, ek tag per merge | 2026-10-22 · **frozen** |
| **`v2.1.6`** | Demo school ab **browser me** banta hai (Supabase me kuch nahi) + `DELETE_DEMO_DATA.sql`; demo SC codes asli format me | 2026-10-22 · **frozen** |
| `main` | Aage v2.x hi chalega (abhi `6ed9eec`) | live |

Non-release tags bhi hain (`class1-5-2026-books`, `jee-images-run-1..4`) — wo
content snapshots hain, deploy points nahi.

Release naming (simple semver):

| Tag | Kab |
|---|---|
| `v2.1.0`, `v2.2.0` | naya feature set merge |
| `v2.1.1`, `v2.1.2`, … | sirf bug fixes / doc updates |
| bada breaking release | `v3.0.0` (abhi tak nahi hua) |

---

## 2. Hosting delete hone se code rahega? — **Haan**

Code ka asli ghar **GitHub** hai, hosting nahi. Vercel/host par jo deployment hai
wo sirf ek copy hai. Aapke paas 4 jagah copy rehti hai:

1. **git tag** — `v1.0.0` abhi origin par push ho chuka hai (permanent, `git tag -l` me dikhega).
2. **GitHub → Releases / Tags** — tag ka "Download ZIP" / "Source code (tar.gz)".
3. **Aapka local clone** — `git fetch --tags` ke baad `git checkout v1.0.0`.
4. **Har developer/laptop** jo repo clone kare.

Hosting se deployment delete karna = sirf us **running copy** ka jaana. Code,
build config, SQL — sab git me hai. `npm install && npm run build` karke wapas
deploy ho jayega (env vars alag se, neeche §6).

> Ek cheez hosting par hi rehti hai: **environment variables** (Supabase keys,
> B2 keys, `PLATFORM_ADMIN_EMAILS`). Wo git me nahi hote (jaan-boojh kar). Unki
> list `.env.example` me hai — deploy karne se pehle wo copy kar lena.

---

## 3. Rollback — 3 tarike (aasan se aasan)

| Kahan se | Kya karna | Kitna time |
|---|---|---|
| **Host (Vercel)** | Deployments → purani deployment → **Promote to Production** | ~10 sec |
| **Git** | `git checkout v1.0.0` → `npm install` → `npm run build` → deploy | ~2 min |
| **Partial** | Sirf ek file purani karni ho: `git checkout v1.0.0 -- path/to/file.ts` | instant |

Rollback ke baad verify: app khulta hai, login hota hai, dashboard par aapka data
dikhta hai. Bas.

### v1 par fix karna ho to

```bash
git switch -c hotfix/v1 v1.0.0     # v1 se nayi branch
# … fix …
git commit -am "fix: …"
git push -u origin hotfix/v1       # PR → merge → naya tag v1.0.1
```

`main` ko chhune ki zaroorat nahi; `main` apni jagah v2 par chalta rahega.

---

## 4. Database — isliye migrations **additive** hain

Rollback ka aadha sach yahan hai: **code purana ho jata hai, database nahi.**
Agar v2 ki migration ne koi table/column drop kiya, to v1 ka code boot hoga aur
har query fail hogi — database wapas nahi jata.

Isliye repo ka rule (ab **code me enforced**): `v2` may ADD, never SUBTRACT.

- Rule likha hua: `CLAUDE.md` → **"Schema compatibility (v1 must keep working)"** —
  har AI agent usi ko padhta hai.
- Rule check hota hai: `npm run check:additive` (aur `npm run check:schema` ka
  aakhri step), plus `src/lib/__tests__/additiveMigrations.test.ts`.
- Purani exceptions: `scripts/additive-sql-baseline.json` — har entry ke saath
  likha hai kyun safe hai; list sirf chhoti ho sakti hai (ratchet).

Practically: demo school wali migration sirf **2 naye tables + 2 naye nullable
columns** add karti hai. v2 lagane ke baad bhi v1 chalta rahega.

### Ek hi rollback rule

- **v2 ke baad v1 par jaana:** normal — schema ne kuch chhina nahi.
- **v1 par jaane se pehle:** agar demo data load kiya hua hai to pehle
  **"Remove demo data"** dabao (ya seed cleanup chalao). Demo rows kuch tables me
  world-readable hain; v1 ka purana code unhe list/directory me dikha sakta hai.
- **Destructive migration (agar kabhi zaroori ho):** usse `v1` retire hone ke baad
  hi bhejo, alag reviewed migration me. Jab tak `v1` zinda hai — nahi.

---

## 5. Naya tag kab aur kaise banega

Main har bade milestone par tag push karunga (aapko kuch nahi karna):

```bash
git tag -a v2.0.0 <commit> -m "v2.0.0 — demo school"
git push origin refs/tags/v2.0.0
gh release create v2.0.0 --title "v2.0.0 — demo school" --notes "…"   # + ZIP archive
```

Aap khud karna chaho to bas wahi do commands — par zaroorat nahi, main kar dunga.

---

## 6. Deploy ke waqt kya chahiye (rollback ke liye bhi)

| Variable | Kiske liye |
|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | real auth + data (browser) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | server routes (kabhi client me nahi) |
| `GEMINI_API_KEY` | AI tools (server-only) |
| `PLATFORM_ADMIN_EMAILS` | admin console |
| `DEMO_ACCESS_EMAILS` *(naya, v2)* | demo school access — na ho to feature invisible |
| B2 / storage keys | book + material uploads (optional) |

`v1.0.0` ko `DEMO_ACCESS_EMAILS` ki zaroorat nahi — wo variable uske code me hai
hi nahi, isliye extra env se kuch nahi bigadta.

---

## 7. Cheat sheet

```bash
git tag -l                         # kaunse version hain
git show v1.0.0 --stat             # us tag me kya hai
git checkout v1.0.0                # v1 par jao (detached HEAD — normal)
git switch -                     # wapas jahan the
git switch -c hotfix/v1 v1.0.0     # v1 se fix branch
npm run check:additive             # "kya main v1 tod raha hoon?" ka jawab
```
