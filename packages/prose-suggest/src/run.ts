import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import Anthropic from '@anthropic-ai/sdk';

import { GitError, repoRoot, toWordLimit, UsageError } from '@cteic/pr-clean';

import { collect, type Flagged } from './collect.ts';
import { defaultModel, suggest, SuggestError, userPrompt, type Suggestion } from './suggest.ts';

export interface Io {
  cwd: string;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export type Suggester = (
  items: readonly Flagged[],
  model: string,
  maxSentenceWords: number
) => Promise<Suggestion[]>;

const help = `prose-suggest: ask Claude for plainer rewrites of the sentences pr-clean flags

Usage: prose-suggest [options]

Reads the same changed prose as pr-clean --prose: added lines of Markdown
files, commit message bodies and the PR body. The ignore list in .pr-clean.json
and the pr-clean-allow comment apply. Prints each flagged sentence
with a suggested rewrite. It never edits a file and always exits 0 when the
call succeeds, so it is not a CI gate.

Needs ANTHROPIC_API_KEY, or a profile from \`ant auth login\`. Each flagged
sentence and the Markdown lines it sits on are sent to the Anthropic API. Run
--dry-run first to see exactly what would be sent.

Options:
  --base <ref>              Ref to compare with. Default: origin/HEAD
  --pr-body-file <path>     Also read the PR body in this file
  --prose-files <glob>      Files to read. Repeatable. Default: proseFiles in
                            .pr-clean.json, else *.md *.mdx
  --max-sentence-words <n>  Longest sentence allowed. Default: maxSentenceWords
                            in .pr-clean.json, else 25
  --model <id>              Claude model. Default: ${defaultModel}
  --dry-run                 Print the prompt and send nothing
  --help                    Print this help

Exit codes: 0 done, 2 usage, git or API error.
`;

function parse(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      allowPositionals: false,
      options: {
        base: { type: 'string' },
        'pr-body-file': { type: 'string' },
        'prose-files': { type: 'string', multiple: true },
        'max-sentence-words': { type: 'string' },
        model: { type: 'string' },
        'dry-run': { type: 'boolean' },
        help: { type: 'boolean' },
      },
    }).values;
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
}

function readBody(cwd: string, path: string | undefined): string | undefined {
  if (path === undefined) {
    return undefined;
  }
  try {
    return readFileSync(resolve(cwd, path), 'utf8');
  } catch (error) {
    throw new UsageError(
      `Cannot read the PR body file: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

export function format(items: readonly Flagged[], suggestions: readonly Suggestion[]): string {
  const byId = new Map(suggestions.map((suggestion) => [suggestion.id, suggestion.rewrite]));
  const blocks = items.map((item, index) =>
    [
      item.place,
      ...item.problems.map((problem) => `  ${problem}`),
      ...item.source.split('\n').map((line) => `  - ${line}`),
      `  + ${byId.get(index + 1) ?? '(no suggestion returned)'}`,
    ].join('\n')
  );
  return `${blocks.join('\n\n')}\n`;
}

export const anthropicSuggester: Suggester = (items, model, maxSentenceWords) =>
  suggest(new Anthropic(), items, { model, maxSentenceWords });

type Values = ReturnType<typeof parse>;

async function execute(values: Values, io: Io, suggester: Suggester): Promise<number> {
  const { items, maxSentenceWords } = collect(repoRoot(io.cwd), {
    base: values.base,
    prBody: readBody(io.cwd, values['pr-body-file']),
    proseFiles: values['prose-files'],
    maxSentenceWords: toWordLimit(values['max-sentence-words'], '--max-sentence-words'),
  });
  if (items.length === 0) {
    io.stdout('prose-suggest: no flagged sentences in the changed prose.\n');
  } else if (values['dry-run'] === true) {
    io.stdout(`${userPrompt(items, maxSentenceWords)}\n`);
  } else {
    const suggestions = await suggester(items, values.model ?? defaultModel, maxSentenceWords);
    io.stdout(format(items, suggestions));
  }
  return 0;
}

function failure(error: unknown, io: Io): number {
  if (error instanceof UsageError || error instanceof GitError || error instanceof SuggestError) {
    io.stderr(`prose-suggest: ${error.message}\n`);
    return 2;
  }
  if (error instanceof Anthropic.APIError) {
    io.stderr(
      `prose-suggest: the Anthropic API failed (${String(error.status)}): ${error.message}\n`
    );
    return 2;
  }
  throw error;
}

export async function run(
  argv: string[],
  io: Io,
  suggester: Suggester = anthropicSuggester
): Promise<number> {
  try {
    const values = parse(argv);
    if (values.help === true) {
      io.stdout(help);
      return 0;
    }
    return await execute(values, io, suggester);
  } catch (error) {
    return failure(error, io);
  }
}
