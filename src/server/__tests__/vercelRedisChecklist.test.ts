import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');

describe('Vercel shared-state release gate', () => {
  it('makes Redis mandatory, server-only, and verifiable before deployment', () => {
    const checklist = read('docs/DEPLOY_CHECKLIST.md');
    const section = checklist.split('### REQUIRED on Vercel: shared Redis')[1]?.split('### Required for stable login sessions')[0];
    expect(section).toBeTruthy();
    expect(section).toMatch(/\[ \].*`REDIS_URL`[\s\S]*Production/);
    expect(section).toMatch(/server-only/);
    expect(section).toMatch(/not a REST API/);
    expect(section).toMatch(/Redeploy[\s\S]*Redis store enabled/);
    expect(section).toMatch(/OTP across separate Vercel function[\s\S]*invocations/);
    expect(section).toMatch(/Do not release Vercel without a working `REDIS_URL`/);
    expect(checklist).not.toContain('Recommended for serverless OTP consistency');
  });

  it('does not mislabel Redis as optional in the operator and example-env guides', () => {
    const infra = read('docs/INFRASTRUCTURE.md');
    expect(infra).toContain('| Shared state | `REDIS_URL` | **Required on Vercel** |');
    expect(infra).toMatch(/Vercel release gate:[\s\S]*`REDIS_URL`[\s\S]*Do not ship without it/);

    const example = read('.env.example');
    expect(example).toMatch(/Shared serverless state \(REQUIRED for Vercel production\)[\s\S]*REDIS_URL=/);
    expect(example.split('# --- Optional infra')[1]).not.toContain('REDIS_URL=');
  });
});
