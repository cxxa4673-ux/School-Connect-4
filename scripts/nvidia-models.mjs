/**
 * "Mujhe nahi pata kaunsa model chunu" — is script se pata chal jayega. :)
 *
 * build.nvidia.com pe aapki key se kaun-kaun se chat models chal sakte hain,
 * yeh list karta hai, aur ek model ko live test bhi kar sakta hai.
 *
 * Usage:
 *   node scripts/nvidia-models.mjs                 # sab available chat models list karo
 *   node scripts/nvidia-models.mjs --all           # chat ke alawa sab models bhi dikhao
 *   node scripts/nvidia-models.mjs --probe         # pinned model, ya auto mode me live recommended model test karo
 *   node scripts/nvidia-models.mjs --probe z-ai/glm-5.3-flash
 *
 * Key do jagah se padhi jati hai: environment variable, ya repo root ki `.env`
 * (NVIDIA_API_KEY=...). Key sirf NVIDIA ke server tak jati hai — kahin store
 * ya print nahi hoti (sirf last 4 characters dikhte hain).
 *
 * Recommended setup: app ko live catalogue track karne do:
 *   NVIDIA_API_KEY=nvapi-...
 *   NVIDIA_MODEL=auto
 *   NVIDIA_AUTO_MODEL=true
 *
 * Pinned model chahiye ho to bhi app 400/404/410 retirement par ek safe live
 * text-chat model se retry kar sakta hai (NVIDIA_AUTO_MODEL=true).
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

// Read lazily: loadDotEnv() below may supply an endpoint override.
const baseUrl = () => (process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, '');

/** Minimal `.env` reader — is script ko dotenv install ki zarurat nahi. */
function loadDotEnv() {
  if (process.env.NVIDIA_API_KEY) return;
  for (const dir of [process.cwd(), path.resolve(process.cwd(), '..')]) {
    const file = path.join(dir, '.env');
    if (!fs.existsSync(file)) continue;
    for (const rawLine of fs.readFileSync(file, 'utf8').split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      if (!['NVIDIA_API_KEY', 'NVIDIA_BASE_URL', 'NVIDIA_MODEL'].includes(key)) continue;
      const value = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (value && !process.env[key]) process.env[key] = value;
    }
    return;
  }
}

const mask = (key) => (key.length > 8 ? `${key.slice(0, 3)}…${key.slice(-4)}` : '****');

/** Chat ke liye kaam na aane wale models (embeddings, TTS, rerank, …). */
const NOT_CHAT = /(embed|rerank|tts|asr|whisper|speech|translate|moderat|guard|safety|classif|image|diffusion|video|voice|music|nomic|clip|siglip|detect|segment|depth|pose|ocr|vision|vlm|multimodal|(?:^|[-_/])vl(?:[-_/]|$))/i;
const PREFERRED_CHAT = [
  'z-ai/glm-5.3-flash',
  'z-ai/glm-5.3',
  'nvidia/llama-3.3-nemotron-super-49b-v1.5',
  'nvidia/llama-3.3-nemotron-super-49b-v1',
  'nvidia/nemotron-3.5-lightning-30b-a3b',
  'deepseek-ai/deepseek-v4-flash',
  'openai/gpt-oss-20b',
];

function chatModels(models) {
  // Metadata can announce image/vision capability even when an opaque model ID
  // does not, so inspect the whole public catalogue entry as the server does.
  return models.filter((m) => m && !NOT_CHAT.test(JSON.stringify(m)));
}

function suggestedModel(models) {
  const chat = chatModels(models);
  return PREFERRED_CHAT.find((id) => chat.some((m) => m.id === id)) || chat[0]?.id || '';
}

async function listModels(key) {
  const res = await fetch(`${baseUrl()}/models`, {
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`GET /v1/models -> ${res.status} ${res.statusText}\n${body.slice(0, 400)}`);
  }
  const data = await res.json();
  return Array.isArray(data?.data) ? data.data : [];
}

async function probe(key, model) {
  const started = Date.now();
  const res = await fetch(`${baseUrl()}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'You are a helpful tutor.' },
        { role: 'user', content: 'Reply with exactly: OK' },
      ],
      max_tokens: 16,
      temperature: 0,
      stream: false,
    }),
  });
  const ms = Date.now() - started;
  const body = await res.text().catch(() => '');
  let reply = '';
  try {
    const parsed = JSON.parse(body);
    reply = String(parsed?.choices?.[0]?.message?.content ?? parsed?.choices?.[0]?.message?.reasoning_content ?? '').trim();
  } catch {
    /* non-JSON (HTML error page) — status hi enough hai */
  }
  return { ok: res.ok, status: res.status, ms, reply, detail: res.ok ? '' : body.slice(0, 200) };
}

async function main() {
  loadDotEnv();
  const key = process.env.NVIDIA_API_KEY || '';
  const args = process.argv.slice(2);
  const showAll = args.includes('--all');
  const probeIdx = args.indexOf('--probe');

  if (!key) {
    console.error('\n❌ NVIDIA_API_KEY nahi mila.\n');
    console.error('   Option 1:  export NVIDIA_API_KEY=nvapi-xxxxx\n   Option 2:  repo root ki .env me ek line daalo:\n              NVIDIA_API_KEY=nvapi-xxxxx\n');
    console.error('   Key banane ke liye: https://build.nvidia.com/settings/api-keys\n');
    process.exit(1);
  }
  console.log(`\n🔑 key ${mask(key)}  •  ${baseUrl()}`);

  // --probe <model>. Without an explicit ID, probe the pinned .env model; in
  // NVIDIA_MODEL=auto mode, resolve one currently listed safe chat model first.
  if (probeIdx !== -1) {
    let model = args[probeIdx + 1] && !args[probeIdx + 1].startsWith('--')
      ? args[probeIdx + 1]
      : (process.env.NVIDIA_MODEL || 'auto');
    if (String(model).toLowerCase() === 'auto') {
      console.log('\n⏳ auto mode hai — live catalogue se recommended text-chat model dhoondh raha hoon …');
      try {
        model = suggestedModel(await listModels(key));
      } catch (err) {
        console.error(`\n❌ live model list nahi mil saki: ${err.message}\n`);
        process.exit(1);
      }
      if (!model) {
        console.error('\n❌ catalogue me safe text-chat model nahi mila. `--all` se list check karo.\n');
        process.exit(1);
      }
    }
    console.log(`\n⏳ probing ${model} …`);
    try {
      const r = await probe(key, model);
      if (r.ok) {
        console.log(`\n✅ ${model} kaam kar raha hai  (${r.status}, ${r.ms}ms)`);
        console.log(`   model ne jawab diya: ${JSON.stringify(r.reply.slice(0, 120))}`);
        console.log(`\n   Auto-track recommended:  NVIDIA_MODEL=auto\n                            NVIDIA_AUTO_MODEL=true`);
        console.log(`   Is exact model ko pin karna ho: NVIDIA_MODEL=${model}\n`);
      } else if (r.status === 429) {
        console.log(`\n⚠️  ${model} -> 429 rate-limited (matlab key/model sahi hai, bas limit lag gayi).\n     NVIDIA_MODEL=${model}  rakh sakte ho.\n`);
      } else {
        console.log(`\n❌ ${model} -> ${r.status}  ${r.detail}`);
        console.log('\n   Niche diye gaye list me se koi aur model try karo.\n');
        process.exit(1);
      }
    } catch (err) {
      console.error(`\n❌ probe failed: ${err.message}\n`);
      process.exit(1);
    }
    return;
  }

  // Default: list
  let models = [];
  try {
    models = await listModels(key);
  } catch (err) {
    console.error(`\n❌ ${err.message}`);
    console.error('\n   Key galat/expired ho sakti hai, ya network block ho raha hai.\n');
    process.exit(1);
  }

  if (!models.length) {
    console.log('\n⚠️  Is key ke liye koi model nahi mila (account verify hua hai? build.nvidia.com pe login karke dekho).\n');
    return;
  }

  const chat = chatModels(models);
  const list = showAll ? models : chat;
  console.log(`\n📦 ${models.length} models total • ${chat.length} chat ke liye\n`);
  for (const m of list) {
    const ctx = m.context_length || m.max_model_len || m.context?.length;
    console.log(`   ${(m.id || '').padEnd(56)} ${ctx ? `${String(ctx).padStart(7)} ctx` : ''}`);
  }
  if (!showAll && models.length !== chat.length) {
    console.log(`\n   (${models.length - chat.length} non-chat models chupaye gaye hain — sab dekhne ke liye --all)`);
  }

  const available = PREFERRED_CHAT.filter((p) => chat.some((m) => m.id === p));
  const recommended = suggestedModel(models);
  console.log('\n👉 Recommended (retired IDs se bachne ke liye):');
  console.log('     NVIDIA_MODEL=auto');
  console.log('     NVIDIA_AUTO_MODEL=true');
  console.log('\n   Pin karne ke liye available options:');
  for (const p of available.length ? available : chat.slice(0, 5).map((m) => m.id)) {
    console.log(`     NVIDIA_MODEL=${p}`);
  }
  console.log(`\n   Test karne ke liye:  node scripts/nvidia-models.mjs --probe ${recommended}\n`);
}

main().catch((err) => {
  console.error(`\n❌ ${err.message}\n`);
  process.exit(1);
});
