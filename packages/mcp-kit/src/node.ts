import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import type { AuditSink } from './audit.ts';

export function fileAuditSink(path: string): AuditSink {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  return {
    write: (line) => {
      appendFileSync(path, `${line}\n`, { encoding: 'utf8', mode: 0o600 });
    },
  };
}
