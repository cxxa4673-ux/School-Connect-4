# Question-bank solutions

Hand-written, step-by-step solutions for the shipped question banks live here so they can be reviewed
as plain text and re-applied deterministically.

- `neet_physics.py`, `neet_chemistry.py`, `neet_biology_bot.py`, `neet_biology_zoo.py` — `S = {questionId: markdown}`
  for all 144 NEET practice questions. The archive uses opaque IDs (`q-0001`–`q-0144`); applying solutions updates explanations only and does not add tags/metadata. Apply with `python3 scripts/solutions/apply_neet.py`.
- `jee_concepts.py` — one "Concept" paragraph per JEE Main chapter (68 chapters); `apply_jee.py` wraps every existing
  JEE derivation into the same format (`### Concept` → `### Solution` numbered steps → `**Final answer:**`).
  Apply with `python3 scripts/solutions/apply_jee.py` (idempotent: already-structured solutions are left untouched).

Format rendered by `src/components/study/SolutionPanel.tsx` (KaTeX `$…$` allowed):

```
### Concept
…
### Solution
1. …
**Final answer:** (b) …
### Why the other options are wrong
- (a) …
```
