import { SECRET_KEY_PATTERN, type SecretRegistry } from './secrets.ts';

export interface AuditSink {
  write: (line: string) => void;
}

export interface AuditLogOptions {
  sink: AuditSink;
  secrets: SecretRegistry;
  clock?: () => Date;
}

export interface AuditLog {
  record: (event: string, fields?: Record<string, unknown>) => void;
}

const MAX_DEPTH = 16;

export function createAuditLog(options: AuditLogOptions): AuditLog {
  const clock = options.clock ?? (() => new Date());
  return {
    record(event, fields = {}) {
      const at = clock().toISOString();
      const entry = { at, event, ...redactKeys(fields, 0) };
      const line = JSON.stringify(options.secrets.redactValue(entry));
      if (options.secrets.findIn(line).length === 0) {
        options.sink.write(line);
        return;
      }
      const failure = JSON.stringify({ at, event: 'redaction_failed' });
      if (options.secrets.findIn(failure).length === 0) options.sink.write(failure);
    },
  };
}

function redactKeys(value: Record<string, unknown>, depth: number): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      SECRET_KEY_PATTERN.test(key) ? '[redacted]' : redactValue(item, depth + 1, key),
    ])
  );
}

function redactValue(value: unknown, depth: number, key = ''): unknown {
  if (depth > MAX_DEPTH) return '[too deep]';
  if (value instanceof Error) return { name: value.name };
  if (typeof value === 'function') return undefined;
  if (typeof value !== 'object' || value === null) return value;
  if ('toJSON' in value && typeof value.toJSON === 'function') {
    const normalised: unknown = Reflect.apply(value.toJSON, value, [key]);
    return redactValue(normalised, depth + 1);
  }
  if (Array.isArray(value)) return value.map((item: unknown) => redactValue(item, depth + 1));
  return redactKeys(Object.fromEntries(Object.entries(value)), depth);
}
