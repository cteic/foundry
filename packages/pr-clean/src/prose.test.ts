import { describe, expect, it } from 'vitest';

import { checkText, countWords, sentences, softTellCount } from './prose.ts';

const options = { maxSentenceWords: 25 };
const everyLine = () => true;

function checks(text: string, isChanged: (line: number) => boolean = everyLine): string[] {
  return checkText(text, isChanged, options).map((hit) => `${hit.check}:${String(hit.line)}`);
}

function words(count: number): string {
  return Array.from({ length: count }, (_value, index) => `word${String(index)}`).join(' ');
}

describe('sentences', () => {
  it('joins a sentence that wraps across lines and keeps the line of each part', () => {
    const [first, second] = sentences('One sentence that\nwraps. A second one.\n');

    expect(first?.text).toBe('One sentence that wraps.');
    expect(first?.lineOf.at(0)).toBe(1);
    expect(first?.lineOf.at(-1)).toBe(2);
    expect(second?.text).toBe('A second one.');
  });

  it('drops frontmatter, fenced code, comments, quotes, tables and HTML blocks', () => {
    const text = [
      '---',
      'title: Just a title',
      '---',
      '```sh',
      'echo just',
      '```',
      '<!-- just a comment -->',
      '> Quoted evidence is just kept.',
      '| just | a table |',
      '<details>',
      'Kept.',
    ].join('\n');

    expect(sentences(text).map((sentence) => sentence.text)).toEqual(['Kept.']);
  });

  it('keeps a fenced block open until a matching fence', () => {
    const text = ['````md', '```', 'It just works.', '````', 'Kept.'].join('\n');

    expect(sentences(text).map((sentence) => sentence.text)).toEqual(['Kept.']);
  });

  it('drops the content of literal HTML blocks', () => {
    const text = [
      '<pre>',
      'It just works.',
      '</pre>',
      '',
      '<script>',
      'simply()',
      '</script>',
      'Kept.',
    ].join('\n');

    expect(sentences(text).map((sentence) => sentence.text)).toEqual(['Kept.']);
  });

  it('drops a comment that opens after prose and keeps the prose around it', () => {
    const text = ['Before. <!-- a note', 'It just works.', 'end --> After.'].join('\n');

    expect(sentences(text).map((sentence) => sentence.text)).toEqual(['Before.', 'After.']);
  });

  it('keeps an indented continuation of a list item, and drops indented code', () => {
    const list = '- Run the command and\n    simply wait.\n';
    const code = 'Intro.\n\n    simply_run()\n';

    expect(sentences(list).map((sentence) => sentence.text)).toEqual([
      'Run the command and simply wait.',
    ]);
    expect(checks(list, (line) => line === 2)).toEqual(['filler:2']);
    expect(sentences(code).map((sentence) => sentence.text)).toEqual(['Intro.']);
  });

  it('drops a fenced block indented inside a list item', () => {
    const text = '- Example.\n\n    ```text\n    It just works.\n    ```\n';

    expect(sentences(text).map((sentence) => sentence.text)).toEqual(['Example.']);
    expect(checks(text, (line) => line === 4)).toEqual([]);
  });

  it('drops a fenced block that opens on a list marker line', () => {
    const text = '- ```ts\n  It just works.\n  ```\n- Next item.\n';

    expect(sentences(text).map((sentence) => sentence.text)).toEqual(['Next item.']);
    expect(checks(text, (line) => line === 2)).toEqual([]);
  });

  it('keeps prose after a comment opener inside inline code', () => {
    const text = 'Document the `<!--` marker. It just works.\n';

    expect(sentences(text).map((sentence) => sentence.text)).toEqual([
      'Document the marker.',
      'It just works.',
    ]);
  });

  it('drops indented code inside a list item, and keeps a list paragraph', () => {
    const code = '- Item.\n\n      It just works.\n';
    const paragraph = '- Item.\n\n  It just works.\n';

    expect(checks(code, (line) => line === 3)).toEqual([]);
    expect(checks(paragraph, (line) => line === 3)).toEqual(['filler:3']);
  });

  it('ends a sentence span at the last line of its paragraph', () => {
    const [hit] = checkText('Simply run\n`pnpm test`\n', everyLine, options);

    expect(hit?.sentence).toMatchObject({ line: 1, lastLine: 2 });
  });

  it('checks a sentence when only a line of code after it changed', () => {
    expect(checks('Simply run\n`pnpm test`\n', (line) => line === 2)).toEqual(['filler:1']);
    expect(checks('It just works.\n\nNew.\n`code`\n', (line) => line === 4)).toEqual([]);
  });

  it('ends a sentence before a typographic closing quote', () => {
    const text = '\u201cIt is just fine.\u201d\nChanged sentence here.\n';

    expect(sentences(text)).toHaveLength(2);
    expect(checks(text, (line) => line === 2)).toEqual([]);
  });

  it('handles a line longer than the function argument limit', () => {
    const text = `${'a'.repeat(300_000)}.\n\nNew text.\n`;

    expect(() => checkText(text, (line) => line === 3, options)).not.toThrow();
  });

  it('starts a new sentence at each list item and heading', () => {
    const text = '# Title\n- first item\n- second item\n';

    expect(sentences(text).map((sentence) => sentence.text)).toEqual([
      'Title',
      'first item',
      'second item',
    ]);
  });

  it('does not end a sentence at e.g. or i.e.', () => {
    expect(sentences('Use a flag, e.g. the base. Done.')).toHaveLength(2);
  });

  it('strips inline code, link targets and emphasis', () => {
    const [sentence] = sentences('Run `pnpm just` and read [the **docs**](https://x.test/just).');

    expect(sentence?.text).toBe('Run and read the docs.');
  });
});

describe('countWords', () => {
  it('counts tokens that hold a letter or a digit', () => {
    expect(countWords('Two words - 3')).toBe(3);
  });
});

describe('checkText', () => {
  it.each([
    ['just', 'It just works.'],
    ['simply', 'Simply run it.'],
    ['quite', 'It is quite fast.'],
    ['essentially', 'It is essentially done.'],
    ['generally', 'It generally passes.'],
  ])('flags the filler word "%s"', (_word, text) => {
    expect(checks(text)).toEqual(['filler:1']);
  });

  it.each([
    ['probably', 'The build probably fails.'],
    ['I think', 'I think the cache is cold.'],
    ['seems to', 'The test seems to flake.'],
    ['sort of', 'It sort of works.'],
  ])('flags the hedge "%s"', (_phrase, text) => {
    expect(checks(text)).toEqual(['hedge:1']);
  });

  it('passes plain technical prose, including real conditions', () => {
    expect(checks('The build might fail when the cache is cold. Adjust the base ref.')).toEqual([]);
  });

  it('does not flag words inside larger words', () => {
    expect(checks('Justify the adjustment. The generalist quits.')).toEqual([]);
  });

  it('flags a sentence over the word limit at its first line', () => {
    expect(checks(`${words(13)}\n${words(13)}.`)).toEqual(['long-sentence:1']);
    expect(checks(`${words(25)}.`)).toEqual([]);
  });

  it('honours a different word limit', () => {
    expect(checkText(`${words(21)}.`, everyLine, { maxSentenceWords: 20 })).toHaveLength(1);
  });

  it('reports a filler on the line it sits on', () => {
    expect(checks('A sentence that\nis just wrapped.')).toEqual(['filler:2']);
  });

  it('checks only sentences that touch a changed line', () => {
    const text = 'Old text is just here.\n\nNew text is fine.\nAnd it simply continues.';

    expect(checks(text, (line) => line >= 3)).toEqual(['filler:4']);
  });

  it('checks the whole of a sentence when only part of it changed', () => {
    expect(checks('It is just a\nwrapped line.', (line) => line === 2)).toEqual(['filler:1']);
  });

  it('skips a line that holds the allow marker', () => {
    expect(checks('It just works. <!-- pr-clean-allow -->')).toEqual([]);
  });

  it('flags a dense run of soft tells over enough words', () => {
    const tell = 'But is this fast, cheap and good?';
    const plain = `${words(20)}.`;
    const text = Array.from({ length: 12 }, () => `${tell} ${plain}`).join('\n\n');

    expect(checks(text)).toContain('tells:1');
  });

  it('ignores soft tells in short text', () => {
    expect(checks('But is this fast, cheap and good?')).toEqual([]);
  });
});

describe('softTellCount', () => {
  it('counts the patterns ported from the tells scanner', () => {
    expect(softTellCount("It's not just fast")).toBe(1);
    expect(softTellCount('Is it fast?')).toBe(1);
    expect(softTellCount('red, green and blue')).toBe(1);
    expect(softTellCount("Here's why it matters")).toBe(1);
    expect(softTellCount("That's the point")).toBe(1);
    expect(softTellCount('The cache refreshes on boot')).toBe(0);
  });
});
