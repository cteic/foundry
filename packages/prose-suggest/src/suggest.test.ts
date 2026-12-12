import { describe, expect, it } from 'vitest';

import { flagSentences } from './collect.ts';
import { parseSuggestions, systemPrompt, userPrompt } from './suggest.ts';

const place = (line: number) => `doc.md:${String(line)}`;

describe('flagSentences', () => {
  it('lists each flagged sentence once with every problem in it', () => {
    const items = flagSentences({
      text: 'It just probably works.\n\nThis one is fine.\n',
      isChanged: () => true,
      maxSentenceWords: 25,
      placeOf: place,
    });

    expect(items).toEqual([
      {
        place: 'doc.md:1',
        sentence: 'It just probably works.',
        problems: [
          'filler: "just" is filler. Delete it',
          'hedge: "probably" hedges. State the fact, or say what is unverified',
        ],
      },
    ]);
  });

  it('skips sentences on unchanged lines', () => {
    expect(
      flagSentences({
        text: 'It just works.\n\nNew line.\n',
        isChanged: (line) => line === 3,
        maxSentenceWords: 25,
        placeOf: place,
      })
    ).toEqual([]);
  });
});

describe('userPrompt', () => {
  it('numbers the items and states the word limit', () => {
    const prompt = userPrompt(
      [{ place: 'a.md:1', sentence: 'It just works.', problems: ['filler: x'] }],
      20
    );

    expect(prompt).toContain('Word limit per sentence: 20.');
    expect(prompt).toContain(
      '<item id="1">\n<sentence>It just works.</sentence>\n<problem>filler: x</problem>\n</item>'
    );
  });

  it('keeps the system prompt free of em dashes', () => {
    expect(systemPrompt).not.toContain('—');
  });
});

describe('parseSuggestions', () => {
  it('reads the suggestions and drops malformed entries', () => {
    const text = JSON.stringify({ suggestions: [{ id: 1, rewrite: 'It works.' }, { id: 'x' }] });

    expect(parseSuggestions(text)).toEqual([{ id: 1, rewrite: 'It works.' }]);
  });

  it('throws when the reply has no list', () => {
    expect(() => parseSuggestions('{}')).toThrow('no suggestions list');
  });
});
