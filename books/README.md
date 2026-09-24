# School-Connect Book Studio

Print-ready books (A4 PDF) banane ka engine — bina kisi external tool ke.

```
python3 scripts/bookgen/bookgen.py <chapter.json> <out.pdf> [cover.jpg]
```

* `scripts/bookgen/bookgen.py` — typesetter: cover, contents, headings, paragraphs,
  bullets, activity/example/fact/warning boxes, tables, **vector diagrams**,
  exercises, answer key, page headers/footers, page numbers.
* `books/<class>/<subject>/<chapter>.json` — chapter ka content.
* `books/assets/` — cover art (JPEG). Diagram khud code se draw hote hain, isliye
  unke labels kabhi galat nahi ho sakte.
* Har build ke baad engine khud check karta hai: koi text page ke bahar gaya?
  do text lines overlap kar rahi hain? — warning print hoti hai.

## Chapter JSON — block reference

| Block | Field | Kaam |
| --- | --- | --- |
| `h1` / `h2` / `h3` | `text` | chapter heading / section / sub-section |
| `lead` | `text` | chapter ka intro paragraph (italic, bada) |
| `p` | `text` | normal paragraph |
| `bullets` | `items[]` | bullet list |
| `numbered` | `items[]` | numbered list |
| `box` | `kind`, `title`, `text`, `items[]`, `lines[[label, value]]` | `kind` = `activity` / `example` / `fact` / `warning` |
| `table` | `head[]`, `rows[][]`, `widths[]` | data table |
| `diagram` | `name`, `caption` | vector figure — `types_of_reactions`, `redox`, `energy_profiles`, `balancing_steps` |
| `pagebreak` | — | naya page |
| `exercise` | `title`, `items[]` | exercises (numbered) |
| `answers` | `title`, `items[]` | answer key (chhota font) |

`book` block me: `series`, `classLabel`, `subject`, `chapterNo`, `chapterTitle`,
`tagline`, `author`, `edition`.

## Naya diagram add karna

`bookgen.py` me `diagram_<name>(book, x, y, w)` likho, `DIAGRAMS` aur
`DIAGRAM_HEIGHTS` me register karo, aur JSON me `{"type":"diagram","name":"<name>"}`
use karo. Declared height se engine page-break pehle hi kar leta hai.
