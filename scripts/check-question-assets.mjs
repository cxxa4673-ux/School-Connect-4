#!/usr/bin/env node
/**
 * Verify image URLs embedded in shipped question-bank JSON are both allowed by
 * the rich-text renderer and backed by a file in `public/question-assets/`.
 * Run before deploying after adding or changing question-bank image Markdown.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bankRoot = resolve(repoRoot, 'data/question-banks');
const assetRoot = resolve(repoRoot, 'public/question-assets');
const localRoot = '/question-assets/';
const localOrigin = 'https://question-assets.invalid';
const imageMarkdown = /!\[[^\]]*\]\(([^)\s]+)\)/g;
// Must stay in sync with IMAGE_HOST_ALLOWLIST in src/utils/mathRenderer.tsx.
// The two extra hosts carry six figures in the shipped NEET PYQ bank; the bank
// cannot be re-hosted here, and refusing them printed raw
// `![fig](https://…)` markdown into the question.
const allowedCdnHost =
  /(^|\.)(cdn\.examgoal\.net|d1rhszi3q7ul2h\.cloudfront\.net|blogger\.googleusercontent\.com)$/i;
const problems = [];
let localReferences = 0;
let cdnReferences = 0;

function jsonFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return jsonFiles(path);
    return entry.isFile() && entry.name.toLowerCase().endsWith('.json') ? [path] : [];
  });
}

function localAssetPath(url) {
  if (!url.startsWith('/') || url.startsWith('//') || url.includes('\\')) {
    throw new Error('must be a same-origin root-relative path');
  }

  const parsed = new URL(url, localOrigin);
  if (parsed.origin !== localOrigin || !parsed.pathname.startsWith(localRoot)) {
    throw new Error(`must stay beneath ${localRoot}`);
  }

  const segments = parsed.pathname.slice(localRoot.length).split('/').map((segment) => {
    if (!segment) throw new Error('contains an empty path segment');
    let decoded;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      throw new Error('contains malformed URL encoding');
    }
    if (decoded === '.' || decoded === '..' || /[/\\\0]/.test(decoded)) {
      throw new Error('contains an unsafe path segment');
    }
    return decoded;
  });

  const path = resolve(assetRoot, ...segments);
  const fromRoot = relative(assetRoot, path);
  if (!fromRoot || fromRoot === '..' || fromRoot.startsWith(`..${sep}`)) {
    throw new Error('resolves outside the question asset directory');
  }
  return path;
}

for (const file of jsonFiles(bankRoot)) {
  const contents = readFileSync(file, 'utf8');
  for (const match of contents.matchAll(imageMarkdown)) {
    const url = match[1];
    try {
      if (url.startsWith('/')) {
        const filePath = localAssetPath(url);
        localReferences += 1;
        if (!statSync(filePath, { throwIfNoEntry: false })?.isFile()) {
          problems.push(`${relative(repoRoot, file)}: missing ${url}`);
        }
        continue;
      }

      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' || !allowedCdnHost.test(parsed.hostname)) {
        throw new Error('external image host is not allowlisted by the rich-text renderer');
      }
      cdnReferences += 1;
    } catch (error) {
      problems.push(`${relative(repoRoot, file)}: ${url} (${error.message})`);
    }
  }
}

if (problems.length) {
  console.error(`Found ${problems.length} invalid or missing question image reference(s):`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exitCode = 1;
} else {
  console.log(`Question image references OK: ${localReferences} repo asset(s), ${cdnReferences} allowlisted CDN image(s).`);
}
