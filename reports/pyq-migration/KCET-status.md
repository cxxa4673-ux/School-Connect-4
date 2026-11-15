# KCET migration status — 2026-11-12

**Not complete. Do not archive or delete the legacy KCET data.**

The canonical PCM and Biology staged exports were checked against their *derived export* baselines. Independent Google Drive listings on 2026-11-12 provided the ID, parent, size and MD5 recorded in the two Drive manifests here. The corresponding verification reports pass for those staged baselines and uploaded files. This does **not** establish upstream completeness, actual Drive folder hygiene, correct answers, or visual correctness.

## Upstream loss found

The PCM source repository `vaibhav25bcs10507-pixel/prj3` was independently inspected at the commit recorded in `kcet-upstream-audit.json`. Its KCET PCM source contains 1,620 rows. The builder omitted six rows because their answer sets were empty or contained multiple answers. There are two omitted rows in each of 2017, 2022 and 2025. The audit file preserves all six complete source rows, including their original answer sets, without guessing an answer. These rows are not in the published 1,614-question canonical PCM JSON.

Five upstream rows contain markup that the builder's parser discards (`svg`, `mathml`, `mathmlword`, or `mjx-container`). The audit identifies the affected rows; the exact effect on rendered content still requires inspection. These findings invalidate any claim of zero loss from upstream to canonical output.

The current environment cannot directly fetch `app-content.cdn.examgoal.net` (connection failed). Image URLs in the omitted source rows therefore require an independent permitted download route and reconciliation. A failed connection here is not proof that a URL is dead.

## Recovery work

A separate, unpublished PCM recovery candidate is stored as `KCET-PCM-recovery-candidate.json.gz`. It matches all 1,620 source rows by ID, preserves each complete upstream row and its original markup, and adds the six previously omitted rows. Three have no source answer and three have multiple source answers; no single answer is invented. The 1,620 stored source rows were compared to the upstream files with zero differences. The candidate's ZIP paths are staging paths, not a verified Drive release; it is not a drop-in replacement for the published canonical JSON.

The six recovered rows refer to six distinct images in two questions. `download_images.py` attempted each with six workers, a 30-second timeout and four retries. All six ended in connection/TLS failures with no HTTP status; see `kcet-recovered-image-download.json`. They are unresolved, not confirmed dead. The downloader and recovery tests pass, but recovery of these images and upstream-to-canonical field-level mapping remain incomplete.

## Remaining gate

1. Preserve all source rows and answer sets, including ambiguous or absent keys, without guessing; preserve discarded source markup and verify field-level content and image mapping.
2. Reconcile all original source images, download those missing using the requested retry/concurrency policy, and record independently confirmed dead URLs.
3. Validate Biology against its actual upstream sources and answer keys; it is currently marked unverified.
4. Upload corrected replacements, independently compare Drive metadata and checksums, inspect all live folders, and only then archive legacy data. The existing 25 extra Questions items and older Images ZIPs are still live; staged folder checks do not audit them.
5. Verify source paper numbering rather than treating exported sequential IDs as original question numbers.

BITSAT and COMEDK canonical files were uploaded before this KCET gate was complete; they also remain unverified. No claim is made that the 12-exam project is complete.
