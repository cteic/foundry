import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, writeSync } from 'node:fs';
import { dirname } from 'node:path';

import { acquireLock } from './file-lock.ts';
import type { Journal } from './journal.ts';

export interface FileJournalOptions<Entry> {
  path: string;
  isEntry: (value: unknown) => value is Entry;
  isDurable?: boolean;
}

export interface FileJournal<Entry> extends Journal<Entry> {
  close: () => void;
}

export class JournalCorruptError extends Error {
  constructor(path: string, line: number) {
    super(`${path} line ${String(line)} is not a valid record`);
    this.name = 'JournalCorruptError';
  }
}

export function openFileJournal<Entry>(options: FileJournalOptions<Entry>): FileJournal<Entry> {
  mkdirSync(dirname(options.path), { recursive: true, mode: 0o700 });
  const release = acquireLock(`${options.path}.lock`);
  const fd = openSync(options.path, 'a', 0o600);
  const isDurable = options.isDurable ?? true;
  let isOpen = true;
  const close = () => {
    if (!isOpen) return;
    isOpen = false;
    closeSync(fd);
    release();
    process.off('exit', close);
  };
  process.once('exit', close);
  return {
    load: () => readEntries(options),
    append: (entry) => {
      if (!isOpen) throw new Error(`${options.path} is closed`);
      writeSync(fd, `${JSON.stringify(entry)}\n`);
      if (isDurable) fsyncSync(fd);
    },
    close,
  };
}

function readEntries<Entry>(options: FileJournalOptions<Entry>): Entry[] {
  const text = readFileSync(options.path, 'utf8');
  const lines = text.split('\n');
  const isTorn = !text.endsWith('\n') && text !== '';
  const entries: Entry[] = [];
  lines.forEach((line, index) => {
    if (line === '') return;
    const parsed = parseLine(line);
    if (options.isEntry(parsed)) entries.push(parsed);
    else if (!(isTorn && index === lines.length - 1))
      throw new JournalCorruptError(options.path, index + 1);
  });
  return entries;
}

function parseLine(line: string): unknown {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
}
