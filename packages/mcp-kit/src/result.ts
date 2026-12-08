import { FENCE_NOTE, fenceUntrusted, type FenceOptions } from './fence.ts';
import type { StandardSchemaV1 } from './standard-schema.ts';
import type { Summary } from './summary.ts';
import { isUntrustedText, type UntrustedText } from './untrusted.ts';

export interface TextBlock {
  type: 'text';
  text: string;
}

/** The MCP `CallToolResult` shape, assignable to the type in SDK v1 and v2. */
export interface ToolResult<Structured> {
  [key: string]: unknown;
  content: TextBlock[];
  structuredContent?: Structured;
  isError?: boolean;
}

export interface ToolResultInput<Structured extends object> {
  /** The tool's output schema. Any Standard Schema with a synchronous validator, such as Zod 4. */
  schema: StandardSchemaV1<unknown, Structured>;
  structured: Structured;
  summary: Summary;
  /** Fixed fence ids, for tests and recorded transcripts. */
  fence?: FenceOptions;
}

/** Thrown when a result does not match the tool's own output schema: a bug in the server. */
export class OutputSchemaError extends Error {
  readonly paths: string[];

  constructor(paths: string[]) {
    super(`structured content does not match the output schema at: ${paths.join(', ')}`);
    this.name = 'OutputSchemaError';
    this.paths = paths;
  }
}

/** The shortest untrusted text the summary check looks for. Shorter text matches by chance. */
const MIN_CHECKED_LENGTH = 6;

/**
 * A successful tool result: structured content checked against the output schema, a one-line
 * summary first, then the JSON, then each untrusted field inside its own fence. In the JSON copy
 * an untrusted field's text is replaced by a pointer, so third-party text appears once, fenced.
 */
export function toolResult<Structured extends object>(
  input: ToolResultInput<Structured>
): ToolResult<Structured> {
  const structured = validateOutput(input.schema, input.structured);
  const found: UntrustedText[] = [];
  const pointed = replaceUntrusted(structured, found, 0);
  assertSummaryHasNoUntrusted(input.summary, found);
  const fences = found.map((value) => ({
    type: 'text' as const,
    text: fenceUntrusted(value, input.fence),
  }));
  const note = found.length > 0 ? [{ type: 'text' as const, text: FENCE_NOTE }] : [];
  return {
    content: [
      { type: 'text', text: input.summary.text },
      { type: 'text', text: JSON.stringify(pointed) },
      ...note,
      ...fences,
    ],
    structuredContent: structured,
  };
}

function validateOutput<Structured>(
  schema: StandardSchemaV1<unknown, Structured>,
  value: unknown
): Structured {
  const result = schema['~standard'].validate(value);
  if (result instanceof Promise) throw new TypeError('output schemas must validate synchronously');
  if (result.issues === undefined) return result.value;
  throw new OutputSchemaError(
    result.issues.map((issue) =>
      (issue.path ?? [])
        .map((segment) => String(typeof segment === 'object' ? segment.key : segment))
        .join('.')
    )
  );
}

const MAX_DEPTH = 32;

function replaceUntrusted(value: unknown, found: UntrustedText[], depth: number): unknown {
  if (depth > MAX_DEPTH) throw new Error('structured content is nested too deeply');
  if (isUntrustedText(value)) {
    found.push(value);
    return { ...value, text: `[fenced block ${String(found.length)} below]` };
  }
  if (Array.isArray(value))
    return value.map((item: unknown) => replaceUntrusted(item, found, depth + 1));
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, replaceUntrusted(item, found, depth + 1)])
    );
  }
  return value;
}

function assertSummaryHasNoUntrusted(summary: Summary, found: UntrustedText[]): void {
  for (const value of found) {
    const text = value.text.trim();
    if (text.length >= MIN_CHECKED_LENGTH && summary.text.includes(text)) {
      throw new Error(`summary repeats untrusted text from ${value.source}`);
    }
  }
}
