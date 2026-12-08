import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { createAuditLog } from './audit.ts';
import { fileAuditSink } from './node.ts';
import { SecretRegistry } from './secrets.ts';
import { assertFileHasNoSecrets, assertNoSecrets } from './testing.ts';

const apiKey = 'sk_test_51abcDEF+/xyz';

function createRegistry(): SecretRegistry {
  const secrets = new SecretRegistry();
  secrets.add('api_key', apiKey);
  return secrets;
}

describe('SecretRegistry', () => {
  it.each([
    ['raw', apiKey],
    ['URL-encoded', encodeURIComponent(apiKey)],
    ['base64', btoa(apiKey)],
    ['base64url', btoa(apiKey).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')],
    ['hex', Buffer.from(apiKey).toString('hex')],
  ])('finds and redacts the %s form', (_name, form) => {
    const secrets = createRegistry();
    const text = `GET /v1?k=${form} 200`;

    expect(secrets.findIn(text)).toEqual(['api_key']);
    expect(secrets.redact(text)).toBe('GET /v1?k=[redacted:api_key] 200');
  });

  it('refuses a value too short to hold or to match safely', () => {
    expect(() => {
      new SecretRegistry().add('pin', '1234');
    }).toThrow(/shorter than 8/);
  });
});

describe('createAuditLog', () => {
  it('never writes a registered secret, by key name or by value', () => {
    const lines: string[] = [];
    const audit = createAuditLog({
      secrets: createRegistry(),
      sink: { write: (line) => lines.push(line) },
      clock: () => new Date('2026-12-08T10:00:00Z'),
    });

    audit.record('upstream_call', {
      url: `https://api.example/v1?key=${apiKey}`,
      headers: { authorization: 'Bearer anything', accept: 'json' },
      amount: 1_998n,
      error: new Error(`failed with ${apiKey}`),
    });

    expect(JSON.parse(lines[0] ?? '')).toEqual({
      at: '2026-12-08T10:00:00.000Z',
      event: 'upstream_call',
      url: 'https://api.example/v1?key=[redacted:api_key]',
      headers: { authorization: '[redacted]', accept: 'json' },
      amount: '1998',
      error: { name: 'Error' },
    });
  });

  it('leaves no secret in an audit file, checked by the test helper', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'mcp-kit-audit-')), 'audit.jsonl');
    const secrets = createRegistry();
    const audit = createAuditLog({ secrets, sink: fileAuditSink(path) });

    audit.record('call', { echoed: btoa(apiKey), nested: [{ token: apiKey }] });

    expect(() => {
      assertFileHasNoSecrets(path, secrets);
    }).not.toThrow();
    expect(readFileSync(path, 'utf8')).toContain('[redacted');
  });

  it('names the secret, never its value, when a check fails', () => {
    expect(() => {
      assertNoSecrets(`leaked ${apiKey}`, createRegistry(), 'transcript');
    }).toThrow('transcript contains secrets: api_key');
  });
});
