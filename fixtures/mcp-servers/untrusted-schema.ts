import * as z from 'zod';

/** The kit's `UntrustedText` as a Zod schema, for output schemas. */
export const untrustedTextSchema = z.object({
  untrusted: z.literal(true),
  source: z.string(),
  text: z.string(),
  hiddenCharacters: z.number().int().min(0),
  truncated: z.boolean(),
});
