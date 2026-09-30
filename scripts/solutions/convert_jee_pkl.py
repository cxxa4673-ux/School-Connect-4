#!/usr/bin/env python3
"""
Convert the MIT-licensed `jee_mains_pyqs_data_base` cache into JSON files that
`scripts/import-pyq-archive.mjs` can read.

Why this is a separate, run-it-yourself script
----------------------------------------------
The dataset (14 000+ JEE Main questions with chapter/topic tags, answer keys
AND worked solutions) does not live in the repo — it ships as a GitHub
*release asset*, and release assets are not reachable from every network.
Download it once on a machine that can, then run this.

    # 1. get the data (about 24 MB)
    pip install jee_data_base
    curl -L -o DataBaseChapters-v007.pkl \\
      https://github.com/HostServer001/jee_mains_pyqs_data_base/releases/download/v007/1762787474-DataBaseChapters-v007.pkl

    # 2. look before you leap — prints the shape and one sample question
    python3 scripts/solutions/convert_jee_pkl.py --pkl DataBaseChapters-v007.pkl --inspect

    # 3. convert: one JSON file per exam date + shift
    python3 scripts/solutions/convert_jee_pkl.py --pkl DataBaseChapters-v007.pkl --out /tmp/jee-archive

    # 4. into admin-ready upload files (one per shift) + a coverage report
    npm run import:pyq -- --source /tmp/jee-archive --out build/pyq-import --csv

Licence
-------
The dataset is MIT (github.com/HostServer001/jee_mains_pyqs_data_base). It was
itself reverse-engineered from a commercial question bank, so check that your
intended use is acceptable before publishing it to students — see
`docs/JEE_PYQ_INVENTORY.md` section 5.

Shape notes
-----------
The pickle is a dict of `Chapter` objects; each has `question_dict`, a dict of
`Question` objects carrying: question_id, exam, year, subject, chapter, topic,
paperTitle, examDate, difficulty, type, answer, question (HTML), options,
correct_options, explanation (HTML), isOutOfSyllabus, isBonus.

`paperTitle` is what makes shift-wise papers possible — it reads like
"JEE Main 2023 (Online) 31st January Morning Shift". Questions without one are
written to `_no-paper/` instead of being guessed into a shift they may not
belong to.
"""
from __future__ import annotations

import argparse
import json
import os
import pickle
import re
import sys
from collections import Counter, defaultdict

# --------------------------------------------------------------------------- stubs

class _Stub:
    """Stand-in for the dataset's classes, so the pickle loads without the
    package installed. Attributes land in __dict__ exactly as pickled."""
    def __init__(self, *_args, **_kwargs):
        pass


class _TolerantUnpickler(pickle.Unpickler):
    """Prefer the real `jee_data_base` classes; fall back to a stub for
    anything missing, so a schema bump cannot make the file unreadable."""

    def find_class(self, module, name):
        try:
            return super().find_class(module, name)
        except (ImportError, AttributeError):
            return type(name, (_Stub,), {})


def load_pickle(path: str):
    with open(path, "rb") as fh:
        return _TolerantUnpickler(fh).load()


# --------------------------------------------------------------------------- walk

def as_dict(obj):
    """Objects → their __dict__; dicts/lists pass through."""
    if isinstance(obj, dict):
        return obj
    if hasattr(obj, "__dict__"):
        return vars(obj)
    return None


def iter_questions(root):
    """Yield every question-like object in the cache, whatever nesting the
    release used: {chapter: Chapter{question_dict: {i: Question}}}."""
    seen = 0

    def looks_like_question(d):
        return isinstance(d, dict) and "question" in d and ("options" in d or "answer" in d)

    def walk(node, depth=0):
        nonlocal seen
        if depth > 6 or seen > 500_000:
            return
        d = as_dict(node)
        if d is None:
            if isinstance(node, (list, tuple)):
                for item in node:
                    walk(item, depth + 1)
            return
        if looks_like_question(d):
            seen += 1
            yield_list.append(d)
            return
        for value in d.values():
            walk(value, depth + 1)

    yield_list: list[dict] = []
    walk(root)
    return yield_list


# --------------------------------------------------------------------------- shape

MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december"


def paper_slug(paper_title: str, year) -> str:
    """"JEE Main 2023 (Online) 31st January Morning Shift" → 2023-31-january-morning."""
    t = (paper_title or "").strip().lower()
    day = re.search(r"\b(\d{1,2})(?:st|nd|rd|th)?\b(?=\s+(?:%s))" % MONTHS, t)
    month = re.search(r"\b(%s)\b" % MONTHS, t)
    if re.search(r"morning|shift\s*-?\s*1|slot\s*-?\s*1", t):
        shift = "morning"
    elif re.search(r"evening|afternoon|shift\s*-?\s*2|slot\s*-?\s*2", t):
        shift = "evening"
    else:
        shift = ""
    bits = [str(year or "")]
    if day:
        bits.append(day.group(1))
    if month:
        bits.append(month.group(1))
    if shift:
        bits.append(shift)
    slug = "-".join(b for b in bits if b)
    return re.sub(r"[^a-z0-9-]+", "-", slug).strip("-")


def option_text(option) -> str:
    if isinstance(option, dict):
        return str(option.get("content") or option.get("text") or "")
    return str(option or "")


def to_record(q: dict) -> dict:
    """One pickled Question → the flat record the JS importer understands."""
    options = [option_text(o) for o in (q.get("options") or [])]
    correct = q.get("correct_options") or []
    answer = q.get("answer")

    record = {
        "question_text": q.get("question", ""),
        "options": options,
        "explanation": q.get("explanation", ""),
        "subject": q.get("subject", ""),
        "chapter": q.get("chapter", ""),
        "topic": q.get("topic", ""),
        "difficulty": q.get("difficulty", ""),
        "year": q.get("year") or None,
        # The importer parses the shift out of this free-text title.
        "pyq_info": q.get("paperTitle", ""),
        "exam": q.get("exam") or "JEE Main",
        "source_id": q.get("question_id", ""),
    }

    exam_date = q.get("examDate")
    if exam_date:
        record["examDate"] = str(exam_date)

    qtype = str(q.get("type") or "").lower()
    if "numer" in qtype or "integer" in qtype or not options:
        record["question_type"] = "numerical"
        # Numerical answers are stored either on `answer` or as the single
        # correct option's text.
        if answer not in (None, ""):
            record["numerical_answer"] = answer
        elif correct and options:
            record["numerical_answer"] = options[correct[0]] if isinstance(correct[0], int) else correct[0]
    else:
        record["question_type"] = "single_correct"
        if correct:
            first = correct[0]
            # correct_options is a list of 0-based indices in this dataset.
            record["correct_option_index"] = first if isinstance(first, int) else None
            if record["correct_option_index"] is None:
                record["correct_answer"] = str(first)
        elif answer not in (None, ""):
            record["correct_answer"] = str(answer)

    if q.get("isBonus"):
        record.setdefault("tagList", []).append("Bonus")
    if q.get("isOutOfSyllabus"):
        record.setdefault("tagList", []).append("Out of syllabus")
    return record


# --------------------------------------------------------------------------- main

def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pkl", required=True, help="path to the DataBaseChapters-v00X.pkl cache")
    ap.add_argument("--out", default="", help="output directory (one JSON per paper)")
    ap.add_argument("--inspect", action="store_true", help="print the structure and a sample, write nothing")
    ap.add_argument("--year", type=int, default=0, help="only this year")
    args = ap.parse_args()

    if not os.path.exists(args.pkl):
        print(f"not found: {args.pkl}", file=sys.stderr)
        return 2

    print(f"loading {args.pkl} …")
    root = load_pickle(args.pkl)
    questions = iter_questions(root)
    if not questions:
        print("No question-like objects found. Run with --inspect and report the output.", file=sys.stderr)
        return 1
    print(f"found {len(questions)} questions")

    if args.year:
        questions = [q for q in questions if q.get("year") == args.year]
        print(f"{len(questions)} after --year {args.year}")

    with_paper = [q for q in questions if str(q.get("paperTitle") or "").strip()]
    years = Counter(q.get("year") for q in questions)
    print(f"with a paperTitle (so shift-wise): {len(with_paper)} / {len(questions)}")
    print("years: " + ", ".join(f"{y}:{n}" for y, n in sorted(years.items(), key=lambda kv: str(kv[0]))))

    if args.inspect:
        sample = questions[0]
        print("\nkeys on a question: " + ", ".join(sorted(sample.keys())))
        print("\nsample record:")
        print(json.dumps(to_record(sample), indent=2)[:2000])
        titles = Counter(str(q.get("paperTitle") or "—") for q in questions)
        print("\nmost common paper titles:")
        for title, n in titles.most_common(10):
            print(f"  {n:5d}  {title}")
        return 0

    if not args.out:
        print("--out <dir> is required (or use --inspect)", file=sys.stderr)
        return 2

    buckets: dict[str, list] = defaultdict(list)
    for q in questions:
        title = str(q.get("paperTitle") or "").strip()
        slug = paper_slug(title, q.get("year")) if title else ""
        buckets[slug or "_no-paper"].append(to_record(q))

    os.makedirs(args.out, exist_ok=True)
    for slug, records in sorted(buckets.items()):
        # `_no-paper` questions cannot be placed in a shift; keep them apart
        # rather than letting them contaminate a real paper.
        name = f"jee-main-{slug}.json" if slug != "_no-paper" else "_no-paper.json"
        with open(os.path.join(args.out, name), "w", encoding="utf-8") as fh:
            json.dump(records, fh, ensure_ascii=False, indent=1)

    placed = sum(len(v) for k, v in buckets.items() if k != "_no-paper")
    print(f"\nwrote {len(buckets)} file(s) to {args.out}")
    print(f"  placed in a dated shift : {placed}")
    print(f"  no paper title          : {len(buckets.get('_no-paper', []))}  → _no-paper.json")
    print("\nnext: npm run import:pyq -- --source %s --out build/pyq-import --csv" % args.out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
