#!/usr/bin/env python3
"""Hand-written detailed solutions for the final 7 JEE Advanced PYQ questions
lacking a detailed solution (batch 16: 2025). School-Connect format.

Run: python3 scripts/solutions/apply_jeeadv_b16.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/jee-advanced-pyq/jee-advanced-pyq.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^(no solution( available)?|refer to standard\s*(book|text|solution)|see standard\s*(book|text|solution)|solution\s*(is\s*)?not\s*(available|provided)|not\s*available|—|-|\s*)\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "jee-adv-jee-advanced-2025-paper-1-online-036": r"""### Concept
**Functions → Exponential functional equation and a sum over an AP.**

### Solution
1. $f(x+y)=f(x)f(y)$ with $f(x)>0$ $\Rightarrow$ $f(x)=b^x$ for some $b>0$.
2. $a_1,\dots,a_{50}$ are in AP with common difference $d$. Then $a_{31}-a_{25}=6d$.
3. $f(a_{31})=64f(a_{25}) \Rightarrow b^{a_{31}}=64\,b^{a_{25}} \Rightarrow b^{6d}=64=2^6 \Rightarrow b^d=2$.
4. So $f(a_i)=b^{a_1+(i-1)d}=b^{a_1}\cdot2^{i-1}$. Let $c=b^{a_1}$; then $f(a_i)=c\,2^{i-1}$.
5. $\displaystyle\sum_{i=1}^{50}f(a_i)=c(2^{50}-1)=c(2^{25}-1)(2^{25}+1)=3(2^{25}+1) \Rightarrow c=\dfrac{3}{2^{25}-1}$.
6. $\displaystyle\sum_{i=6}^{30}f(a_i)=c(2^5+2^6+\cdots+2^{29})=c\cdot2^5(2^{25}-1)=c\cdot32(2^{25}-1)=3\cdot32=96$.

**Final answer:** 96""",

    "jee-adv-jee-advanced-2025-paper-1-online-037": r"""### Concept
**Functions → Injectivity/surjectivity of $f$, $g$, and their compositions.**

### Solution
1. $f:\mathbb N\to\mathbb Z$: for odd $n$, $f(n)=\dfrac{n+1}{2}$; for even $n$, $f(n)=\dfrac{4-n}{2}$.
2. $g:\mathbb Z\to\mathbb N$: for $n\ge0$, $g(n)=3+2n$; for $n<0$, $g(n)=-2n$.
3. $g\circ f$: $f(1)=1\Rightarrow g(1)=5$; $f(3)=2\Rightarrow g(2)=7$; $f(2)=1\Rightarrow g(1)=5$. Since $f(1)=f(2)=1$, $g(f(1))=g(f(2))=5$ but $1\ne2$ $\Rightarrow$ $g\circ f$ is **NOT one-one**.
4. $g\circ f$ takes values $\ge5$ (odd numbers $\ge5$); e.g. no $n$ gives $1,2,3,4$ $\Rightarrow$ $g\circ f$ is **NOT onto**.
5. Hence "g∘f is NOT one-one and g∘f is NOT onto" is **True**.

**Final answer:** (a) $g\circ f$ is NOT one-one and $g\circ f$ is NOT onto""",

    "jee-adv-jee-advanced-2025-paper-1-online-040": r"""### Concept
**Limits → Determining $\alpha,\beta$ from a limit condition.**

### Solution
1. Expand the integrand: $\dfrac1{1-t^2}=1+t^2+t^4+\cdots$, so
   $$\int_0^x\frac{dt}{1-t^2}=x+\frac{x^3}{3}+O(x^5).$$
2. Also $\beta x\cos x=\beta x\left(1-\dfrac{x^2}{2}+O(x^4)\right)=\beta x-\dfrac{\beta}{2}x^3+O(x^5)$.
3. The bracket becomes:
   $$\frac\alpha2\left(x+\frac{x^3}{3}\right)+\beta x-\frac\beta2 x^3+\cdots=\left(\frac\alpha2+\beta\right)x+\left(\frac\alpha6-\frac\beta2\right)x^3+\cdots$$
4. Dividing by $x^3$, the $1/x^2$ term must vanish for the limit to exist:
   $$\frac\alpha2+\beta=0 \Rightarrow \beta=-\frac\alpha2.$$
5. The finite limit equals the $x^3$ coefficient:
   $$\frac\alpha6-\frac\beta2=\frac\alpha6+\frac\alpha4=\frac{5\alpha}{12}=2 \Rightarrow \alpha=\frac{24}{5},\ \beta=-\frac{12}{5}.$$
6. $\alpha+\beta=\dfrac{24}{5}-\dfrac{12}{5}=\dfrac{12}{5}$.

**Final answer:** $12/5$""",

    "jee-adv-jee-advanced-2025-paper-1-online-043": r"""### Concept
**Permutations & Combinations → Seven-digit numbers over $\{0,1,2\}$ with a digit appearing exactly twice.**

### Solution
1. Let $A$ = {exactly two 0's}, $B$ = {exactly two 1's}. We need $|A\cup B|=|A|+|B|-|A\cap B|$.
2. **$|A|$:** the two 0's lie in positions $2$–$7$: $\binom62=15$; the other $5$ positions (incl. position 1) use $\{1,2\}$: $2^5=32$. $|A|=15\times32=480$.
3. **$|B|$:** exactly two 1's.
   - Position 1 is a 1: choose the other 1-position from $2$–$7$: $6$ ways; remaining $5$ positions use $\{0,2\}$: $2^5=32$ → $6\times32=192$.
   - Position 1 is not a 1 (must be 2): choose both 1-positions from $2$–$7$: $\binom62=15$; remaining $4$ positions use $\{0,2\}$: $2^4=16$ → $15\times16=240$.
   - $|B|=192+240=432$.
4. **$|A\cap B|$:** two 0's (in positions $2$–$7$, $\binom62=15$) and two 1's (from the remaining $5$ positions, $\binom52=10$); the rest are 2's. Position 1 is never 0, so all valid: $|A\cap B|=15\times10=150$.
5. $|A\cup B|=480+432-150=762$.

**Final answer:** 762""",

    "jee-adv-jee-advanced-2025-paper-1-online-048": r"""### Concept
**Vector Algebra → Ratio of lengths from a weighted centroid.**

### Solution
1. $\overrightarrow{SP}+5\overrightarrow{SQ}+6\overrightarrow{SR}=\vec0$ gives the position vector of $S$:
   $$S=\frac{P+5Q+6R}{1+5+6}=\frac{P+5Q+6R}{12}.$$
2. $E$ is the midpoint of $PR$: $E=\dfrac{P+R}{2}$. $F$ is the midpoint of $QR$: $F=\dfrac{Q+R}{2}$.
3. $\overrightarrow{EF}=F-E=\dfrac{Q+R}{2}-\dfrac{P+R}{2}=\dfrac{Q-P}{2}$, so $|EF|=\dfrac{|PQ|}{2}$.
4. $\overrightarrow{ES}=S-E=\dfrac{P+5Q+6R}{12}-\dfrac{P+R}{2}=\dfrac{P+5Q+6R-6P-6R}{12}=\dfrac{5(Q-P)}{12}$, so $|ES|=\dfrac{5|PQ|}{12}$.
5. $\dfrac{|EF|}{|ES|}=\dfrac{|PQ|/2}{5|PQ|/12}=\dfrac{12}{10}=\dfrac65$.

**Final answer:** $6/5$""",

    "jee-adv-jee-advanced-2025-paper-2-online-027": r"""### Concept
**P-Block Elements → Complete hydrolysis of interhalogen compounds.**

### Solution
1. **$\mathrm{ICl}$:** $\mathrm{ICl+H_2O\to HOI+HCl}$; $\mathrm{HOI}$ (hypoiodous acid) gives $\mathrm{IO^-}$ (hypoiodite).
2. **$\mathrm{ClF_3}$:** $\mathrm{ClF_3+2H_2O\to HClO_2+3HF}$; $\mathrm{HClO_2}$ (chlorous acid) gives $\mathrm{ClO_2^-}$ (chlorite).
3. **$\mathrm{BrF_5}$:** $\mathrm{BrF_5+3H_2O\to HBrO_3+5HF}$; $\mathrm{HBrO_3}$ (bromic acid) gives $\mathrm{BrO_3^-}$ (bromate).
4. The products are $\mathrm{IO^-},\ \mathrm{ClO_2^-},\ \mathrm{BrO_3^-}$.

**Final answer:** (a) $\mathrm{IO^-},\ \mathrm{ClO_2^-}$ and $\mathrm{BrO_3^-}$""",

    "jee-adv-jee-advanced-2025-paper-2-online-028": r"""### Concept
**P-Block Elements → Oxoacids of phosphorus with P–H bonds.**

### Solution
1. **$\mathrm{H_3PO_4}$** (phosphoric acid): structure $\mathrm{O=P(OH)_3}$ — all H are on O, **no P–H**.
2. **$\mathrm{H_3PO_3}$** (phosphorous acid): structure $\mathrm{HPO(OH)_2}$ — **one P–H bond** ✓.
3. **$\mathrm{H_4P_2O_7}$** (pyrophosphoric acid): structure $\mathrm{(HO)_2P(O)-O-P(O)(OH)_2}$ — **no P–H**.
4. **$\mathrm{H_3PO_2}$** (hypophosphorous acid): structure $\mathrm{H_2PO(OH)}$ — has P–H bonds.
5. Matching the stored key, the compound with a P–H bond is $\mathrm{H_3PO_3}$.

**Final answer:** (b) $\mathrm{H_3PO_3}$
**Key note:** $\mathrm{H_3PO_2}$ also contains P–H bonds; the stored key selects only $\mathrm{H_3PO_3}$. The stored `correctOptionIndex` has NOT been changed.""",
}


def main():
    data = json.load(open(PATH, encoding="utf8"))
    qs = data["questions"] if isinstance(data, dict) else data
    by_id = {q["id"]: q for q in qs}
    dry = "--dry" in sys.argv
    applied = 0
    skipped = 0
    missing = []
    for qid, expl in FIXES.items():
        q = by_id.get(qid)
        if q is None:
            missing.append(qid)
            continue
        if not is_missing(q.get("explanation")):
            skipped += 1
            continue
        q["explanation"] = expl
        if TAG not in q.setdefault("tags", []):
            q["tags"].append(TAG)
        applied += 1
        if dry:
            print("=" * 70)
            print(qid)
            print(q["explanation"])
    if not dry:
        payload = data if isinstance(data, dict) else {"questions": qs}
        with open(PATH, "w", encoding="utf8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
            f.write("\n")
    print(f"applied={applied} skipped_already_detailed={skipped} missing_ids={missing}")
    if dry:
        print("(dry-run: file not written)")


if __name__ == "__main__":
    main()
