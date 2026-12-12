import { isRecord } from './json.ts';

export type ReleaseEvidence = 'never_sent' | 'definitive_failure';

export type BudgetRecord =
  | { type: 'reserve'; key: string; sessionId: string; period: string; amount: string; at: string }
  | { type: 'commit'; key: string; amount: string; at: string }
  | { type: 'release'; key: string; evidence: ReleaseEvidence; at: string }
  | { type: 'unknown'; key: string; at: string };

const AMOUNT = /^(0|[1-9][0-9]*)$/;

function hasStrings(value: Record<string, unknown>, keys: string[]): boolean {
  return keys.every((key) => typeof value[key] === 'string');
}

export function isBudgetRecord(value: unknown): value is BudgetRecord {
  if (!isRecord(value) || !hasStrings(value, ['type', 'key', 'at'])) return false;
  switch (value.type) {
    case 'reserve':
      return (
        hasStrings(value, ['sessionId', 'period', 'amount']) && AMOUNT.test(String(value.amount))
      );
    case 'commit':
      return typeof value.amount === 'string' && AMOUNT.test(value.amount);
    case 'release':
      return value.evidence === 'never_sent' || value.evidence === 'definitive_failure';
    case 'unknown':
      return true;
    default:
      return false;
  }
}

export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}
