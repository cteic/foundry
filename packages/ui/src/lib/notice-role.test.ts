import { expect, it } from 'vitest';

import { noticeRole, noticeToneWord, type NoticeRole, type NoticeTone } from './notice-role.js';

it.each<[NoticeTone, NoticeRole, string]>([
  ['info', 'status', 'Information'],
  ['success', 'status', 'Success'],
  ['warning', 'status', 'Warning'],
  ['danger', 'alert', 'Error'],
])('gives a live %s notice the %s role and the word %s', (tone, role, word) => {
  expect(noticeRole(tone, true)).toBe(role);
  expect(noticeToneWord(tone)).toBe(word);
});

it.each<NoticeTone>(['info', 'danger'])('gives a %s notice that is not live no role', (tone) => {
  expect(noticeRole(tone, false)).toBeUndefined();
});
