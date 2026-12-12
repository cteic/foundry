import { randomUUID } from 'node:crypto';
import { closeSync, linkSync, openSync, readFileSync, unlinkSync, writeSync } from 'node:fs';
import { hostname } from 'node:os';

export class JournalLockedError extends Error {
  readonly holder: string;

  constructor(path: string, holder: string) {
    super(`${path} is held by another process (${holder}); run one server per state directory`);
    this.name = 'JournalLockedError';
    this.holder = holder;
  }
}

interface LockOwner {
  pid: number;
  host: string;
}

type OwnerRecord = LockOwner | 'missing' | 'unreadable';

export function acquireLock(path: string): () => void {
  const owner: LockOwner = { pid: process.pid, host: hostname() };
  if (!tryCreate(path, owner)) takeOver(path, owner);
  return () => {
    if (isSameOwner(readOwner(path), owner)) unlinkSync(path);
  };
}

function takeOver(path: string, owner: LockOwner): void {
  const first = readOwner(path);
  if (first !== 'missing') assertAbandoned(path, owner, first);
  const breakPath = `${path}.break`;
  if (!tryCreate(breakPath, owner)) {
    const breaker = readOwner(breakPath);
    const isLive = typeof breaker === 'object' && isAlive(breaker, owner);
    throw new JournalLockedError(
      path,
      isLive
        ? 'a process taking over a stale lock'
        : `an unfinished takeover; remove ${breakPath} if no server is running`
    );
  }
  try {
    const holder = readOwner(path);
    if (holder !== 'missing') {
      assertAbandoned(path, owner, holder);
      unlinkSync(path);
    }
    if (!tryCreate(path, owner)) {
      throw new JournalLockedError(path, 'a process that raced this one');
    }
  } finally {
    unlinkSync(breakPath);
  }
}

function assertAbandoned(path: string, owner: LockOwner, holder: LockOwner | 'unreadable'): void {
  if (holder === 'unreadable') {
    throw new JournalLockedError(
      path,
      'an owner record that cannot be read; remove the lock if no server is running'
    );
  }
  if (isAlive(holder, owner)) {
    throw new JournalLockedError(path, `pid ${String(holder.pid)} on ${holder.host}`);
  }
}

function isAlive(holder: LockOwner, owner: LockOwner): boolean {
  return holder.host !== owner.host || isRunning(holder.pid);
}

function tryCreate(path: string, owner: LockOwner): boolean {
  const draft = `${path}.${String(process.pid)}.${randomUUID()}.tmp`;
  const fd = openSync(draft, 'wx', 0o600);
  try {
    try {
      writeSync(fd, JSON.stringify(owner));
    } finally {
      closeSync(fd);
    }
    linkSync(draft, path);
    return true;
  } catch (error) {
    if (isCode(error, 'EEXIST')) return false;
    throw error;
  } finally {
    unlinkSync(draft);
  }
}

function readOwner(path: string): OwnerRecord {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if (isCode(error, 'ENOENT')) return 'missing';
    throw error;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== 'object' || parsed === null) return 'unreadable';
    const pid = 'pid' in parsed ? parsed.pid : undefined;
    const host = 'host' in parsed ? parsed.host : undefined;
    return typeof pid === 'number' && typeof host === 'string' ? { pid, host } : 'unreadable';
  } catch {
    return 'unreadable';
  }
}

function isSameOwner(record: OwnerRecord, owner: LockOwner): boolean {
  return typeof record === 'object' && record.pid === owner.pid && record.host === owner.host;
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return isCode(error, 'EPERM');
  }
}

function isCode(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}
