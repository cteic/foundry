import { describe, expect, it } from 'vitest';

import { flagSentences } from './collect.ts';
import { parseSuggestions, SuggestError, systemPrompt, userPrompt } from './suggest.ts';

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
        source: 'It just probably works.',
        problems: [
          'filler: "just" is filler. Delete it',
          'hedge: "probably" hedges. State the fact, or say what is unverified',
        ],
      },
    ]);
  });

  it('keeps the source Markdown of a sentence, inline code and all', () => {
    const [item] = flagSentences({
      text: 'Simply run `pnpm test`\nbefore [the release](https://x.test).\n',
      isChanged: () => true,
      maxSentenceWords: 25,
      placeOf: place,
    });

    expect(item?.sentence).toBe('Simply run before the release.');
    expect(item?.source).toBe('Simply run `pnpm test`\nbefore [the release](https://x.test).');
  });

  it('keeps a line of code that ends the sentence, and drops comments', () => {
    const [item] = flagSentences({
      text: 'Simply run <!-- hidden note -->\n`pnpm test`\n',
      isChanged: () => true,
      maxSentenceWords: 25,
      placeOf: place,
    });

    expect(item?.source).toBe('Simply run\n`pnpm test`');
  });

  it('keeps two sentences with the same words apart', () => {
    const items = flagSentences({
      text: '[Alpha](https://a.test) simply works. [Alpha](https://b.test) simply works.\n',
      isChanged: () => true,
      maxSentenceWords: 25,
      placeOf: place,
    });

    expect(items).toHaveLength(2);
    expect(items.map((item) => item.problems.length)).toEqual([1, 1]);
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
      [
        {
          place: 'a.md:1',
          sentence: 'It just works.',
          source: 'It `just` works.',
          problems: ['filler: x'],
        },
      ],
      20
    );

    expect(prompt).toContain('Word limit per sentence: 20.');
    expect(prompt).toContain(
      '<item id="1">\n<sentence>It just works.</sentence>\n<source>It `just` works.</source>\n<problem>filler: x</problem>\n</item>'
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

  it('throws a SuggestError when the reply has no list or is not JSON', () => {
    expect(() => parseSuggestions('{}')).toThrow(SuggestError);
    expect(() => parseSuggestions('not json')).toThrow(SuggestError);
  });
});
