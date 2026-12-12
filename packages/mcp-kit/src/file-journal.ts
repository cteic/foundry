import {
  closeSync,
  fsyncSync,
  ftruncateSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeSync,
} from 'node:fs';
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

const NEWLINE = 0x0a;

export function openFileJournal<Entry>(options: FileJournalOptions<Entry>): FileJournal<Entry> {
  const directory = dirname(options.path);
  const created = mkdirSync(directory, { recursive: true, mode: 0o700 });
  const release = acquireLock(`${options.path}.lock`);
  const isDurable = options.isDurable ?? true;
  let fd: number;
  try {
    fd = openSync(options.path, 'a+', 0o600);
    repairTail(fd, options);
    if (isDurable) syncDirectories(directory, created);
  } catch (error) {
    release();
    throw error;
  }
  let isOpen = true;
  let failure: unknown;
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
      if (failure !== undefined) {
        throw new Error(`${options.path} has a partial record; reopen it to repair`, {
          cause: failure,
        });
      }
      try {
        writeAll(fd, Buffer.from(`${JSON.stringify(entry)}\n`, 'utf8'));
        if (isDurable) fsyncSync(fd);
      } catch (error) {
        failure = error ?? new Error('append failed');
        throw error;
      }
    },
    close,
  };
}

function writeAll(fd: number, buffer: Buffer): void {
  let offset = 0;
  while (offset < buffer.length) {
    const written = writeSync(fd, buffer, offset);
    if (written <= 0) throw new Error('journal write stored no bytes');
    offset += written;
  }
}

function repairTail<Entry>(fd: number, options: FileJournalOptions<Entry>): void {
  const bytes = readFileSync(fd);
  if (bytes.length === 0 || bytes[bytes.length - 1] === NEWLINE) return;
  const start = bytes.lastIndexOf(NEWLINE) + 1;
  const parsed = parseLine(bytes.subarray(start).toString('utf8'));
  if (parsed.ok && options.isEntry(parsed.value)) {
    writeAll(fd, Buffer.from('\n', 'utf8'));
  } else {
    ftruncateSync(fd, start);
  }
  fsyncSync(fd);
}

function syncDirectories(directory: string, created: string | undefined): void {
  if (process.platform === 'win32') return;
  const directories = [directory];
  if (created !== undefined) {
    for (let current = directory; current !== dirname(created); current = dirname(current)) {
      directories.push(dirname(current));
    }
  }
  for (const path of directories) {
    const fd = openSync(path, 'r');
    try {
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  }
}

function readEntries<Entry>(options: FileJournalOptions<Entry>): Entry[] {
  const text = readFileSync(options.path, 'utf8');
  const lines = text.split('\n');
  const isTorn = !text.endsWith('\n') && text !== '';
  const entries: Entry[] = [];
  lines.forEach((line, index) => {
    if (line === '') return;
    const parsed = parseLine(line);
    if (parsed.ok && options.isEntry(parsed.value)) entries.push(parsed.value);
    else if (!(isTorn && index === lines.length - 1))
      throw new JournalCorruptError(options.path, index + 1);
  });
  return entries;
}

type Parsed = { ok: true; value: unknown } | { ok: false };

function parseLine(line: string): Parsed {
  try {
    const value: unknown = JSON.parse(line);
    return { ok: true, value };
  } catch {
    return { ok: false };
  }
}
