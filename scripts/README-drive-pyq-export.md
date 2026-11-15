# PYQ Drive export

Run `python scripts/export-drive-pyq.py BANK.json public/question-assets OUTPUT --assets`
from the repository root. OUTPUT must be empty. The exporter makes a copy of the
question bank and `Images/<year>/<shift>.zip` files. Each copied question with
available local images has `imageArchive` and `driveImages` naming the actual ZIP
entries. Original question text and installer assets are not altered. Check
`export-report.json` for missing local references and external URLs before
publishing; external images are not downloaded by this exporter. A snapshot ZIP
input directory is also supported without `--assets`.

Upload the files into the corresponding Drive `Questions` and `Images` folders,
retaining the directory layout. This exporter does **not** upload or sync Drive.
Never replace an existing export without ensuring the question JSON and all ZIPs
come from the same run. Keep the old files until the new ones are verified.
The `Q` number in filenames is an export sequence, not a verified original paper
number; it may change when source order changes. The question ID suffix identifies
the question. Missing source figures and unresolved external URLs cannot be fixed
by renaming. Run `python scripts/test-export-drive-pyq.py` for offline tests.
