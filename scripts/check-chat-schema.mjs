#!/usr/bin/env node
/**
 * Chat delivery check — kya aapka message dost ke device tak pahunch sakta hai?
 *
 * Aapko Supabase dashboard me kahin bhi jaane ki zaroorat nahi: ye script sirf
 * PUBLIC info poochhti hai (anon key + `limit=0` reads, yaani ek bhi row read
 * nahi hoti) aur batati hai ki deployment me kya-kya missing hai:
 *
 *   1. Supabase configured hai bhi ya nahi            (site → /api/public-config)
 *   2. chat tables + migration 20260908120000 ke columns  (sent_at_iso, is_edited,
 *      is_deleted, last_read_at)
 *   2b. call tables (migration 025) — calls / call_participants / call_signals.
 *      Inke bina call button "relation does not exist" dega. Sirf tab zaroori
 *      hai jab aap audio/video calling use kar rahe ho.
 *   3. realtime publication + RLS + reaction function + unique school_connect_id
 *      (ye tab, jab 023_chat_delivery_guard.sql lagi ho)
 *
 * Usage:
 *   node scripts/check-chat-schema.mjs
 *       (reads .env / .env.local, ya phir Vercel ke values flags se do)
 *   node scripts/check-chat-schema.mjs --site https://school-connect-4-bvtv.vercel.app
 *   node scripts/check-chat-schema.mjs --url https://abcdefgh.supabase.co --anon <ANON_KEY>
 *   node scripts/check-chat-schema.mjs --site https://site.vercel.app --url ... (sabse aasan:
 *       --site dene se URL + anon key site ke /api/public-config se khud utha li jaati hai,
 *       koi bhi key copy-paste karne ki zaroorat nahi)
 *   node scripts/check-chat-schema.mjs --json      # CI ke liye
 *
 * Exit code: 0 = sab theek, 1 = kuch blocking hai, 2 = pooch hi nahi sake.
 */

import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null;
};
const asJson = args.includes('--json');

/** Minimal .env reader — no dependency, ignores comments/blanks, strips quotes. */
function readDotEnv(file) {
  const out = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m || m[1].startsWith('#')) continue;
    out[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

const env = { ...readDotEnv('.env'), ...readDotEnv('.env.local'), ...process.env };

const site = (flag('site') || env.VITE_PUBLIC_SITE_URL || '').replace(/\/+$/, '');
/** `let` — --site se mili values se baad me bhari ja sakti hai. */
let url = (flag('url') || env.SUPABASE_URL || env.VITE_SUPABASE_URL || '')
  .trim()
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/+$/, '');
let anon = (flag('anon') || env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim();

/** Site ke /api/public-config se mili config (--site dene par bharti hai). */
let siteCfg = null;

const rows = [];
const fixes = [];
const add = (label, value, hint) => {
  rows.push({ label, value, hint: value === false ? hint : undefined });
  if (value === false && hint) fixes.push(hint);
};
const MARK = { true: '✅', false: '❌', null: '❔ (pata nahi chala)' };

async function get(target) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(target, {
      headers: { apikey: anon, Authorization: `Bearer ${anon}` },
      signal: controller.signal,
    });
    const text = await res.text().catch(() => '');
    return { status: res.status, ok: res.ok, text };
  } catch (err) {
    return { status: 0, ok: false, text: String(err?.message || err) };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  // 1) Kya deployment me backend configured hai hi?
  if (site) {
    const cfg = await get(`${site}/api/public-config`);
    if (cfg.ok) {
      let parsed = null;
      try {
        parsed = JSON.parse(cfg.text);
      } catch {
        /* older builds without the endpoint */
      }
      if (parsed) {
        siteCfg = parsed;
        const hasUrl = Boolean(parsed.supabaseUrl);
        const hasKey = Boolean(parsed.supabaseAnonKey);
        add('Site → /api/public-config me Supabase URL', hasUrl, `Vercel → Settings → Environment Variables me VITE_SUPABASE_URL daalo, phir Redeploy.`);
        add('Site → /api/public-config me Anon key', hasKey, `Vercel → Environment Variables me VITE_SUPABASE_ANON_KEY daalo, phir Redeploy.`);
        if (!hasUrl || !hasKey) {
          add(
            'Result: is site ka build backend ke bina chal raha hai',
            false,
            'Backend ke bina chat sirf isi browser me rehti hai — message kisi tak nahi jayega. Ye #1 fix hai; baaki sab checks uske baad hi matter karte hain.'
          );
        }
      } else {
        rows.push({ label: 'Site → /api/public-config', value: null, hint: 'Ye endpoint purane build me nahi tha — site ko ek baar redeploy karo (latest main).' });
      }
    } else {
      rows.push({ label: 'Site → /api/public-config', value: null, hint: `Site jawab nahi diya (HTTP ${cfg.status}).` });
    }
  } else {
    rows.push({ label: 'Site check', value: null, hint: '--site <apki-deployment-url> do, tab ye check bhi ho jayega.' });
  }

  // 1b) --site diya ho to URL + anon key wahin se utha lo. Anon key public hoti hai
  //     (frontend bundle me bhi hoti hai), isliye yahan use karna safe hai. Kabhi bhi
  //     SERVICE_ROLE key is script me mat daalna.
  if (siteCfg && (!url || !anon)) {
    if (!url && siteCfg.supabaseUrl) url = String(siteCfg.supabaseUrl).trim().replace(/\/+$/, '');
    if (!anon && siteCfg.supabaseAnonKey) anon = String(siteCfg.supabaseAnonKey).trim();
    if (url && anon) add('Site ke /api/public-config se URL + anon key auto-mili', true);
  }

  if (!url || !anon) {
    add('SUPABASE_URL + SUPABASE_ANON_KEY mile', false, '.env me SUPABASE_URL / SUPABASE_ANON_KEY daalo, ya flags se do: --url https://<ref>.supabase.co --anon <anon-key>');
    return;
  }

  // 2) Tables + columns: ek bhi row padhe bina, sirf schema cache se poochna.
  //
  // `fix` batata hai ki kaunsi migration lagani hai — chat ke liye 023, calls ke
  // liye 025. Ek hi hint sabko dena galat salha hota (025 lagane se chat ke
  // missing columns theek nahi hote, aur ulta).
  const FIX_CHAT = 'supabase/migrations/023_chat_delivery_guard.sql ko Supabase → SQL Editor me paste karke Run karo (idempotent hai, 2 baar chalane se kuch nahi bigdega).';
  const FIX_CALLS = 'supabase/APPLY_CALLS_NOW.sql ko Supabase → SQL Editor me poora paste karke Run karo — bucket + 025 dono isi ek file me hain, idempotent hai (do baar chalane se kuch nahi bigdega). Iske bina call button dabane par "Could not find the table \'public.calls\'" aayega. (Calling chahiye hi nahi to ye check ignore kar do.)';

  const columnChecks = [
    // --- chat (migration 023 + usse pehle ke) ---
    ['chat table: chat_channels', 'chat_channels', 'id', 'table', FIX_CHAT],
    ['chat table: chat_messages', 'chat_messages', 'id', 'table', FIX_CHAT],
    ['column: chat_messages.sent_at_iso', 'chat_messages', 'sent_at_iso', 'column', FIX_CHAT],
    ['column: chat_messages.is_edited', 'chat_messages', 'is_edited', 'column', FIX_CHAT],
    ['column: chat_messages.is_deleted', 'chat_messages', 'is_deleted', 'column', FIX_CHAT],
    ['column: chat_channels.last_read_at', 'chat_channels', 'last_read_at', 'column', FIX_CHAT],
    // --- calls (migration 025) ---
    ['call table: calls', 'calls', 'id', 'table', FIX_CALLS],
    ['call table: call_participants', 'call_participants', 'id', 'table', FIX_CALLS],
    ['call table: call_signals', 'call_signals', 'id', 'table', FIX_CALLS],
    ['column: calls.status', 'calls', 'status', 'column', FIX_CALLS],
    ['column: calls.kind', 'calls', 'kind', 'column', FIX_CALLS],
    ['column: call_participants.state', 'call_participants', 'state', 'column', FIX_CALLS],
    ['column: call_signals.to_user_id', 'call_signals', 'to_user_id', 'column', FIX_CALLS],
  ];
  for (const [label, table, column, kind, fix] of columnChecks) {
    const res = await get(`${url}/rest/v1/${table}?select=${column}&limit=0`);
    let value;
    if (res.ok) value = true;
    else if (/could not find the table/i.test(res.text)) value = kind === 'table' ? false : null;
    else if (/does not exist|could not find the/i.test(res.text) && res.text.toLowerCase().includes(column)) value = false;
    else if (res.status === 0) value = null;
    else value = null;
    add(label, value, fix);
  }

  // 3) Deep checks — sirf tab jab 023 lagi ho.
  const health = await get(`${url}/rest/v1/rpc/chat_delivery_health`);
  if (health.ok) {
    let report = null;
    try {
      const json = JSON.parse(health.text);
      report = Array.isArray(json) ? json[0] : json;
    } catch {
      /* not json */
    }
    if (report?.checks) {
      const nice = {
        published_chat_channels: 'Realtime publication me chat_channels',
        published_chat_messages: 'Realtime publication me chat_messages (live delivery ke liye ZAROORI)',
        rls_chat_channels: 'RLS ON: chat_channels',
        rls_chat_messages: 'RLS ON: chat_messages',
        policy_channel_member_insert: 'Policy: channel_member_insert',
        policy_message_insert: 'Policy: message insert (member/own)',
        fn_toggle_message_reaction: 'Function: toggle_message_reaction (do accounts ke beech reactions)',
        unique_school_connect_id: 'UNIQUE(profiles.school_connect_id) — ID se galat bande ki chat na khule',
      };
      for (const [key, label] of Object.entries(nice)) {
        add(label, typeof report.checks[key] === 'boolean' ? report.checks[key] : null,
          key.startsWith('published_')
            ? '023_chat_delivery_guard.sql chalao, ya: Supabase → Database → Publications → supabase_realtime → dono chat tables tick karo.'
            : (report.fixes || []).join(' '));
      }
    }
  } else {
    rows.push({
      label: 'Deep checks (publication / RLS / policies)',
      value: null,
      hint: 'public.chat_delivery_health() abhi DB me nahi hai → Supabase → SQL Editor me 023_chat_delivery_guard.sql paste karke Run karo, phir ye script dobara.',
    });
  }

  // 4) Storage bucket `uploads` — voice notes / attachments isi me jaate hain.
  //    Storage API ko `Authorization` header chahiye (sirf `apikey` kaafi nahi),
  //    jo `get()` pehle se bhejta hai. Bina is bucket ke upload "Bucket not
  //    found" deta hai jabki message khud save ho jata hai.
  const FIX_BUCKET =
    'supabase/APPLY_CALLS_NOW.sql run karo — usi file me `uploads` bucket bhi banaya gaya hai (private).';
  const bucketRes = await get(`${url}/storage/v1/bucket/uploads`);
  if (bucketRes.ok) {
    let bucket = null;
    try {
      bucket = JSON.parse(bucketRes.text);
    } catch {
      /* not json */
    }
    add('storage bucket: uploads (voice notes / attachments)', true);
    add(
      'uploads bucket PRIVATE hai (recommended — app sirf signed URL use karta hai)',
      bucket ? bucket.public === false : null,
      'Bucket PUBLIC hai. App phir bhi chalega (signed URL public par bhi valid hai), par har purana link hamesha ke liye khula rahega. Private karna ho to: Storage → buckets → uploads → "Public" toggle OFF.'
    );
  } else if (/bucket not found|NoSuchBucket/i.test(bucketRes.text)) {
    add('storage bucket: uploads (voice notes / attachments)', false, FIX_BUCKET);
  } else {
    rows.push({
      label: 'storage bucket: uploads',
      value: null,
      hint: `Storage API ne jawab nahi diya (HTTP ${bucketRes.status}). Supabase → Storage → buckets me dekho ki \`uploads\` hai ya nahi.`,
    });
  }
}

await main();

if (asJson) {
  console.log(JSON.stringify({ url, rows, fixes }, null, 2));
} else {
  const width = Math.max(...rows.map((r) => r.label.length), 20);
  console.log('\nChat delivery check\n' + '-'.repeat(width + 24));
  for (const r of rows) {
    console.log(`${MARK[String(r.value)] || r.value}  ${r.label.padEnd(width)}${r.hint ? '' : ''}`);
    if (r.hint) console.log(`${' '.repeat(4)}↳ ${r.hint}`);
  }
  console.log('-'.repeat(width + 24));
  if (fixes.length) {
    console.log('\nKarne ke liye (pehle ye):');
    fixes.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
  }
  const blocked = rows.some((r) => r.value === false);
  const unknown = rows.some((r) => r.value === null);
  console.log(
    blocked
      ? '\nVERDICT: ❌ abhi message doosre device tak nahi (ya guarantee ke saath nahi) pahunchega. Upar wale fix karo.'
      : unknown
      ? '\nVERDICT: ⚠️ kuch cheezein verify hi nahi ho payin. Ek baar redeploy/023 ke baad dobara chalao.'
      : '\nVERDICT: ✅ schema + realtime + policies ready. Do alg devices pe do real accounts se test karo.'
  );
  console.log('');
}

const anyFalse = rows.some((r) => r.value === false);
const allUnknown = rows.every((r) => r.value === null);
process.exit(allUnknown ? 2 : anyFalse ? 1 : 0);
