import fs from 'node:fs';

const r = JSON.parse(fs.readFileSync(new URL('../../reports/pyq-solution-audit.json', import.meta.url), 'utf8'));

let md = '';
md += '# PYQ Detailed-Solution Audit\n\n';
md += '_Generated: ' + r.generatedAt + '\n\n';
md += '## Criteria\n\n';
md += 'A question is counted as **MISSING a detailed solution** when its `explanation` field is:\n\n';
md += '1. **Empty** – no explanation text at all.\n';
md += '2. **Stub placeholder** – e.g. "No Solution Available" or "Refer to standard … solution." (points elsewhere, no worked solution).\n';
md += '3. **Thin / one-line** – a real but very short answer (<160 chars) with no concept + steps (not a detailed worked solution).\n\n';
md += 'Everything else is treated as having a **detailed solution**.\n\n';
md += '## Summary by exam\n\n';
md += '| Exam | Total PYQ | Empty | Stub | Thin | Detailed | Missing detailed | % missing |\n';
md += '|---|---:|---:|---:|---:|---:|---:|---:|\n';
for (const [name, b] of Object.entries(r.banks)) {
  const pct = (100 * b.missingDetailed / b.total).toFixed(1);
  md += `| ${name} | ${b.total} | ${b.empty.count} | ${b.stub.count} | ${b.thin.count} | ${b.detailed} | **${b.missingDetailed}** | ${pct}% |\n`;
}
const T = r.totals;
md += `| **GRAND TOTAL** | **${T.grandTotal}** | **${T.empty}** | **${T.stub}** | **${T.thin}** | **${T.detailed}** | **${T.missingTotal}** | ${(100 * T.missingTotal / T.grandTotal).toFixed(1)}% |\n\n`;

md += '## Banks with 0 missing detailed solutions\n\n';
const clean = Object.entries(r.banks).filter(([, b]) => b.missingDetailed === 0);
md += (clean.length ? clean.map(([k, b]) => `- **${k}** — all ${b.total} questions have detailed solutions.`).join('\n') + '\n' : '- (none)\n');
md += '\n## Banks needing work (missing > 0)\n\n';
for (const [name, b] of Object.entries(r.banks)) {
  if (b.missingDetailed === 0) continue;
  md += `### ${name} — ${b.missingDetailed} missing / ${b.total}\n\n`;
  md += `- Empty explanation: ${b.empty.count}\n`;
  md += `- Stub placeholder: ${b.stub.count}\n`;
  md += `- Thin one-line: ${b.thin.count}\n\n`;
  if (b.empty.ids.length) {
    md += '**Empty**\n```\n' + b.empty.ids.map(i => i.id).join('\n') + '\n```\n\n';
  }
  if (b.stub.items.length) {
    md += '**Stub placeholder**\n```\n' + b.stub.items.map(i => i.id + '  (' + i.stub + ')').join('\n') + '\n```\n\n';
  }
  if (b.thin.items.length) {
    md += '**Thin / one-line** — first 40 shown (full list in `reports/pyq-solution-audit.json`):\n\n```\n';
    md += b.thin.items.slice(0, 40).map(i => i.id + '  [' + i.len + '] ' + i.text.replace(/\|/g, '/')).join('\n') + '\n```\n\n';
  }
}

fs.writeFileSync(new URL('../../reports/pyq-solution-audit.md', import.meta.url), md);
console.log('written reports/pyq-solution-audit.md, bytes=' + md.length);
