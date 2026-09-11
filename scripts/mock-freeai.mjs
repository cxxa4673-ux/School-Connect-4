import http from 'node:http';
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => body += c);
  req.on('end', async () => {
    let parsed = {}; try { parsed = JSON.parse(body || '{}'); } catch {}
    const url = req.url || '';
    if (url.startsWith('/v1/tts/')) {
      const text = String(parsed.text || '');
      if (text.includes('FORCE_FAIL')) {
        res.writeHead(402, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'insufficient tokens for tts model' }));
      }
      if (text.includes('SLOW')) {
        await new Promise((r) => setTimeout(r, 8000));
        return res.end(Buffer.from('ID3late'));
      }
      res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
      return res.end(Buffer.from('ID3fake-audio-bytes'));
    }
    const prompt = JSON.stringify(parsed.messages || []);
    const wantsJson = /Return ONLY valid JSON|valid JSON with|"questions"|"flashcards"/i.test(prompt);
    const content = wantsJson
      ? '{"questions":[{"question":"What is 2+2?","options":["4","4","5","6"],"answerIndex":1,"explanation":"basic addition"}]}'
      : '## Idea in one line\nTorque is $\\tau = r \\times F$.\n\n## Key points\n- Unit: N m';
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content } }], usage: { total_tokens: 42 }, model: parsed.model }));
  });
});
server.listen(8787, '127.0.0.1', () => console.log('mock upstream on 8787 (chat + tts)'));
