/**
 * Durable, synchronous storage for ledger records. `append` returns only once the record is
 * stored, so a record written before an `await` is never lost to a crash after it.
 */
export interface Journal<Entry> {
  load: () => Entry[];
  append: (entry: Entry) => void;
}

export interface MemoryJournal<Entry> extends Journal<Entry> {
  readonly entries: readonly Entry[];
}

/** A journal that lives as long as the process. For tests, or a server that keeps no state. */
export function memoryJournal<Entry>(initial: readonly Entry[] = []): MemoryJournal<Entry> {
  const entries = [...initial];
  return {
    entries,
    load: () => [...entries],
    append: (entry) => {
      entries.push(entry);
    },
  };
}
