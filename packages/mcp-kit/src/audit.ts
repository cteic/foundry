import { SECRET_KEY_PATTERN, type SecretRegistry } from './secrets.ts';

/** Where audit lines go. Synchronous, so a line is written before the next step runs. */
export interface AuditSink {
  write: (line: string) => void;
}

export interface AuditLogOptions {
  sink: AuditSink;
  secrets: SecretRegistry;
  clock?: () => Date;
}

export interface AuditLog {
  /** Writes one JSON line. Secret-named keys and every registered secret value are redacted. */
  record: (event: string, fields?: Record<string, unknown>) => void;
}

const MAX_DEPTH = 16;

/**
 * An append-only audit log that never writes a registered secret. Values are redacted twice: by
 * key name, then by value in every encoding the registry knows. If a secret still survives, the
 * line is dropped and a `redaction_failed` line is written in its place.
 */
export function createAuditLog(options: AuditLogOptions): AuditLog {
  const clock = options.clock ?? (() => new Date());
  return {
    record(event, fields = {}) {
      const entry = { at: clock().toISOString(), event, ...redactKeys(fields, 0) };
      const line = options.secrets.redact(JSON.stringify(entry, jsonSafe));
      if (options.secrets.findIn(line).length > 0) {
        options.sink.write(JSON.stringify({ at: entry.at, event: 'redaction_failed' }));
        return;
      }
      options.sink.write(line);
    },
  };
}

function redactKeys(value: Record<string, unknown>, depth: number): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      SECRET_KEY_PATTERN.test(key) ? '[redacted]' : redactValue(item, depth + 1),
    ])
  );
}

function redactValue(value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) return '[too deep]';
  if (value instanceof Error) return { name: value.name };
  if (Array.isArray(value)) return value.map((item: unknown) => redactValue(item, depth + 1));
  if (typeof value === 'object' && value !== null && !(value instanceof Date)) {
    return redactKeys(Object.fromEntries(Object.entries(value)), depth);
  }
  return value;
}

function jsonSafe(_key: string, value: unknown): unknown {
  return typeof value === 'bigint' ? value.toString() : value;
}
