export interface Journal<Entry> {
  load: () => Entry[];
  append: (entry: Entry) => void;
}

export interface MemoryJournal<Entry> extends Journal<Entry> {
  readonly entries: readonly Entry[];
}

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
