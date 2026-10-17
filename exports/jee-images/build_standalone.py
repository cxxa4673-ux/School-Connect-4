#!/usr/bin/env python3
"""
Standalone HTML generator: JEE images downloader jo SIRF browser me chalta hai.
- worklist_v2.json (5.7MB, full context) embed hota hai
- fflate (zip) embed hota hai
- Output: jee-images-downloader.html (double-click se chalega, file:// se)
"""
import json
from pathlib import Path

HERE = Path("/home/user/School-Connect-4/exports/jee-images")
WORKLIST = (HERE / "worklist_v2.json").read_text(encoding="utf-8")
# </ ko escape karo taaki </script> JSON ko na tode
WORKLIST = WORKLIST.replace("</", "<\\/")
FFLATE = Path("/home/user/School-Connect-4/exports/jee-images/vendor/fflate.iife.js").read_text(encoding="utf-8")

HTML = r"""<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="UTF-8">
<title>JEE Images Downloader (standalone)</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: #0b1020; color: #e2e8f0; min-height: 100vh; padding: 16px;
    display: flex; justify-content: center; }
  .card { max-width: 760px; width: 100%; background: #131a2e; border-radius: 16px;
    padding: 24px; box-shadow: 0 8px 40px rgba(0,0,0,.45); border: 1px solid #263252; }
  h1 { font-size: 21px; margin-bottom: 4px; color: #7dd3fc; }
  .sub { color: #94a3b8; font-size: 13px; margin-bottom: 16px; }
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(105px,1fr)); gap: 10px; margin-bottom: 16px; }
  .stat { background: #0b1020; border-radius: 10px; padding: 10px 12px; border: 1px solid #263252; }
  .stat b { display: block; font-size: 18px; color: #facc15; }
  .stat span { font-size: 11px; color: #94a3b8; }
  .bar { height: 14px; background: #0b1020; border-radius: 7px; overflow: hidden; margin: 4px 0 12px; border: 1px solid #263252; }
  .bar > i { display: block; height: 100%; width: 0%; background: linear-gradient(90deg,#22c55e,#4ade80); transition: width .3s; }
  .bar.year > i { background: linear-gradient(90deg,#0ea5e9,#38bdf8); }
  .label { display: flex; justify-content: space-between; font-size: 12px; color: #94a3b8; }
  button { width: 100%; padding: 15px; font-size: 17px; font-weight: 700; color: #052e16;
    background: linear-gradient(90deg,#4ade80,#22c55e); border: 0; border-radius: 12px; cursor: pointer; margin-top: 6px; }
  button:disabled { background: #334155; color: #94a3b8; cursor: not-allowed; }
  button.danger { background: linear-gradient(90deg,#fb923c,#f97316); color: #431407; }
  .log { background: #060a16; border: 1px solid #263252; border-radius: 10px; padding: 10px;
    height: 200px; overflow-y: auto; font-family: ui-monospace, monospace; font-size: 11px;
    color: #86efac; margin-top: 14px; white-space: pre-wrap; word-break: break-all; }
  .note { font-size: 12px; color: #fbbf24; background: #1c1503; border: 1px solid #4a3a08;
          padding: 10px; border-radius: 8px; margin-top: 12px; }
  .ok { color: #4ade80; } .err { color: #f87171; } .dim { color: #64748b; }
  #status { margin: 8px 0; font-size: 14px; }
  .opt { margin-top: 12px; font-size: 12px; color: #94a3b8; }
  .opt input { width: 100%; background: #0b1020; color: #e2e8f0; border: 1px solid #263252;
               border-radius: 8px; padding: 8px; margin-top: 4px; font-size: 12px; }
</style>
</head>
<body>
<div class="card">
  <h1>📚 JEE Main Images — Standalone Downloader</h1>
  <div class="sub">Ye file aapke PC par chalti hai — koi internet page nahi chahiye. Saari 9,196 images download karke <b>saal ke hisaab se zip</b> bana degi (Downloads folder me), har zip me <b>_index.csv</b> hoga jisme likha hoga ki har image kis question ki, kis line me, kis option/solution me thi.</div>

  <div class="stats">
    <div class="stat"><b id="s-years">–</b><span>Saal</span></div>
    <div class="stat"><b id="s-total">–</b><span>Images</span></div>
    <div class="stat"><b id="s-done">0</b><span>Ho gayi</span></div>
    <div class="stat"><b id="s-fail">0</b><span>Fail</span></div>
    <div class="stat"><b id="s-zips">0</b><span>Zips ready</span></div>
  </div>

  <div class="label"><span>Overall</span><span id="pct">0%</span></div>
  <div class="bar"><i id="overall"></i></div>
  <div class="label"><span id="year-label">Current year</span><span id="year-pct">–</span></div>
  <div class="bar year"><i id="yearbar"></i></div>

  <div id="status">Taiyaari…</div>
  <button id="go" disabled>⏳ Taiyaar ho raha hai…</button>

  <div class="opt">
    <label>Optional — server par bhi copy bhejna hai to iska URL rakho (khali chhod do to sirf local zip banenge):</label>
    <input id="recv" type="text" placeholder="https://8901-xxxxx.e2b.app (optional)">
    <label style="display:block;margin-top:8px;"><input type="checkbox" id="force" style="width:auto"> Purane saal dubaabi download karne hain (reset resume-memory)</label>
  </div>

  <div class="log" id="log"></div>

  <div class="note">⚠️ Browser poochega "multiple downloads allow karna hai?" — <b>Allow</b> dabana (24 zip files aayengi Downloads me). Tab/window khula rakho jab tak "SAB HO GAYA" na dikhe. Beech me band ho jaye to ye file dobara kholo — jo saal complete ho chuke hain wo skip ho jayenge.</div>
</div>

<script>__FFLATE__</script>
<script id="worklist-data" type="application/json">__WORKLIST__</script>
<script>
const $ = id => document.getElementById(id);
const logEl = $("log");
function log(msg, cls) {
  const t = new Date().toLocaleTimeString();
  logEl.innerHTML += `<span class="dim">[${t}]</span> <span class="${cls||""}">${msg}</span>\n`;
  logEl.scrollTop = logEl.scrollHeight;
  if (logEl.innerHTML.length > 60000) logEl.innerHTML = logEl.innerHTML.slice(-40000);
}
const WORK = JSON.parse($("worklist-data").textContent);
const LS_KEY = "jee-img-standalone-done-v1";
let doneYears = {};
try { doneYears = JSON.parse(localStorage.getItem(LS_KEY) || "{}"); } catch (e) { doneYears = {}; }

let done = 0, failed = 0, total = 0, zips = 0, running = false, stopFlag = false;
const TOKEN = "jee-img-E8k2Qz7vNp4Rm9Wx";

const imgMagic = b => {
  if (!b || b.length < 8) return false;
  const s = String.fromCharCode.apply(null, new Uint8Array(b.slice(0, 16)));
  return s.startsWith("\x89PNG") || s.startsWith("\xff\xd8") || s.startsWith("GIF8")
      || (s.startsWith("RIFF") && s.substr(8,4) === "WEBP") || s.trimStart().startsWith("<");
};
async function ft(url, ms) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { signal: c.signal }); } finally { clearTimeout(t); }
}
async function smartFetch(url) {
  const tries = [
    u => ft("https://wsrv.nl/?url=" + encodeURIComponent(u) + "&n=-1", 40000),
    u => ft(u, 25000),
    u => ft("https://corsproxy.io/?url=" + encodeURIComponent(u), 40000),
    u => ft("https://api.allorigins.win/raw?url=" + encodeURIComponent(u), 45000),
    u => ft("https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(u), 45000),
  ];
  let lastErr = "";
  for (const t of tries) {
    try {
      const r = await t(url);
      if (r.ok) { const buf = await r.arrayBuffer(); if (imgMagic(buf)) return new Uint8Array(buf); lastErr = "not-image"; }
      else lastErr = "HTTP " + r.status;
    } catch (e) { lastErr = (e && e.name === "AbortError") ? "timeout" : (e && e.message) || "err"; }
  }
  throw new Error(lastErr);
}
async function pool(items, n, worker) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const idx = i++; await worker(items[idx], idx); }
  }));
}
function csvEsc(v) {
  v = (v === null || v === undefined) ? "" : String(v);
  if (/[",\n\r]/.test(v)) return '"' + v.replace(/"/g, '""') + '"';
  return v;
}
function indexCsv(rows) {
  const head = ["file","question_id","subject","chapter","year","shift","location","line_in_field",
                "text_before_image","text_after_image","option_full_text","url"];
  const lines = [head.join(",")];
  for (const e of rows) {
    lines.push([e.f, e.qid, e.subject, e.chapter, e.year, e.shift, e.loc, e.line,
                e.before, e.after, e.option_full_text || "", e.u].map(csvEsc).join(","));
  }
  return lines.join("\n");
}
function readmeTxt(year) {
  return `JEE Main ${year} — ExamGOAL PYQ images\n` +
`====================================\n` +
`Folders: <shift>/<question-id>/\n` +
`File naming:\n` +
`  question-N  = sawal (question text) ki N-th image\n` +
`  option-a-N  = option A ki image (b/c/d isi tarah)\n` +
`  solution-N  = answer/explanation ki N-th image\n` +
`_index.csv me har image ka exact context hai:\n` +
`  location = question / option-a..d / solution\n` +
`  line_in_field = us text me image kis line par thi\n` +
`  text_before_image / text_after_image = image ke aage-peeche ka text\n` +
`  option_full_text = agar option ki image thi to us option ka pura text\n`;
}
async function zipYear(year, files, buffers) {
  const zf = {};
  for (const e of files) { const b = buffers[e.u]; if (b) zf[e.f] = b; }
  zf[`${year}/_index.csv`] = new TextEncoder().encode(indexCsv(files));
  zf[`${year}/README.txt`] = new TextEncoder().encode(readmeTxt(year));
  return new Promise((res, rej) => fflate.zip(zf, { level: 1 }, (err, d) => err ? rej(err) : res(d)));
}
function saveBlob(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type: "application/zip" }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
}
async function sendToRecv(base, name, data) {
  if (!base) return false;
  try {
    const r = await ft(`${base.replace(/\/+$/,"")}/upload?name=${encodeURIComponent(name)}`, 120000);
    return r.ok;
  } catch (e) { return false; }
}
async function runYear(y) {
  $("year-label").textContent = `Saal ${y.year} (${y.files.length} refs / ${y.unique} images)`;
  const urls = [...new Set(y.files.map(e => e.u))];
  const buf = {};
  let yDone = 0;
  await pool(urls, 6, async (u) => {
    try { buf[u] = await smartFetch(u); }
    catch (e) { buf[u] = null; failed++; $("s-fail").textContent = failed; log(`❌ ${u.slice(-40)} → ${e.message}`, "err"); }
    done++; yDone++;
    $("s-done").textContent = done;
    const op = Math.round(done / total * 100);
    $("overall").style.width = op + "%"; $("pct").textContent = op + "%";
    $("yearbar").style.width = Math.round(yDone / urls.length * 100) + "%";
    $("year-pct").textContent = `${yDone}/${urls.length}`;
  });
  const fl = urls.filter(u => !buf[u]);
  if (fl.length) {
    log(`🔁 ${y.year}: ${fl.length} fail — 8s ruk kar retry…`, "dim");
    await new Promise(r => setTimeout(r, 8000));
    let fixed = 0;
    await pool(fl, 3, async (u) => {
      try { buf[u] = await smartFetch(u); failed = Math.max(failed-1,0); fixed++; $("s-fail").textContent = failed; }
      catch (e) {}
    });
    if (fixed) log(`🔁 ${y.year}: ${fixed} theek ho gayi ✓`, "ok");
  }
  const got = y.files.filter(e => buf[e.u]).length;
  if (!got) { log(`⚠️ ${y.year}: kuch nahi mila, zip skip`, "err"); return false; }
  log(`📦 ${y.year}: zip ban raha hai (${got}/${y.files.length} images)…`);
  const zipData = await zipYear(y.year, y.files, buf);
  saveBlob(`${y.year}.zip`, zipData);
  zips++; $("s-zips").textContent = zips;
  log(`✅ ${y.year}.zip Downloads me save ho gaya (${(zipData.length/1048576).toFixed(1)} MB)`, "ok");
  const base = $("recv").value.trim();
  if (base) {
    log(`📤 ${y.year}.zip server ko bhi bhej rahe hain…`, "dim");
    const ok = await sendToRecv(base, `${y.year}.zip`, zipData);
    log(ok ? `📤 ${y.year}.zip server par bhi pahunch gaya ✓` : `📤 server par nahi gaya (koi baat nahi, local zip hai)`, ok ? "ok" : "dim");
  }
  doneYears[String(y.year)] = { t: Date.now(), got, total: y.files.length };
  localStorage.setItem(LS_KEY, JSON.stringify(doneYears));
  return true;
}
async function start() {
  if (running) { stopFlag = true; $("go").textContent = "⏸️ Rok raha hoon…"; return; }
  running = true; stopFlag = false;
  $("go").classList.remove("danger");
  $("go").disabled = true; $("go").textContent = "⏳ Chal raha hai…";
  $("status").textContent = "Download shuru! Is window ko khula rakho…";
  try {
    for (const y of WORK) {
      if (stopFlag) break;
      if (doneYears[String(y.year)] && !$("force").checked) {
        done += y.unique; $("s-done").textContent = done;
        log(`⏩ ${y.year} pehle se complete (Downloads me ${y.year}.zip hai)`, "dim");
        continue;
      }
      await runYear(y);
    }
    if (stopFlag) {
      $("status").textContent = "⏸️ Rok diya. Dobara Start dabao — resume hoga.";
      $("go").disabled = false; $("go").textContent = "🔁 Shuru / Resume";
      running = false; return;
    }
    const left = WORK.filter(y => !doneYears[String(y.year)]).map(y => y.year);
    if (!left.length) {
      log("🎉 SAB HO GAYA! Saare zips aapke Downloads folder me hain.", "ok");
      $("status").innerHTML = "✅ <b>SAB HO GAYA 🎉</b> — Downloads folder me 2002.zip … 2025.zip, har ek me _index.csv ke saath.";
      $("go").textContent = "✅ Complete";
      const base = $("recv").value.trim();
      if (base) { try { await sendToRecv(base, "DONE.txt", new TextEncoder().encode("done " + new Date().toISOString())); } catch (e) {} }
    } else {
      $("status").textContent = "⚠️ Ye saal baaki hain: " + left.join(", ") + " — Start dobara dabao.";
      $("go").disabled = false; $("go").textContent = "🔁 Shuru / Resume";
    }
  } catch (e) {
    log("FATAL: " + e.message, "err");
    $("status").textContent = "⚠️ " + e.message + " — Start dobara dabao.";
    $("go").disabled = false; $("go").textContent = "🔁 Shuru / Resume";
  }
  running = false;
}
(function init() {
  total = 0; for (const y of WORK) total += y.unique;
  $("s-years").textContent = WORK.length;
  $("s-total").textContent = total.toLocaleString("en-IN");
  const pre = Object.keys(doneYears).length;
  if (pre) log(`Resume: ${pre} saal pehle se complete (checkbox se force kar sakte ho)`, "dim");
  $("status").textContent = `Taiyaar! ${WORK.length} saal × ${total.toLocaleString("en-IN")} images. 5 second me apne aap shuru…`;
  $("go").disabled = false; $("go").classList.add("danger");
  $("go").textContent = "⏸️ Roko (5s me auto-start)";
  let n = 5;
  const iv = setInterval(() => {
    n--;
    if (n <= 0) { clearInterval(iv); start(); return; }
    $("go").textContent = `⏸️ Roko (${n}s me auto-start)`;
  }, 1000);
  $("go").addEventListener("click", start);
})();
</script>
</body>
</html>
"""

html = HTML.replace("__FFLATE__", FFLATE).replace("__WORKLIST__", WORKLIST)
out = HERE / "jee-images-downloader.html"
out.write_text(html, encoding="utf-8")
print(f"standalone: {out} ({out.stat().st_size:,} bytes)")
