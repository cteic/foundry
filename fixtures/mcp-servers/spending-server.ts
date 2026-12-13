import { createRequestStateCodec, McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';

import { parseAmount, summary, toolError, toolResult, trusted } from '@cteic/mcp-kit';

import { createConfirmer, type ApprovalRequest } from './confirm.ts';
import { jobOutcomeSchema } from './job-outcome.ts';
import { errors, runJob, type SpendingDeps } from './run-job.ts';

export interface SpendingServerOptions extends Omit<SpendingDeps, 'confirmer'> {
  stateKey: Uint8Array;
}

const JOB = /^[a-z0-9-]{1,40}$/;
const KEY = /^[A-Za-z0-9_-]{8,64}$/;

const runJobInput = z
  .object({
    job: z.string().regex(JOB).describe('Job name: lower-case letters, digits and hyphens.'),
    max_cost_credits: z
      .number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER)
      .describe('The most this call may charge, in credits. Required: there is no default.'),
    idempotency_key: z
      .string()
      .regex(KEY)
      .describe(
        'A new random key per job, 8 to 64 characters. Reuse it only to retry the same job.'
      ),
  })
  .strict();

export function createSpendingServer(options: SpendingServerOptions): McpServer {
  const codec = createRequestStateCodec({ key: options.stateKey, ttlSeconds: 300 });
  const mint = (request: ApprovalRequest) =>
    codec.mint({ key: request.key, job: request.job, cap: request.cap.toString() });
  const deps: SpendingDeps = { ...options, confirmer: createConfirmer(mint) };
  const server = new McpServer(
    { name: 'metered-jobs', version: '1.0.0' },
    { requestState: { verify: (state, ctx) => codec.verify(state, ctx) } }
  );
  registerRunJob(server, deps);
  registerCheckJob(server, deps);
  registerBudgetStatus(server, deps);
  return server;
}

function registerRunJob(server: McpServer, deps: SpendingDeps): void {
  server.registerTool(
    'run_job',
    {
      title: 'Run a metered job',
      description:
        'Run one job that charges credits. You must state max_cost_credits; the server also applies per-call, per-session and per-day budgets you cannot change. Above a threshold the person is asked to approve. Retry with the same idempotency_key and it never charges twice.',
      inputSchema: runJobInput,
      outputSchema: jobOutcomeSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input, ctx) => {
      const cap = parseAmount(input.max_cost_credits);
      if (cap === undefined)
        return toolError(errors.failure('internal', summary`The cap could not be read.`));
      return runJob(deps, { job: input.job, cap, key: input.idempotency_key }, ctx);
    }
  );
}

const checkSchema = z.object({
  key: z.string(),
  state: z.enum(['charged', 'rejected', 'pending', 'not_found', 'settled']),
});

function registerCheckJob(server: McpServer, deps: SpendingDeps): void {
  server.registerTool(
    'check_job',
    {
      title: 'Check a job whose outcome is unknown',
      description:
        'Ask the meter what happened to a job by its idempotency key, and settle the budget if the answer is final. Charges nothing.',
      inputSchema: z.object({ idempotency_key: z.string().regex(KEY) }).strict(),
      outputSchema: checkSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ idempotency_key: key }) => {
      if (deps.ledger.state(key) !== 'unknown') {
        return toolResult({
          schema: checkSchema,
          structured: { key, state: 'settled' },
          summary: summary`That job has no unknown outcome to settle.`,
        });
      }
      const status = await deps.meter.status(key);
      if (deps.ledger.state(key) !== 'unknown') {
        return toolResult({
          schema: checkSchema,
          structured: { key, state: 'settled' },
          summary: summary`That job has no unknown outcome to settle.`,
        });
      }
      if (status === 'pending' || status === 'not_found') {
        return toolResult({
          schema: checkSchema,
          structured: { key, state: status },
          summary: summary`The meter has no final answer yet; the cap stays counted.`,
        });
      }
      if (status.status === 'charged') deps.ledger.resolve(key, { spent: status.charged });
      else deps.ledger.resolve(key, { evidence: 'definitive_failure' });
      deps.audit.record('job_settled', { key, state: status.status });
      return toolResult({
        schema: checkSchema,
        structured: { key, state: status.status },
        summary: summary`Settled the job as ${trusted(status.status)}.`,
      });
    }
  );
}

function registerBudgetStatus(server: McpServer, deps: SpendingDeps): void {
  const schema = z.object({
    available: z.string(),
    sessionSpent: z.string(),
    periodSpent: z.string(),
    unsettled: z.array(z.string()),
  });
  server.registerTool(
    'budget_status',
    {
      title: 'Budget status',
      description:
        'Show how many credits a call may still charge, what this session and today have spent, and which jobs have unknown outcomes. Changes nothing.',
      inputSchema: z.object({}).strict(),
      outputSchema: schema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => {
      const snapshot = deps.ledger.snapshot();
      return toolResult({
        schema,
        structured: {
          available: snapshot.available.toString(),
          sessionSpent: snapshot.sessionSpent.toString(),
          periodSpent: snapshot.periodSpent.toString(),
          unsettled: snapshot.unsettled,
        },
        summary: summary`${snapshot.available} credits available; ${snapshot.unsettled.length} jobs unsettled.`,
      });
    }
  );
}
