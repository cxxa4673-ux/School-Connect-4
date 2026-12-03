import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it } from 'vitest';

// These are transitive dependencies of Firebase and the AI SDK. Exercise a
// real local handshake when their lockfile versions change, without reaching
// either external service or requiring credentials.
const require = createRequire(import.meta.url);
const Faye = require('faye-websocket');
const { WebSocket, WebSocketServer } = require('ws');
let server: Server | undefined;

async function listen(): Promise<number> {
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  return (server!.address() as { port: number }).port;
}

afterEach(async () => {
  if (server?.listening) await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve()));
  server = undefined;
});

describe('WebSocket dependency compatibility', () => {
  it('exchanges messages between the Firebase WebSocket client and a ws server', async () => {
    server = createServer();
    const wss = new WebSocketServer({ server });
    wss.on('connection', (socket: any) => socket.on('message', (data: Buffer) => socket.send(`echo:${data}`)));
    const port = await listen();
    const received = await new Promise<string>((resolve, reject) => {
      const client = new Faye.Client(`ws://127.0.0.1:${port}`);
      client.on('error', reject);
      client.on('open', () => client.send('hello'));
      client.on('message', (event: { data: string }) => { client.close(); resolve(event.data); });
    });
    expect(received).toBe('echo:hello');
    await new Promise<void>((resolve) => wss.close(() => resolve()));
  });

  it('exchanges messages between a ws client and a Faye WebSocket server', async () => {
    server = createServer();
    server.on('upgrade', (request, socket, head) => {
      if (!Faye.isWebSocket(request)) return socket.destroy();
      const connection = new Faye(request, socket, head);
      connection.on('message', (event: { data: string }) => connection.send(`echo:${event.data}`));
    });
    const port = await listen();
    const received = await new Promise<string>((resolve, reject) => {
      const client = new WebSocket(`ws://127.0.0.1:${port}`);
      client.on('error', reject);
      client.on('open', () => client.send('hello'));
      client.on('message', (data: Buffer) => { client.close(); resolve(data.toString()); });
    });
    expect(received).toBe('echo:hello');
  });
});
