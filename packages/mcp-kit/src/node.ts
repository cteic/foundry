import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import type { AuditSink } from './audit.ts';

export { JournalLockedError } from './file-lock.ts';
export {
  JournalCorruptError,
  openFileJournal,
  type FileJournal,
  type FileJournalOptions,
} from './file-journal.ts';

/** An audit sink that appends to a file with mode 600 in a directory with mode 700. */
export function fileAuditSink(path: string): AuditSink {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  return {
    write: (line) => {
      appendFileSync(path, `${line}\n`, { encoding: 'utf8', mode: 0o600 });
    },
  };
}
