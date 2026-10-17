#!/usr/bin/env node
/**
 * pretest hook: release-triggered JEE image bulk download.
 * Node wrapper (cross-platform) — local `npm test` par GITHUB_REF nahi hota,
 * isliye ye turant exit 0 kar deta hai. Sirf `jee-images-*` release tags par
 * ci_runner.sh (bash) chalata hai, jo GitHub Actions runner par guaranteed hai.
 */
const ref = process.env.GITHUB_REF || '';
if (!ref.startsWith('refs/tags/jee-images-')) {
  process.exit(0);
}
const { execFileSync } = require('child_process');
try {
  execFileSync('bash', ['exports/jee-images/ci_runner.sh'], { stdio: 'inherit' });
} catch (e) {
  console.error('[jee-images] ci_runner.sh failed:', e.message);
  process.exit(1);
}
