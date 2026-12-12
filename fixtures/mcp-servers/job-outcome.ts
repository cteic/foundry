import * as z from 'zod';

import {
  defineCodes,
  summary,
  toolResult,
  trusted,
  type Refusal,
  type Summary,
} from '@cteic/mcp-kit';

export const refusals = defineCodes([
  'invalid_amount',
  'duplicate_key',
  'over_call_limit',
  'over_session_budget',
  'over_period_budget',
  'confirmation_declined',
  'confirmation_unavailable',
  'outcome_unknown',
  'not_sent',
]);

export type RefusalCode = (typeof refusals.codes)[number];

export const jobOutcomeSchema = z.object({
  status: z.enum(['done', 'refused', 'failed', 'outcome_unknown']),
  key: z.string(),
  job: z.string(),
  charged: z
    .string()
    .regex(/^[0-9]+$/)
    .nullable()
    .describe('Credits charged, as a decimal string.'),
  refusal: z
    .object({
      reason: z.enum(refusals.codes),
      message: z.string(),
      details: z.record(z.string(), z.json()),
    })
    .nullable(),
});

export type JobOutcome = z.infer<typeof jobOutcomeSchema>;

export function isJobOutcome(value: unknown): value is JobOutcome {
  return jobOutcomeSchema.safeParse(value).success;
}

export function refusedOutcome(
  key: string,
  job: string,
  refusal: Refusal<RefusalCode>
): JobOutcome {
  return { status: 'refused', key, job, charged: null, refusal };
}

export function renderOutcome(outcome: JobOutcome) {
  return toolResult({
    schema: jobOutcomeSchema,
    structured: outcome,
    summary: describeOutcome(outcome),
  });
}

function describeOutcome(outcome: JobOutcome): Summary {
  const job = trusted(outcome.job);
  switch (outcome.status) {
    case 'done':
      return summary`Job ${job} ran and was charged ${BigInt(outcome.charged ?? '0')} credits.`;
    case 'failed':
      return summary`Job ${job} was rejected upstream; nothing was charged.`;
    case 'outcome_unknown':
      if (outcome.refusal !== null) {
        return summary`Job ${job} may have run before a restart; its outcome is unknown until check_job settles it.`;
      }
      return summary`Job ${job} was sent but its outcome is unknown; its cap stays counted until check_job settles it.`;
    case 'refused':
      return summary`Job ${job} was not run: ${trusted(outcome.refusal?.reason ?? 'refused')}.`;
  }
}
