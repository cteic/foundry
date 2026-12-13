import * as z from 'zod';

export const untrustedTextSchema = z.object({
  untrusted: z.literal(true),
  source: z.string(),
  text: z.string(),
  hiddenCharacters: z.number().int().min(0),
  truncated: z.boolean(),
});
