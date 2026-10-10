# Question-bank solutions

Hand-written, step-by-step solutions for the shipped JEE Main question bank live here so they can be reviewed
as plain text and re-applied deterministically. (The retired NEET practice set's solutions were removed with that set.)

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
