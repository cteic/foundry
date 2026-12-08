import { closeSync, openSync, readFileSync, unlinkSync, writeSync } from 'node:fs';
import { hostname } from 'node:os';

/** Thrown when another live process already holds the lock: two writers would each miss the other's records. */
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

/**
 * Takes an exclusive lock file next to a journal, or throws. A lock left by a process that is no
 * longer running on this host is taken over. A lock from another host is never taken over,
 * because this process cannot tell whether that one is alive.
 */
export function acquireLock(path: string): () => void {
  const owner: LockOwner = { pid: process.pid, host: hostname() };
  if (!tryCreate(path, owner)) {
    const holder = readOwner(path);
    if (holder !== undefined && (holder.host !== owner.host || isRunning(holder.pid))) {
      throw new JournalLockedError(path, `pid ${String(holder.pid)} on ${holder.host}`);
    }
    unlinkSync(path);
    if (!tryCreate(path, owner))
      throw new JournalLockedError(path, 'a process that raced this one');
  }
  return () => {
    const holder = readOwner(path);
    if (holder?.pid === owner.pid && holder.host === owner.host) unlinkSync(path);
  };
}

function tryCreate(path: string, owner: LockOwner): boolean {
  let fd: number;
  try {
    fd = openSync(path, 'wx', 0o600);
  } catch (error) {
    if (isCode(error, 'EEXIST')) return false;
    throw error;
  }
  writeSync(fd, JSON.stringify(owner));
  closeSync(fd);
  return true;
}

function readOwner(path: string): LockOwner | undefined {
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
    if (typeof parsed !== 'object' || parsed === null) return undefined;
    const pid = 'pid' in parsed ? parsed.pid : undefined;
    const host = 'host' in parsed ? parsed.host : undefined;
    return typeof pid === 'number' && typeof host === 'string' ? { pid, host } : undefined;
  } catch {
    return undefined;
  }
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
