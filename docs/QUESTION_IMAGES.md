# Images in question content

This app can display images in the question bank, PYQs, options, correct-answer summaries, explanations/solutions, mistake review, and the curated NCERT study cards. For the existing WBJEE-style, version-controlled workflow:

1. Add a reasonably sized **PNG, JPEG, or WebP** image to `public/question-assets/<topic>/<filename>` (for example, `public/question-assets/physics/circuit-01.png`). Keep filenames descriptive and avoid spaces where practical.
2. Reference that file in the question, an option, or the solution using Markdown image syntax:

   ```md
   ![Circuit diagram](/question-assets/physics/circuit-01.png)
   ```

3. Run `npm run check:question-assets` to catch missing files or image hosts the renderer will reject.
4. Save/publish the question text, then commit and push both the image and the question-bank change. Wait for the website deployment to finish and open the question on the deployed site.

The same syntax works in the question statement, each option, and explanation/solution. Add the image file to the repository separately: pasting Markdown alone does not upload it. The teacher/admin question form can store and preview the Markdown, but it does **not** upload a binary file to GitHub. A maintainer with repository access must add and deploy the asset. Existing examples are in `public/question-assets/wbjee/`.

Use the deployed app path above, not a GitHub `blob` URL. A `blob` URL opens GitHub's HTML page, not the image file. Arbitrary remote image URLs and other local app paths are intentionally rejected by the rich-text renderer; the allowed sources are `/question-assets/...` and the existing ExamGOAL CDN allowlist.

## Keep the repo manageable

- Crop/resize diagrams before adding them and avoid committing duplicate or very large originals. This static approach is a good fit for a curated question bank, but the Git repository and each site deployment grow as assets accumulate.
- Use clear alt text (the words inside `![...]`) and confirm labels remain legible on mobile.
- Do not include student-identifying information in an image. Strip sensitive metadata if images come from personal devices.
- After deployment, check that the image loads in the question and in answer/solution views, not only in the authoring preview.

## If teachers need to upload images themselves

Repo assets are currently the simplest reliable setup for a small, reviewed content bank. They are not an in-app upload service. If frequent teacher/admin uploads become necessary, the usual next step is an authenticated upload flow to private or public object storage behind a CDN: the server checks role, file type and size, generates a safe object key, and returns a stable asset ID/URL that is stored with the question. Add image resizing/format conversion, access controls where needed, and backups/lifecycle policies. That requires selecting and configuring a storage provider and integrating the upload flow; no such bucket or R2 integration is configured by this change. Check a provider's current terms and limits before relying on a free tier.
