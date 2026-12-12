import type Anthropic from '@anthropic-ai/sdk';

import type { Flagged } from './collect.ts';

export interface Suggestion {
  id: number;
  rewrite: string;
}

export const defaultModel = 'claude-opus-5-5';

// An expected way for a suggestion request to end without suggestions: a
// refusal, a reply cut off at max_tokens, or a reply that is not the schema.
export class SuggestError extends Error {}

// The writing rules the prose check enforces, plus the ones only a reader can
// judge: verdict first, one claim per sentence, active voice, a named actor.
export const systemPrompt = `You rewrite sentences from engineering documents, commit messages and pull request descriptions so they read plainly.

Rules for every rewrite:
- Keep every technical fact, name, number and condition. Never change what the sentence claims.
- One claim per sentence. Prose sentences stay at or under the word limit you are given. Split a long sentence into two or three.
- Active voice. Name the actor.
- Delete filler words: just, simply, quite, essentially, generally.
- Do not hedge. State the fact, or say plainly what is unverified.
- Use the plain word: "use", not "utilise"; "before", not "prior to".
- Never use an em dash. Use a colon, a full stop or commas.
- Do not credit any AI tool.
- Keep Markdown links and inline code exactly as the source has them.

Each item holds the sentence as a lint check read it, the Markdown source lines it came from, and the problems the check found. Rewrite the sentence as Markdown: keep its inline code, links and emphasis from the source, and leave the other sentences on those lines out. Fix those problems, and apply the rules above to the rest of the sentence. Return one rewrite per item, keyed by its id.`;

const outputSchema = {
  type: 'object',
  properties: {
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'integer' }, rewrite: { type: 'string' } },
        required: ['id', 'rewrite'],
        additionalProperties: false,
      },
    },
  },
  required: ['suggestions'],
  additionalProperties: false,
};

export function userPrompt(items: readonly Flagged[], maxSentenceWords: number): string {
  const listed = items.map((item, index) =>
    [
      `<item id="${String(index + 1)}">`,
      `<sentence>${item.sentence}</sentence>`,
      `<source>${item.source}</source>`,
      ...item.problems.map((problem) => `<problem>${problem}</problem>`),
      '</item>',
    ].join('\n')
  );
  return [`Word limit per sentence: ${String(maxSentenceWords)}.`, '', ...listed].join('\n');
}

function isSuggestion(value: unknown): value is Suggestion {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'number' &&
    'rewrite' in value &&
    typeof value.rewrite === 'string'
  );
}

export function parseSuggestions(text: string): Suggestion[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new SuggestError('The model reply is not JSON.');
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('suggestions' in parsed) ||
    !Array.isArray(parsed.suggestions)
  ) {
    throw new SuggestError('The model reply has no suggestions list.');
  }
  const list: unknown[] = parsed.suggestions;
  return list.filter(isSuggestion);
}

export interface SuggestOptions {
  model: string;
  maxSentenceWords: number;
}

export async function suggest(
  client: Anthropic,
  items: readonly Flagged[],
  options: SuggestOptions
): Promise<Suggestion[]> {
  const response = await client.beta.messages.create({
    model: options.model,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: outputSchema } },
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt(items, options.maxSentenceWords) }],
  });
  if (response.stop_reason === 'refusal') {
    throw new SuggestError('The model declined the request.');
  }
  if (response.stop_reason === 'max_tokens') {
    throw new SuggestError('The reply hit max_tokens. Run on a smaller range with --base.');
  }
  const text = response.content
    .flatMap((block) => (block.type === 'text' ? [block.text] : []))
    .join('');
  return parseSuggestions(text);
}
