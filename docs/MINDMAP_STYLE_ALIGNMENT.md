# Mind Map — "aisa hona chahiye" (real maps vs our website) + jo abhi badla

> Source of truth for the target look: **108 asli JEE mind-map PDFs padhne ke baad**
> (`data/reference/esaral-jee-mindmap-catalog.json`, notes: `docs/JEE_MINDMAP_CHAPTER_READING.md`).
> Ye doc batata hai ki asli chapter map kaisa hota hai, hamari app me kya tha, aur is
> step me kya badla — code ke saath.

---

## 1. Asli mind map kaisa hota hai (108 maps se nikala anatomy)

| Cheez | Asli printed map me |
| --- | --- |
| Branches | **6–12 first-level** branches, har branch = chapter ka ek poora topic (definition, law, graph, reaction type) |
| Density | Har branch me **3–6 chips**, chips me exact statement/formula — "Introduction"/"Basics" jaise filler kabhi nahi |
| Formula | Branch ke neeche hi **exact formula + uski condition** likha hota hai (`β = λD/d`, `η = 1 − T₂/T₁`, `I = I_cm + Md²`) — derivation nahi |
| Special branch | Ek branch **special cases / limiting cases** ki, ek **exceptions & traps** ki |
| Graphs | Slope kya deta hai, area kya deta hai — wahi ek line me |
| Subject flavours | Physics/Maths = formula-first · Chemistry physical = formula + graph · inorganic = fact tables · organic = reagent + condition + effect (SN1/SN2) |
| Level | Zyada se zyada **3 level gehra** — uske baad chips, branches nahi |

## 2. Hamari website me kya tha → ab kya hai

| # | Pehle (before) | Ab (after) |
| --- | --- | --- |
| 1 | AI prompt: "5–8 branches, at most 3 children", max 8 top branches. Map har baar **table-of-contents** jaisa patla banta tha | Prompt ab printed-poster shape maangta hai: **8–10 branches, 3–6 children, max 3 level**, do branches me **exact formula `note` me**, ek special-cases branch, ek traps branch, filler labels banned |
| 2 | Model formula bhejta to server usko **drop** kar deta tha (`label`/`children` hi padhta tha) | Server `note` / `formula` / `detail` kuch bhi aaye — sab normalise hoke node ke `note` me aata hai (160 chars) |
| 3 | Canvas label ko **34 characters par kaat deta tha** (`Semicircular ring 2R/π, disc 4R/3π…`) | Label ab **word-wrap hoke 2 lines** me poora dikhta hai; overflow par hi ellipsis |
| 4 | Node ka `note` sirf editor panel me dikhta tha | Canvas par label ke neeche **chhota italic formula/exception line** — printed map ka chip look; chip ki height/width usi hisaab se badhti hai |
| 5 | Offline starter = generic prompts ("Key ideas", "add detail") | Starter = printed-map anatomy: *Definitions & scope → Formulae & conditions → Graphs & derivations → Special cases → Exceptions & traps → Numerical patterns*, subject ke hisaab se wording (Maths: *Theorems & methods*, Chemistry: *Reactions & reagents*) + honest "Fill in:" notes |
| 6 | Outline copy me sirf labels jaate the | Outline copy me **note bhi** (`- Carnot efficiency  (eta = 1 - T2/T1)`) |
| 7 | — | Editorial maps (39 bundled chapters) ka faayda: unke lambe formula labels jo pehle 34 chars par kat jaate the, ab wrap hoke poore dikhte hain |

## 3. Code kahan badla

| File | Kya |
| --- | --- |
| `server.ts` (`/api/ai/study-content`) | Poster-shape prompt rules + `note`/`formula`/`detail` normalisation, top-level 8→10 branches, label 80→90 chars |
| `src/lib/mindMapLayout.ts` | Naya `wrapNodeLabel()` (word-wrap, max 2 lines, ellipsis overflow); `nodeSize(label, depth, note)` ab wrap + note ke hisaab se chip height badhata hai; `PlacedNode.note` layout tak pahunchta hai |
| `src/components/mindmap/MindMapView.tsx` | 2-line label `<tspan>` render + note ki italic line; `exportOutline` me note; export SVG me automatically same look |
| `src/services/aiService.ts` | `GeneratedMindNode.note?: string` |
| `src/lib/mindMapStarter.ts` | Naya printed-map scaffold + subject flavour |
| `src/lib/__tests__/mindMapStarter.test.ts` | Naye branch labels + subject-flavour assertions |
| `src/lib/__tests__/mindMapChipStyle.test.ts` | **Naya** — wrap, ellipsis, chip growth, clamp (root note ignore) tests |

## 4. Verify kaise karein

1. `npm test` → `mindMapStarter.test.ts` + `mindMapChipStyle.test.ts` pass hone chahiye.
   (Is sandbox me `node_modules` install nahi hai aur network band hai, isliye main yahan
   vitest chala nahi paya — logic alag se plain JS me chalake verify kiya gaya hai.)
2. App kholein → **Mind Maps** → koi bundled chapter (e.g. *System of Particles and Rotational Motion*) import karein:
   lambe formula labels ab 2 lines me dikhne chahiye.
3. **AI se naya map** banayein (e.g. "Wave Optics"): 8–10 branches, formula chips do jagah,
   traps branch — pehle se dense.
4. Outline copy karein: note bhi saath aayega.

## 5. Abhi bhi gap (honest)

* Bundled chapter records **39** hain, jabki padhe hue maps **108** — is liye sab topics par
  AI/map content abhi bhi patla ho sakta hai. Agla kaam: 108 padhe hue maps ko
  `data/study-content/<subject>.json` records me convert karna (schema same, `map` + `formulas` +
  `notes` + `mistakes` bharne hain) — repo cards, Study Hub, ready-made maps aur AI base-outline
  sab automatically use karne lagenge.
* Layout abhi bhi **radial canvas** hai (editing/zoom ke liye behtar); printed poster ka
  left-to-right band style nahi. Ye ek deliberate choice hai — chips ki density ab match karti hai.
