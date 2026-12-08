import type { ServerContext } from '@modelcontextprotocol/server';

import {
  defineCodes,
  summary,
  toolError,
  type AuditLog,
  type BeginResult,
  type BudgetLedger,
  type IdempotencyStore,
  type Refusal,
  type Reservation,
} from '@cteic/mcp-kit';

import type { Confirmer } from './confirm.ts';
import {
  refusals,
  refusedOutcome,
  renderOutcome,
  type JobOutcome,
  type RefusalCode,
} from './job-outcome.ts';
import type { Meter } from './meter.ts';

export const errors = defineCodes(['idempotency_conflict', 'internal']);

export interface SpendingDeps {
  meter: Meter;
  ledger: BudgetLedger;
  jobs: IdempotencyStore<JobOutcome>;
  audit: AuditLog;
  confirmer: Confirmer;
  /** Above this cap the person is asked first. */
  confirmAbove: bigint;
}

export interface JobArgs {
  job: string;
  cap: bigint;
  key: string;
}

/**
 * The spending path, in the order that matters:
 * 1. Idempotency: a repeated key replays its outcome and never acts again.
 * 2. On 2026-07-28, an unanswered confirmation goes back as a question before anything is held.
 * 3. Budget: reserve the caller's full cap synchronously, before any await.
 * 4. Confirmation above the threshold; refusal when the client cannot ask.
 * 5. Act. A lost answer is `outcome_unknown` and stays counted.
 */
export async function runJob(deps: SpendingDeps, args: JobArgs, ctx: ServerContext) {
  const fingerprint = { job: args.job, cap: args.cap.toString() };
  // Ask only about a new call the budget would allow: never put a question to a person that a rule then refuses.
  const isAskable =
    deps.jobs.peek(args.key, fingerprint) === 'new' && deps.ledger.available() >= args.cap;
  if (args.cap > deps.confirmAbove && isAskable) {
    const question = await deps.confirmer.question(ctx, args);
    if (question !== undefined) return question;
  }
  const begun = deps.jobs.begin(args.key, fingerprint);
  if (begun.state !== 'started') return replay(begun, args);
  const reserved = deps.ledger.reserve({ key: args.key, amount: args.cap });
  if (!reserved.ok) {
    const { reason, available } = reserved.refusal;
    const message = summary`The budget allows at most ${available} credits now.`;
    return finishRefused(deps, {
      begun,
      args,
      refusal: refusals.refusal(reason, message, { available: available.toString() }),
    });
  }
  if (args.cap > deps.confirmAbove) {
    const decision = deps.confirmer.decide(ctx, args);
    if (decision !== 'approved') {
      reserved.reservation.release('never_sent');
      const reason = decision === 'declined' ? 'confirmation_declined' : 'confirmation_unavailable';
      return finishRefused(deps, {
        begun,
        args,
        refusal: refusals.refusal(reason, summary`The person did not approve this charge.`),
      });
    }
  }
  const outcome = await charge(deps, args, { reservation: reserved.reservation, ctx });
  begun.finish(outcome);
  return renderOutcome(outcome);
}

async function replay(
  begun: Exclude<BeginResult<JobOutcome>, { state: 'started' }>,
  args: JobArgs
) {
  switch (begun.state) {
    case 'done':
      return renderOutcome(begun.outcome);
    case 'in_flight':
      return renderOutcome(await begun.settled);
    case 'conflict':
      return toolError(
        errors.failure(
          'idempotency_conflict',
          summary`That idempotency key was used with other arguments.`
        )
      );
    case 'unresolved':
      return renderOutcome(
        refusedOutcome(
          args.key,
          args.job,
          refusals.refusal(
            'outcome_unknown',
            summary`An earlier call with this key may have run; call check_job.`
          )
        )
      );
  }
}

interface RefusedCall {
  begun: Extract<BeginResult<JobOutcome>, { state: 'started' }>;
  args: JobArgs;
  refusal: Refusal<RefusalCode>;
}

function finishRefused(deps: SpendingDeps, { begun, args, refusal }: RefusedCall) {
  const outcome = refusedOutcome(args.key, args.job, refusal);
  begun.finish(outcome);
  deps.audit.record('job_refused', { key: args.key, reason: refusal.reason });
  return renderOutcome(outcome);
}

async function charge(
  deps: SpendingDeps,
  args: JobArgs,
  held: { reservation: Reservation; ctx: ServerContext }
): Promise<JobOutcome> {
  const base = { key: args.key, job: args.job, refusal: null };
  deps.audit.record('job_sent', { key: args.key, job: args.job, cap: args.cap });
  await reportProgress(held.ctx, 'Job sent; waiting for the meter.');
  try {
    const result = await deps.meter.run({
      job: args.job,
      maxCost: args.cap,
      key: args.key,
      signal: held.ctx.mcpReq.signal,
    });
    if (result.status === 'rejected') {
      held.reservation.release('definitive_failure');
      deps.audit.record('job_rejected', { key: args.key });
      return { ...base, status: 'failed', charged: '0' };
    }
    held.reservation.commit(result.charged);
    deps.audit.record('job_charged', { key: args.key, charged: result.charged });
    return { ...base, status: 'done', charged: result.charged.toString() };
  } catch (error) {
    // A timeout, a cancel or a dropped connection is not proof that nothing was charged.
    held.reservation.markUnknown();
    deps.audit.record('job_outcome_unknown', { key: args.key, error });
    return { ...base, status: 'outcome_unknown', charged: null };
  }
}

async function reportProgress(ctx: ServerContext, message: string): Promise<void> {
  const progressToken = ctx.mcpReq._meta?.progressToken;
  if (progressToken === undefined) return;
  await ctx.mcpReq.notify({
    method: 'notifications/progress',
    params: { progressToken, progress: 1, total: 2, message },
  });
}
