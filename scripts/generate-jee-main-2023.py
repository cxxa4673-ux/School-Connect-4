#!/usr/bin/env python3
"""Convert the complete JEE Main 2023 source corpus into shift-wise JSON.

The source corpus is intentionally kept outside this application repository. By
 default this script reads /tmp/qbank/data/questions/jee-main/2023, which is the
verified checkout restored for this task. Use --source-root to point at another
checkout with the same JSON shape.

The converter is deliberately conservative about answer keys and images:
- option indices are derived only from a source A-D key, an unambiguous option
  number/letter in the source explanation, or an unambiguous option match;
- numerical answers remain in correctAnswer and get a null correctOptionIndex;
- source image references are retained for audit, but imageUrl stays null until
  the corresponding file has actually been uploaded to the approved Google
  Drive folder.
"""

from __future__ import annotations

import argparse
import html
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

DEFAULT_SOURCE = Path("/tmp/qbank/data/questions/jee-main/2023")
DEFAULT_OUTPUT = Path("data/question-banks/jee-pyq-full-2023")
DRIVE_FOLDER_URL = "https://drive.google.com/drive/folders/1euhXlfZCHM-hU3Hn3cN73GaaiYrNXsyQ"
SUBJECT_ORDER = {"physics": 0, "chemistry": 1, "mathematics": 2}
SUBJECT_LABELS = {"physics": "Physics", "chemistry": "Chemistry", "mathematics": "Mathematics"}
MONTHS = {
    "january": "jan",
    "february": "feb",
    "march": "mar",
    "april": "apr",
    "may": "may",
    "june": "jun",
    "july": "jul",
    "august": "aug",
    "september": "sep",
    "october": "oct",
    "november": "nov",
    "december": "dec",
}


class VisibleTextParser(HTMLParser):
    """Convert source HTML into readable text without exposing style/script text."""

    BLOCK_TAGS = {
        "address", "article", "aside", "blockquote", "br", "dd", "div", "dl",
        "dt", "figcaption", "figure", "footer", "h1", "h2", "h3", "h4", "h5",
        "h6", "header", "li", "main", "nav", "ol", "p", "pre", "section",
        "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul",
    }
    SKIP_TAGS = {"script", "style", "noscript", "svg"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.skip_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag = tag.lower()
        if tag in self.SKIP_TAGS:
            self.skip_depth += 1
            return
        if self.skip_depth:
            return
        if tag in self.BLOCK_TAGS:
            self.parts.append("\n")
        if tag in {"td", "th"}:
            self.parts.append(" | ")

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag: str) -> None:
        tag = tag.lower()
        if tag in self.SKIP_TAGS:
            if self.skip_depth:
                self.skip_depth -= 1
            return
        if self.skip_depth:
            return
        if tag in self.BLOCK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if not self.skip_depth:
            self.parts.append(data)


def text_from_html(value: Any) -> str:
    if value is None:
        return ""
    raw = html.unescape(str(value)).replace("\xa0", " ")
    parser = VisibleTextParser()
    try:
        parser.feed(raw)
        parser.close()
        raw = "".join(parser.parts)
    except Exception:
        # Source records are HTML fragments, but a malformed fragment should not
        # prevent the remaining 2,159 verified records from being generated.
        raw = re.sub(r"<[^>]+>", " ", raw)
    raw = html.unescape(raw).replace("\xa0", " ")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in raw.splitlines()]
    out: list[str] = []
    for line in lines:
        if line or (out and out[-1]):
            out.append(line)
    return "\n".join(out).strip()


def extract_image_urls(value: Any) -> list[str]:
    if not value:
        return []
    raw = html.unescape(str(value))
    urls: list[str] = []
    for match in re.finditer(r"<img\b[^>]*?\bsrc\s*=\s*(['\"])(.*?)\1", raw, re.I | re.S):
        url = html.unescape(match.group(2)).strip()
        if url and url not in urls:
            urls.append(urljoin("https://cracku.in/", url))
    return urls


def option_values(raw_options: Any) -> list[str]:
    if isinstance(raw_options, dict):
        keys = [key for key in "ABCD" if key in raw_options]
        return [text_from_html(raw_options[key]) for key in keys]
    if isinstance(raw_options, list):
        return [text_from_html(value) for value in raw_options]
    return []


def option_image_urls(raw_options: Any) -> list[list[str]]:
    if isinstance(raw_options, dict):
        keys = [key for key in "ABCD" if key in raw_options]
        return [extract_image_urls(raw_options[key]) for key in keys]
    if isinstance(raw_options, list):
        return [extract_image_urls(value) for value in raw_options]
    return []


def canonical(value: str) -> str:
    """Normalize option mapping text enough to compare generated/source strings."""
    value = html.unescape(value).upper()
    value = value.replace("\\TEXT", "").replace("\\LEFT", "").replace("\\RIGHT", "")
    value = re.sub(r"\\[A-Z]+", "", value)
    return re.sub(r"[^A-Z0-9IVX]+", "", value)


def explanation_texts(question: dict[str, Any]) -> list[str]:
    values: list[str] = []
    for explanation in question.get("explanations") or []:
        if not isinstance(explanation, dict) or explanation.get("type") != "text":
            continue
        content = text_from_html(explanation.get("content"))
        if content:
            values.append(content)
    return values


def explicit_option_from_text(text: str) -> int | None:
    """Return an option index only when the explanation states it explicitly."""
    # Prefer a final-answer sentence over an earlier analysis sentence.
    patterns = [
        r"(?:the\s+)?correct\s+(?:answer|option)\s*(?:is|:)?\s*(?:option\s*)?(?:\(?([A-D])\)?|\(?([1-4])\)?)",
        r"(?:answer|option)\s*(?:is|:)?\s*(?:option\s*)?(?:\(?([A-D])\)?|\(?([1-4])\)?)\s*$",
    ]
    found: list[int] = []
    for pattern in patterns:
        for match in re.finditer(pattern, text, re.I | re.M):
            token = (match.group(1) or match.group(2) or "").upper()
            if token in "ABCD":
                found.append(ord(token) - ord("A"))
            elif token.isdigit() and 1 <= int(token) <= 4:
                found.append(int(token) - 1)
    return found[-1] if found else None


def mapping_from_text(text: str) -> dict[str, str] | None:
    # Handles both A -> III and A-III forms used by matching questions.
    matches = re.findall(r"\b([ABCD])\s*(?:→|➝|->|[-:])\s*(I{1,3}|IV|V)\b", text, re.I)
    mapping: dict[str, str] = {}
    for key, value in matches:
        mapping[key.upper()] = value.upper()
    return mapping if len(mapping) == 4 else None


def mapping_option_index(text: str, options: list[str]) -> int | None:
    expected = mapping_from_text(text)
    if not expected:
        return None
    for index, option in enumerate(options):
        candidate = mapping_from_text(option)
        if candidate == expected:
            return index
    return None


def answer_in_option(raw_answer: str, options: list[str]) -> int | None:
    """Match a numerical/symbolic source answer to exactly one displayed option."""
    answer = canonical(raw_answer)
    if not answer:
        return None
    matches: list[int] = []
    for index, option in enumerate(options):
        normalized = canonical(option)
        # A full answer token is safer than a substring such as 3 in 30.
        if normalized == answer or re.search(rf"(?<![A-Z0-9]){re.escape(answer)}(?![A-Z0-9])", normalized):
            matches.append(index)
    return matches[0] if len(matches) == 1 else None


def resolve_answer(question: dict[str, Any], options: list[str], texts: list[str]) -> tuple[int | None, str, str, list[str]]:
    raw = str(question.get("correct_answer") if question.get("correct_answer") is not None else "").strip()
    notes: list[str] = []
    source_type = str(question.get("questionType") or "").lower()
    source_index = ord(raw.upper()) - ord("A") if raw.upper() in "ABCD" else None
    if source_type in {"integer", "numerical", "numeric"}:
        return None, raw, "numerical-source-answer", [
            "Numerical-answer record; no A-D option index is applicable."
        ]

    explicit_indices: list[int] = []
    for explanation in texts:
        index = explicit_option_from_text(explanation)
        if index is not None:
            explicit_indices.append(index)
    mapping_indices: list[int] = []
    for explanation in texts:
        index = mapping_option_index(explanation, options)
        if index is not None:
            mapping_indices.append(index)

    derived = None
    if source_index is not None:
        derived = source_index
        if explicit_indices and explicit_indices[-1] != source_index:
            notes.append(
                f"Source key {raw} conflicts with the final explicit option "
                f"{chr(explicit_indices[-1] + 65)} in the source explanation."
            )
        status = "verified-source-key" if not notes else "source-key-conflict"
        return derived, raw, status, notes

    # Explanations are the only safe way to repair source records whose source
    # value is numeric/E even though the record has four displayed options.
    if len(options) == 4 and explicit_indices:
        derived = explicit_indices[-1]
        notes.append(f"Derived option {chr(derived + 65)} from the source explanation; raw source key was {raw!r}.")
        return derived, raw, "derived-from-explanation", notes
    if len(options) == 4 and mapping_indices:
        derived = mapping_indices[-1]
        notes.append(f"Derived option {chr(derived + 65)} by matching the source explanation's mapping; raw source key was {raw!r}.")
        return derived, raw, "derived-from-explanation", notes
    if len(options) == 4:
        derived = answer_in_option(raw, options)
        if derived is not None:
            notes.append(f"Matched source answer {raw!r} to option {chr(derived + 65)}.")
            return derived, raw, "derived-from-option-value", notes

    # Integer/numerical records intentionally keep the answer as text. A few
    # malformed upstream records are single-select with a numeric key; treating
    # them as numerical is more honest than fabricating an option index.
    if source_type in {"integer", "numerical", "numeric"}:
        notes.append("Numerical-answer record; no A-D option index is applicable.")
        return None, raw, "numerical-source-answer", notes
    if raw:
        notes.append("No unambiguous A-D option index was available in the source corpus.")
    return None, raw, "unresolved-answer-key", notes


def parse_shift(paper_title: str) -> tuple[str, str, str, int]:
    pattern = re.search(
        r"(\d{1,2})(?:st|nd|rd|th)\s+([A-Za-z]+).*?\b(Morning|Evening)\b",
        paper_title,
        re.I,
    )
    if not pattern:
        raise ValueError(f"Could not parse shift from paper title: {paper_title!r}")
    day = int(pattern.group(1))
    month_name = pattern.group(2).lower()
    session = pattern.group(3).lower()
    month_short = MONTHS.get(month_name, month_name[:3])
    shift = 1 if session == "morning" else 2
    shift_label = f"{month_name.capitalize()} {day}, 2023 Shift {shift}"
    filename = f"2023-{month_short}-{day:02d}-shift-{shift}.json"
    return filename, shift_label, session, day


def source_image_filename(
    shift_label: str,
    subject: str,
    question_number: int,
    source_url: str,
    image_number: int = 1,
) -> str:
    match = re.search(r"([A-Za-z]+)\s+(\d+),\s+2023\s+Shift\s+(\d+)", shift_label)
    if match:
        month, day, shift = match.groups()
        stem = f"2023-{month[:3]}{int(day):02d}-Shift{shift}"
    else:
        stem = "2023-Unknown"
    ext = Path(source_url.split("?", 1)[0]).suffix.lower()
    if ext not in {".png", ".jpg", ".jpeg", ".webp", ".gif"}:
        ext = ".png"
    figure = "" if image_number == 1 else f"-Fig{image_number}"
    return f"{stem}-{SUBJECT_LABELS.get(subject, subject.title())}-Q{question_number}{figure}{ext}"


def convert_question(
    question: dict[str, Any],
    shift_label: str,
    subject_number: int,
    drive_folder_url: str,
) -> tuple[dict[str, Any], dict[str, Any]]:
    subject = str(question.get("subject") or "unknown").lower()
    raw_options = question.get("options")
    options = option_values(raw_options)
    option_image_url_groups = option_image_urls(raw_options)
    option_source_images = [
        image_url
        for group in option_image_url_groups
        for image_url in group
    ]
    for index, option in enumerate(options):
        if not option and index < len(option_image_url_groups) and option_image_url_groups[index]:
            options[index] = "[Image option]"
    texts = explanation_texts(question)
    correct_index, raw_answer, answer_status, answer_notes = resolve_answer(question, options, texts)
    question_image_urls = extract_image_urls(question.get("question_text"))
    explanation_image_urls: list[str] = []
    for explanation in question.get("explanations") or []:
        if isinstance(explanation, dict):
            for image_url in extract_image_urls(explanation.get("content")):
                if image_url not in explanation_image_urls:
                    explanation_image_urls.append(image_url)
    prompt_image_urls = question_image_urls + [
        image_url for image_url in option_source_images if image_url not in question_image_urls
    ]
    image_urls = prompt_image_urls + [
        image_url for image_url in explanation_image_urls if image_url not in prompt_image_urls
    ]

    output: dict[str, Any] = {
        "questionText": text_from_html(question.get("question_text")),
        "options": options,
        "correctOptionIndex": correct_index,
        "correctAnswer": raw_answer,
        "examType": "JEE Main",
        "subject": SUBJECT_LABELS.get(subject, subject.title()),
        "chapter": question.get("chapter") or "Uncategorized",
        "topic": question.get("topic") or "Uncategorized",
        "year": 2023,
        "shiftOrSet": shift_label,
        "difficulty": question.get("difficulty") or "medium",
        "explanation": texts[0] if texts else "",
        "questionType": "multiple_correct" if str(question.get("questionType")).lower() == "mcqm" else ("single_correct" if correct_index is not None else "numerical"),
        "sourceId": question.get("id"),
        "answerVerificationStatus": answer_status,
    }
    if answer_notes:
        output["verificationNotes"] = answer_notes
    if option_source_images:
        output["optionImageUrls"] = option_image_url_groups
    if not output["questionText"]:
        output.setdefault("verificationNotes", []).append(
            "Source question_text is empty or image-only; the source figure is retained in sourceImageUrls."
        )
    if not texts:
        output.setdefault("verificationNotes", []).append(
            "No textual explanation was present in the source corpus."
        )
    if image_urls:
        # Deliberately null: the external source image has not been verified or
        # uploaded into Drive, so a Drive URL must not be fabricated.
        output["imageUrl"] = None
        output["sourceImageUrls"] = image_urls
        output["sourceQuestionImageUrls"] = question_image_urls
        output["sourceOptionImageUrls"] = option_source_images
        output["sourceExplanationImageUrls"] = explanation_image_urls
        output["imageVerificationStatus"] = "pending-drive-upload"
        output["imageAssetNames"] = [
            source_image_filename(shift_label, subject, subject_number, image_url, image_number)
            for image_number, image_url in enumerate(image_urls, start=1)
        ]
        output.setdefault("verificationNotes", []).append(
            f"Figure referenced by source; upload the asset to {drive_folder_url} before setting imageUrl."
        )

    audit = {
        "sourceId": question.get("id"),
        "sourceAnswer": raw_answer,
        "answerVerificationStatus": answer_status,
        "sourceImageUrls": image_urls,
        "sourceQuestionImageUrls": question_image_urls,
        "sourceOptionImageUrls": option_source_images,
        "sourceExplanationImageUrls": explanation_image_urls,
    }
    return output, audit


def load_source_files(source_root: Path) -> list[Path]:
    files = sorted(source_root.glob("*.json"))
    if len(files) != 24:
        raise RuntimeError(f"Expected 24 JEE Main 2023 shift files, found {len(files)} in {source_root}")
    return files


def convert(source_root: Path, output_root: Path) -> dict[str, Any]:
    source_files = load_source_files(source_root)
    output_root.mkdir(parents=True, exist_ok=True)
    # Keep the output directory deterministic when rerunning the converter.
    for old in output_root.glob("2023-*.json"):
        old.unlink()
    legacy_manifest = output_root / "manifest.json"
    if legacy_manifest.exists():
        legacy_manifest.unlink()

    manifest_files: list[dict[str, Any]] = []
    all_source_images: set[str] = set()
    question_source_images: set[str] = set()
    option_source_images_all: set[str] = set()
    explanation_source_images: set[str] = set()
    subject_counts: Counter[str] = Counter()
    answer_counts: Counter[str] = Counter()
    answer_conflicts: list[dict[str, Any]] = []
    image_question_count = 0
    total_questions = 0

    for source_file in source_files:
        records = json.loads(source_file.read_text(encoding="utf-8"))
        if not isinstance(records, list) or len(records) != 90:
            raise RuntimeError(f"Expected 90 records in {source_file}, found {len(records) if isinstance(records, list) else 'non-list'}")
        paper_title = str(records[0].get("paperTitle") or "")
        filename, shift_label, session, day = parse_shift(paper_title)
        records = sorted(
            enumerate(records),
            key=lambda pair: (SUBJECT_ORDER.get(str(pair[1].get("subject") or "").lower(), 99), pair[0]),
        )
        records = [record for _, record in records]

        output_records: list[dict[str, Any]] = []
        audit_records: list[dict[str, Any]] = []
        subject_seen: Counter[str] = Counter()
        for record in records:
            subject = str(record.get("subject") or "unknown").lower()
            subject_seen[subject] += 1
            question, audit = convert_question(record, shift_label, subject_seen[subject], DRIVE_FOLDER_URL)
            output_records.append(question)
            audit_records.append(audit)
            total_questions += 1
            subject_counts[subject] += 1
            answer_counts[question["answerVerificationStatus"]] += 1
            all_source_images.update(audit["sourceImageUrls"])
            question_source_images.update(audit["sourceQuestionImageUrls"])
            option_source_images_all.update(audit["sourceOptionImageUrls"])
            explanation_source_images.update(audit["sourceExplanationImageUrls"])
            if audit["sourceImageUrls"]:
                image_question_count += 1
            if audit["answerVerificationStatus"] == "source-key-conflict":
                answer_conflicts.append({"file": filename, **audit})

        # Strong invariant: exactly Physics -> Chemistry -> Mathematics.
        if [record["subject"] for record in output_records] != ["Physics"] * subject_seen["physics"] + ["Chemistry"] * subject_seen["chemistry"] + ["Mathematics"] * subject_seen["mathematics"]:
            raise RuntimeError(f"Subject ordering invariant failed for {source_file}")
        if sum(subject_seen.values()) != 90:
            raise RuntimeError(f"Question count invariant failed for {source_file}")

        (output_root / filename).write_text(json.dumps(output_records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        manifest_files.append({
            "file": filename,
            "sourceFile": source_file.name,
            "shiftOrSet": shift_label,
            "session": session,
            "questionCount": len(output_records),
            "subjectCounts": {SUBJECT_LABELS.get(key, key.title()): value for key, value in subject_seen.items()},
            "sourceImages": sum(1 for audit in audit_records if audit["sourceImageUrls"]),
        })

    manifest = {
        "generatedOn": date.today().isoformat(),
        "examType": "JEE Main",
        "year": 2023,
        "source": {
            "repository": "https://github.com/AnujKumarKushwaha795/question-bank-push",
            "sourceRoot": str(source_root),
            "note": "Converted from the restored 24-file 2023 source corpus; this is not a claim that the source is an official NTA export.",
        },
        "output": {
            "directory": str(output_root),
            "fileCount": len(manifest_files),
            "questionCount": total_questions,
            "subjectCounts": {SUBJECT_LABELS.get(key, key.title()): value for key, value in subject_counts.items()},
            "ordering": ["Physics", "Chemistry", "Mathematics"],
        },
        "answerVerification": {
            "counts": dict(answer_counts),
            "conflictCount": len(answer_conflicts),
            "conflicts": answer_conflicts,
            "policy": "No option index is invented. Numerical or unresolved source answers remain in correctAnswer with correctOptionIndex null.",
        },
        "images": {
            "driveFolder": DRIVE_FOLDER_URL,
            "uniqueSourceImageUrlCount": len(all_source_images),
            "uniqueQuestionImageUrlCount": len(question_source_images | option_source_images_all),
            "uniqueOptionImageUrlCount": len(option_source_images_all),
            "uniqueExplanationImageUrlCount": len(explanation_source_images),
            "questionCountWithSourceImages": image_question_count,
            "driveAssetsUploaded": 0,
            "policy": "imageUrl is null for source figures until the image is fetched, verified, uploaded to Drive, and its Drive view URL is known.",
        },
        "files": manifest_files,
    }
    manifest_path = output_root.parent / f"{output_root.name}-manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    readme = f"""# JEE Main 2023 shift-wise PYQs

Generated on {manifest['generatedOn']} from the restored 24-file source corpus.

- **24 files, 2,160 questions**; one JSON array per shift.
- Every file is ordered **Physics → Chemistry → Mathematics**.
- Output names follow `2023-<month>-<day>-shift-<1|2>.json`.
- `correctOptionIndex` is zero-based. Numeric answers are kept in `correctAnswer`; when the source does not provide an unambiguous A–D option, the index is `null` rather than fabricated.
- `../jee-pyq-full-2023-manifest.json` contains answer-key conflicts, image counts, source provenance, and the full file inventory.

## Images

The source corpus contains {{image_count}} unique image references across the question, option, and explanation HTML. The prompt/option portion contains {{prompt_image_count}} unique references; explanation HTML adds {{explanation_image_count}} unique references (some may overlap). No source image was successfully verified and uploaded during generation. For those questions, `imageUrl` is intentionally `null`, while `sourceImageUrls` and `imageAssetNames` preserve the audit trail. The approved Drive destination is:

{DRIVE_FOLDER_URL}

Do not replace `imageUrl` with a guessed or external URL. Set it only after the named asset has been uploaded and checked in that Drive folder.

## Source and verification note

The source checkout is `https://github.com/AnujKumarKushwaha795/question-bank-push`. It provides the complete shift corpus used here, but this generated dataset does not claim that repository is an official NTA publication. See `manifest.json` for all source-key conflicts and unresolved answers.
""".format(
        image_count=len(all_source_images),
        prompt_image_count=len(question_source_images | option_source_images_all),
        explanation_image_count=len(explanation_source_images),
    )
    (output_root / "README.md").write_text(readme, encoding="utf-8")
    return manifest


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--output-root", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    try:
        manifest = convert(args.source_root, args.output_root)
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    print(json.dumps({
        "files": manifest["output"]["fileCount"],
        "questions": manifest["output"]["questionCount"],
        "subjects": manifest["output"]["subjectCounts"],
        "answerVerification": manifest["answerVerification"]["counts"],
        "imageUrls": manifest["images"]["uniqueSourceImageUrlCount"],
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
