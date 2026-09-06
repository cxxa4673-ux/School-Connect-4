// Throwaway mock of the two GoTrue endpoints the server's Supabase email
// fallback uses (/auth/v1/otp, /auth/v1/verify, /auth/v1/recover). Run with:
//   node scripts/mock-gotrue.mjs 5432
// Only for local smoke-testing — never imported by the app.
import http from 'node:http';

const port = Number(process.argv[2] || 5432);
const accepted = new Map(); // email -> token

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${port}`);
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const json = body ? JSON.parse(body) : {};
    const send = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    };
    if (url.pathname === '/auth/v1/otp' && req.method === 'POST') {
      accepted.set(json.email, `otp-${json.email}`);
      return send(200, {});
    }
    if (url.pathname === '/auth/v1/recover' && req.method === 'POST') {
      accepted.set(json.email, `rec-${json.email}`);
      return send(200, {});
    }
    if (url.pathname === '/auth/v1/verify' && req.method === 'POST') {
      const expected = accepted.get(json.email) || '';
      const isRecovery = json.type === 'recovery';
      const expectedToken = isRecovery ? `rec-${json.email}` : `otp-${json.email}`;
      if (json.token === expectedToken) {
        return send(200, {
          access_token: 'mock-access',
          user: { id: `mock-user-${json.email}` },
        });
      }
      return send(400, { msg: 'Invalid token', error_code: 'otp_expired' });
    }
    if (url.pathname === '/auth/v1/settings') {
      return send(200, { external: { google: true, phone: false } });
    }
    send(404, { msg: 'not found' });
  });
});

server.listen(port, () => console.log(`mock gotrue on :${port}`));
