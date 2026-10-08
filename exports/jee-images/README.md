# JEE Main PYQ Images — Download Kit (2002–2025)

Ye kit aapki website (School-Connect) ke **JEE Main PYQ question bank** ki saari
**9,159 unique images** (9,271 references) download karta hai — year → shift →
question ke hisaab se organized — saath me har image ka **location tag**:

| Filename pattern | Matlab (image kahan thi) | Count |
|---|---|---|
| `question-<n>.png` | **Sawal (question text)** ki image | 2,055 |
| `option-a-<n>.png` … `option-d-<n>.png` | **Option A/B/C/D** ki image | 2,823 |
| `solution-<n>.png` | **Answer / explanation (solution)** ki image | 4,393 |
| `other-<field>-<n>.png` | Kisi aur field me mila ho | 0 (koi nahi mila) |

> Scanned: **15,221 questions** (Physics 5,094 + Chemistry 5,087 + Maths 5,040),
> jinme se **4,615 questions** me images hain. Sab images `cdn.examgoal.net`
> (ExamGOAL CDN) se aati hain.

## Output folder structure

```
JEE-Main-Images/
├── _index.csv                  <- har image ka record: kahan thi, kis question ki
├── _download-report.csv        <- download status (ok/failed)
├── 2002/
│   └── aieee-2002/
│       └── jee-eg-0Suq8v7ysInTEviK/
│           ├── option-a-1.png
│           ├── option-b-1.png
│           └── option-c-1.png
├── 2025/
│   ├── 22-january-morning-shift/
│   │   └── jee-eg-m6rp63n1/
│   │       ├── question-1.png      <- sawal ka diagram
│   │       ├── option-c-1.png      <- option C ki image
│   │       └── solution-2.png      <- solution/explanation ki image
│   └── 23-january-morning-shift/
│       └── ...
└── ... (24 saal, 169 papers)
```

`_index.csv` me har image ke liye: `url, subject, year, shift, chapter, question_id, location, file`

## Requirements

- **Python 3.8+** (koi `pip install` nahi chahiye — sirf stdlib)
- Question bank files: `physics.json`, `chemistry.json`, `mathematics.json`
  (aapke repo me: `data/question-banks/jee-main-pyq-examgoal/`)
  - YA `gh` CLI logged-in ho to repo se khud le lega

## How to run

```bash
# 1) Pehle sirf list dekho (download nahi hoga):
python download_jee_images.py --banks path/to/jee-main-pyq-examgoal --manifest-only

# 2) Full download (resume-safe hai, beech me ruk jaye to dobara chala do):
python download_jee_images.py --banks path/to/jee-main-pyq-examgoal

# 3) Banks GitHub se (gh CLI se private repo bhi chalega):
python download_jee_images.py --from-github cxxa4673-ux/School-Connect-4

# Filters (optional):
python download_jee_images.py --banks ... --years 2024,2025
python download_jee_images.py --banks ... --subjects physics,chemistry
python download_jee_images.py --banks ... --limit 50      # pehle test
```

~9,159 images, 8 parallel workers se — internet pe depend karta hai, roughly
15–40 minute.

## Google Drive me save karna

Download complete hone ke baad `JEE-Main-Images` folder ko Drive me daalna:

**Option A (sabse aasan):** [drive.google.com](https://drive.google.com) kholo →
**New → Upload folder** → `JEE-Main-Images` select karo. Poora structure
(year/shift/question) waise hi waise upload ho jayega.

**Option B (rclone, badi files ke liye better):**
```bash
rclone copy JEE-Main-Images drive:JEE-Main-Images -P
```

## Notes

- Agar kuch images fail ho jayein to `_download-report.csv` me status milega;
  wahi command dobara chalao — jo already download ho chuki hain wo skip hongi.
- Duplicate references (112) — same image kisi question me 2 jagah use hui ho
  (jaise question aur solution dono me) — har jagah proper copy save hoti hai,
  taaki har question ka folder self-contained rahe.
- File types: 7,474 png, 1,697 jpg/jpeg, 97 svg, 3 webp.
- Ye images ExamGOAL community dataset se hain (personal/educational use).
