export type NoticeTone = 'info' | 'success' | 'warning' | 'danger';
export type NoticeRole = 'status' | 'alert';

const TONE_ROLES: Record<NoticeTone, NoticeRole> = {
  info: 'status',
  success: 'status',
  warning: 'status',
  danger: 'alert',
};

const TONE_WORDS: Record<NoticeTone, string> = {
  info: 'Information',
  success: 'Success',
  warning: 'Warning',
  danger: 'Error',
};

/**
 * The live region role for a notice. Only `danger` interrupts the screen reader with `alert`; the
 * rest wait their turn with `status`. A notice that is not live gets no role.
 */
export function noticeRole(tone: NoticeTone, isLive: boolean): NoticeRole | undefined {
  return isLive ? TONE_ROLES[tone] : undefined;
}

/** The word read before the message, so the tone does not rely on colour alone. */
export function noticeToneWord(tone: NoticeTone): string {
  return TONE_WORDS[tone];
}
