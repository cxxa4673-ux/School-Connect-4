# 🎨 School-Connect — Complete UI Design Map

> A pixel-and-token-level design specification extracted from the **live codebase**.
> Hand this file to a UI/design AI (Figma AI, Uizard, Galileo, v0, etc.) to generate
> production-accurate screens. Every token, color, radius, and screen below is real —
> pulled from `src/`, not invented.

---

## 1. Product & Brand Identity

| Key | Value |
|---|---|
| Product | **School-Connect** — an all-in-one coaching / study companion |
| Audience | Students (JEE/NEET/Boards), Parents, Teachers, Institution Admins |
| Platform | Web app (React + Vite + Tailwind CSS v4), dark-first |
| Vibe | Modern ed-tech: deep slate surfaces, neon accents, glassy cards, soft glow |
| Icons | `lucide-react` (stroke 2px, rounded) |
| Illustration | Flat vector "student at desk" style for auth/empty screens |

---

## 2. Design Tokens

### 2.1 Color System (Tailwind, dark-first)
The app is **dark by default**: base background `#0f172a` (slate-900).

**Neutrals (surface scale, most-used → least):**
| Token | Hex | Use |
|---|---|---|
| `slate-900` | `#0f172a` | Page background |
| `slate-800` | `#1e293b` | Card / elevated surface |
| `slate-700` | `#334155` | Borders, inputs, secondary buttons |
| `slate-400` | `#94a3b8` | Muted / secondary text |
| `slate-200` | `#e2e8f0` | Primary text on dark |

**Accents (by frequency in code):**
| Token | Hex | Semantic use |
|---|---|---|
| `blue-600/500` | `#2563eb` / `#3b82f6` | **Primary action**, links, active nav |
| `emerald-500` | `#10b981` | **Success**, correct, growth |
| `amber-400/500` | `#fbbf24` / `#f59e0b` | **Warning**, streaks, highlights |
| `cyan-500` | `#06b6d4` | Secondary accent, info, chat glows |
| `indigo-500` | `#6366f1` | Brand gradient partner |
| `purple-500` | `#a855f7` | Brand / AI features, gradient head |
| `rose-500` | `#f43f5e` | **Danger**, incorrect, delete |

**Brand gradient:** `from-indigo-500 via-purple-500 to-pink-500` (used for hero/headers).

### 2.2 Typography
- Font: default sans (recommend **Inter / system-ui**). Weights 400/500/600/700/800.
- Scale: body `text-sm/base` (14–16px), section titles `text-lg/xl` bold, page titles `text-2xl/3xl` extrabold, stat numbers `text-3xl/4xl` bold.
- Labels: `text-xs` uppercase tracking-wide, `text-slate-400`.

### 2.3 Shape / Radius (by usage)
| Token | Px | Use |
|---|---|---|
| `rounded-lg` | 8 | Inputs, small buttons |
| `rounded-xl` | 12 | Buttons, medium cards, chips |
| `rounded-2xl` | 16 | **Primary cards / modals** |
| `rounded-full` | ∞ | Avatars, pills, badges, toggles |

### 2.4 Elevation / Shadows
`shadow-sm/md` for cards, `shadow-lg/xl/2xl` for modals & floating, colored glows like `shadow-blue-600/40`, `shadow-cyan-500/40` for CTA emphasis.

### 2.5 Spacing
4px Tailwind grid. Page gutter `p-4/6`, card padding `p-4/5/6`, gaps `gap-3/4/6`, section stacks `space-y-6`. Content width capped `max-w-7xl mx-auto`.

---

## 3. Global Layout (Shell)

```
┌──────────────────────────────────────────────┐
│ [Sidebar ▸ collapsible]  [ Topbar / Navbar ]  │
│   logo + role nav        avatar • theme • bell│
│                                               │
│   ┌────────────────────────────────────────┐  │
│   │        <main> max-w-7xl mx-auto        │  │
│   │            (active view)               │  │
│   └────────────────────────────────────────┘  │
└──────────────────────────────────────────────┘
```
- **Sidebar** (`components/layout/Sidebar.tsx`): left, collapsible to icon rail on tablet, hidden on mobile. Contains logo, role-filtered nav, profile card (opens profile modal).
- **Navbar** (`components/layout/Navbar.tsx`): top-right avatar → profile modal, notifications.
- Mobile: sidebar becomes overlay drawer; use `safe-area-pb/pt` for notches.
- Custom scrollbars (`custom-scrollbar`, thin 6px) and hidden carousels (`no-scrollbar`).

---

## 4. Screen Inventory (33 views) — grouped by role

### Core / Student
| View | File / Area | Purpose & Key UI |
|---|---|---|
| `dashboard` | `dashboard/StudentDashboard.tsx` | Greeting, stat tiles (score/streak/goals), today's goals checklist, weak-subject AI alert, performance trends chart, continue-learning cards |
| `study` | `study/` | Subject grid → chapter cards with progress |
| `revise` | `study/` | Revision queue / flashcards |
| `pyq` | `pyq/` | Previous-year questions, year/exam filter chips |
| `test-series` | `test-engine/` | Test catalog cards (title, subject, time, start CTA) |
| `cbt-engine` / `cbt-live` | `test-engine/` | Exam UI: question palette sidebar, timer, options, mark-for-review |
| `test-result` | `test-engine/` | Score ring, subject-wise bars, solutions accordion |
| `ncert` | `study/` | NCERT chapter reader |
| `syllabus` | `syllabus/` | Chapter checklist with progress bars (0% for new users) |
| `chat` / `doubt-chat` | `chat/DoubtChatSystem.tsx` | Conversation list + message thread; round avatars on desktop, none on mobile; media lightbox, voice bubbles |
| `history` | `history/` | Attempted-tests table |
| `bookmarks` | `bookmarks/` | Saved questions cards |
| `daily-goals` | `goals/` | Goal list + add form, streaks |
| `student-marketplace` | `marketplace/` | Notes marketplace cards (buy/sell) |

### Parent
| `parent-mirror` / `parent-reports` | `dashboard/ParentDashboard.tsx` | Child progress mirror, reports, AI assistant (uses real child's name) |
| `parent-link` | `chat/AddParentModal.tsx` | Link child by School-Connect ID |

### Teacher
| `teacher-portal` / `teacher-batches` | `dashboard/TeacherDashboard.tsx` | Batch overview, students |
| `teacher-create-question` / `teacher-create-test` | `admin/` | Question/test builder forms |
| `teacher-doubts` / `teacher-marketplace` | | Doubt queue, notes selling |

### Institution Admin
| `institution-portal` | `dashboard/InstitutionDashboard.tsx` | Stat tiles, enroll student form |
| `institution-batches` / `students` / `faculty` / `tests` / `settings` | | CRUD tables & forms |

### Static / Auth
| `tos`, `privacy` | | Legal text pages |
| Auth | `auth/LoginPage.tsx`, `auth/AuthForm.tsx`, `auth/OnboardingPage.tsx` | Login/signup/onboarding (see §6) |

---

## 5. Component Library (reusable patterns)

| Component | Spec |
|---|---|
| **Button (primary)** | `bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 py-2.5 font-semibold shadow-lg shadow-blue-600/30 active:scale-95` |
| **Button (secondary/ghost)** | `bg-slate-800 border border-slate-700 text-slate-200 rounded-xl hover:bg-slate-700` |
| **Button (danger)** | `bg-rose-600 …` |
| **Input** | `bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2.5 text-slate-200 placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent` |
| **Card** | `bg-slate-800/70 border border-slate-700/60 rounded-2xl p-5 backdrop-blur` + hover lift |
| **Stat tile** | icon chip (rounded-xl tinted bg) + `text-3xl` number + `text-xs` label |
| **Badge/Chip** | `rounded-full px-3 py-1 text-xs font-semibold` tinted (emerald/amber/rose/cyan) |
| **Modal** | centered `rounded-2xl bg-slate-800 shadow-2xl` over `bg-black/60 backdrop-blur`; animate `zoom-in/fade-in` |
| **Avatar** | `rounded-full` ring-2; sizes 8/10/12; hide in chat on mobile |
| **Progress bar** | `h-2 rounded-full bg-slate-700` + `bg-gradient-to-r from-indigo-500 to-cyan-400` fill |
| **Tabs / segmented** | pill row, active = `bg-blue-600 text-white` |
| **Table** | zebra `odd:bg-slate-800/40`, sticky header, `text-sm` |
| **Chat bubble** | own = `bg-blue-600 self-end`, other = `bg-slate-700 self-start`, `rounded-2xl` with tail corner |
| **Empty state** | centered icon (rounded-full tinted) + title + hint + CTA |

---

## 6. Auth — Dark Single-Card Login (the approved design)

Centred brand heading ("School-Connect" / "CBT & AI Academic Ecosystem") over one
dark slate card on the app background:
- **Social row: Google ONLY** ("Continue with Google", white button). No Apple/Facebook.
- `or` divider, then **Create Account / Sign In** toggle (active = blue-600).
- Create Account extras: **Independent / Institution** cards, **Your Role**
  pills (Student / Parent / Teacher), Full Name, exam select (students),
  institution name (institution entry).
- ONE **auto-detecting identifier field** ("Email or mobile number"): an `@`
  routes to the email+password flow (password + confirm on signup); a phone
  number hands over to the SMS OTP flow (`PhoneOtpForm`), which creates an
  account for unknown numbers. Local/demo deployments mint a demo-inbox code
  when no SMS provider is configured.
- Email sign-ups stay gated behind the 6-digit confirmation code (demo inbox
  chip shows the code in local mode). Sign In offers `Forgot password?`.
- Slate-based classes, so the light theme remap flips the card with the app.
- `?auth=standalone` still serves the older two-tab spec card.

**Onboarding** (`OnboardingPage.tsx`): after signup — collect display name, role, class/exam, (optional) institution; step wizard with progress dots.

---

## 7. Motion & Micro-interactions
- Duration 150–300ms, `ease-out`.
- Cards/modals: `animate-fadeIn` / `animate-scaleUp` (keyframes exist in `index.css`).
- Buttons: `active:scale-95`, hover brightness up.
- Live indicators: `animate-pulse` / `animate-ping`.
- Loaders: `animate-spin` rings.
- Respect `prefers-reduced-motion`.

---

## 8. States to Design (for every list/screen)
1. **Empty** (new user): friendly illustration + CTA, no fake data.
2. **Loading**: skeleton rows / spinner.
3. **Error**: rose toast + retry.
4. **Success**: emerald toast / confetti (canvas-confetti installed).

---

## 9. Do / Don't

**Do:** keep dark slate base; use one accent per semantic (blue action, emerald success, rose danger, amber warn); 16px radius for cards; glow shadows on CTAs; real data only.
**Don't:** use pure black/white; mix many accents in one card; use the watermarked stock illustration; show seeded demo data to real users.

---

*Source of truth: `src/index.css`, `src/components/**`, `src/lib/viewRoute.ts`.*

---

## 2026-09-08 addendum — copy/data honesty pass (branch `arena/01a0815d-school-connect-4`)

Earlier spec sections are unchanged. Today's UI-visible changes, all in the
same dark-slate visual language (no new tokens):

- Numbers that were painted on (roster %, attendance, percentiles, PYQ counts,
  '2025 Live', '15,000+ PYQs', 'Target 99.5+') now render from state or show
  '—'/honest empty states.
- New real-data surfaces: per-channel unread pills + sidebar Chat badge,
  teacher subject picker, PYQ exam filter, marketplace file/link field,
  link-decision busy/result states, current-password field on password change.
- Demo-only content (class directory, showcase roster/faculty, scripted chat
  replies) is gated by `isDemoUser` and labelled where visible.
