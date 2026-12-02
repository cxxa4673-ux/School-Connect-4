/**
 * Zero-dependency static server for the live preview (binds 0.0.0.0, supports Range for media seeking).
 *   node scripts/serve.mjs            → http://0.0.0.0:5173
 *
 *   /           final MP4 player + download button
 *   /live       live engine preview (same frame code as the renderer)
 *   /download   the MP4 as an attachment
 *   /instagram  Instagram starter kit gallery (any file + ?dl=1 downloads it)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = Number(process.env.PORT || 5173);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.css': 'text/css', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.wav': 'audio/wav', '.svg': 'image/svg+xml', '.md': 'text/markdown; charset=utf-8',
};
const ALLOWED = ['/player/', '/src/', '/assets/', '/export/', '/instagram/'];

http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  const query = new URLSearchParams((req.url || '').split('?')[1] || '');
  let attachment = null;
  if (url === '/' || url === '/index.html') url = '/player/watch.html';
  else if (url === '/live' || url === '/live/') url = '/player/index.html';
  else if (url === '/download') { url = '/export/school-connect-ad-60s.mp4'; attachment = 'School-Connect-Ad-60s.mp4'; }
  else if (url === '/instagram' || url === '/instagram/') url = '/player/instagram.html';
  if (!attachment && query.get('dl')) attachment = 'School-Connect-' + path.basename(url);
  if (!ALLOWED.some((p) => url.startsWith(p)) || url.includes('..')) { res.writeHead(404).end('not found'); return; }
  const file = path.join(ROOT, url);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404).end('not found'); return; }
    const type = TYPES[path.extname(file)] || 'application/octet-stream';
    const base = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache', 'Last-Modified': st.mtime.toUTCString() };
    if (attachment) base['Content-Disposition'] = `attachment; filename="${attachment}"`;
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      let start = range[1] ? Number(range[1]) : st.size - Number(range[2]);
      let end = range[1] && range[2] ? Number(range[2]) : st.size - 1;
      if (!range[1]) end = st.size - 1;
      if (start >= st.size || start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end(); return; }
      end = Math.min(end, st.size - 1);
      res.writeHead(206, { ...base, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { ...base, 'Content-Length': st.size });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  });
}).listen(PORT, '0.0.0.0', () => console.log(`School-Connect promo preview → http://0.0.0.0:${PORT}`));
