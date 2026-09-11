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
    // Concatenate the message contents (not the escaped JSON) so the shapes
    // below can be matched literally.
    const prompt = (parsed.messages || []).map((m) => String((m && m.content) || '')).join('\n');
    // Two JSON shapes, so both the quiz and the flashcard path get exercised.
    // The quiz payload deliberately repeats an option — the server must dedupe
    // it and still mark the right answer.
    if (prompt.includes('"flashcards"')) {
      const content = JSON.stringify({
        flashcards: [
          { front: 'SI unit of torque?', back: 'newton metre (N m)', formula: '\\tau = rF\\sin\\theta', difficulty: 'High Yield' },
          { front: 'Torque zero kab hota hai?', back: 'Jab force axis se guzre ya theta 0 ho', difficulty: 'Tricky Concept' },
          { front: '', back: 'no front — must be dropped' },
        ],
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ choices: [{ message: { content } }], usage: { total_tokens: 42 }, model: parsed.model }));
    }
    if (prompt.includes('"questions"')) {
      const content = JSON.stringify({
        questions: [
          { question: 'What is 2+2?', options: ['4', '4', '5', '6'], answerIndex: 1, explanation: 'basic addition' },
          { question: 'What is 2+2?', options: ['3', '4'], answerIndex: 1, explanation: 'duplicate question — must be dropped' },
          { question: 'SI unit of force?', options: ['newton'], answerIndex: 0 },
        ],
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ choices: [{ message: { content } }], usage: { total_tokens: 42 }, model: parsed.model }));
    }
    const content = '## Idea in one line\nTorque is $\\tau = r \\times F$.\n\n## Key points\n- Unit: N m';
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content } }], usage: { total_tokens: 42 }, model: parsed.model }));
  });
});
server.listen(8787, '127.0.0.1', () => console.log('mock upstream on 8787 (chat + tts)'));
