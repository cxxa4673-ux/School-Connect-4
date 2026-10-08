import { describe, expect, it } from 'vitest';
import { resolveRequestOrigin } from '../requestOrigin';

describe('resolveRequestOrigin', () => {
  it('uses the public request host when a same-origin GET has no Origin header', () => {
    expect(
      resolveRequestOrigin({
        protocol: 'https',
        host: 'school-connect.example.com',
        configuredOrigins: ['http://localhost:3000', 'https://school-connect.example.com'],
        production: true,
      })
    ).toBe('https://school-connect.example.com');
  });

  it('prefers the browser origin when a request serves a custom domain', () => {
    expect(
      resolveRequestOrigin({
        headerOrigin: 'https://custom.example.com/',
        protocol: 'https',
        host: 'school-connect.vercel.app',
        configuredOrigins: ['http://localhost:3000'],
        production: true,
      })
    ).toBe('https://custom.example.com');
  });

  it('never reports a loopback origin in production', () => {
    expect(
      resolveRequestOrigin({
        headerOrigin: 'http://localhost:5173',
        protocol: 'http',
        host: '127.0.0.1:3000',
        configuredOrigins: ['http://localhost:3000'],
        production: true,
      })
    ).toBe('');
  });

  it('keeps the first local origin for development requests', () => {
    expect(
      resolveRequestOrigin({
        protocol: 'http',
        host: 'localhost:5173',
        configuredOrigins: ['http://localhost:3000'],
        production: false,
      })
    ).toBe('http://localhost:5173');
  });

  it('ignores invalid, non-HTTP and credential-bearing origins', () => {
    expect(
      resolveRequestOrigin({
        headerOrigin: 'javascript:alert(1)',
        protocol: 'file',
        host: 'school-connect.example.com',
        configuredOrigins: ['https://user:secret@example.com/path'],
        production: true,
      })
    ).toBe('');
  });
});
