import {
  acceptedContent,
  CLIENT_CAPABILITIES_META_KEY,
  inputRequired,
  type InputRequiredResult,
  type ServerContext,
} from '@modelcontextprotocol/server';
import * as z from 'zod';

import { isRecord } from './guards.ts';

/** What the person is asked to approve. Built by the server from validated arguments only. */
export interface ApprovalRequest {
  key: string;
  job: string;
  cap: bigint;
}

export type Decision = 'approved' | 'declined' | 'unavailable';

/** Nothing is pre-ticked: no default, so an empty answer is not approval. */
const approvalSchema = z.object({
  approve: z.boolean().describe('Tick to allow this one charge.'),
});

const APPROVAL = 'approve';

export interface Confirmer {
  /**
   * The question to send back when no answer bound to these arguments has come in yet. The
   * caller returns it at once, before reserving anything: a reservation never spans a round
   * trip. `undefined` means go on to `decide`.
   */
  question: (
    ctx: ServerContext,
    request: ApprovalRequest
  ) => Promise<InputRequiredResult | undefined>;
  /** The person's decision, read from the answer that came back with the retried call. */
  decide: (ctx: ServerContext, request: ApprovalRequest) => Decision;
}

/**
 * Asks the person at the client through elicitation, written once for both protocol eras: on
 * 2026-07-28 the client answers an `input_required` result and retries; on 2025-11-25 the SDK's
 * shim sends the question as a server request and re-enters the handler. A client that cannot
 * ask gets a refusal, never a silent charge. The signed `requestState` binds an answer to these
 * exact arguments, so an approval for a small job cannot be replayed onto a larger one.
 */
export function createConfirmer(mint: (request: ApprovalRequest) => Promise<string>): Confirmer {
  return {
    question: async (ctx, request) => {
      if (hasAnswer(ctx) || !mayElicit(ctx)) return undefined;
      const ask = inputRequired.elicit({
        message: approvalMessage(request),
        requestedSchema: approvalSchema,
      });
      return inputRequired({
        inputRequests: { [APPROVAL]: ask },
        requestState: await mint(request),
      });
    },
    decide: (ctx, request) => {
      if (!hasAnswer(ctx) || !isBoundTo(ctx.mcpReq.requestState(), request)) return 'unavailable';
      const content = acceptedContent(ctx.mcpReq.inputResponses, APPROVAL, approvalSchema);
      return content?.approve === true ? 'approved' : 'declined';
    },
  };
}

function hasAnswer(ctx: ServerContext): boolean {
  return ctx.mcpReq.inputResponses?.[APPROVAL] !== undefined;
}

/** A 2026-07-28 request names the client's capabilities; a 2025-era one leaves that to the shim. */
function mayElicit(ctx: ServerContext): boolean {
  const { envelope } = ctx.mcpReq;
  return envelope === undefined || canElicit(envelope);
}

function canElicit(envelope: unknown): boolean {
  if (!isRecord(envelope)) return false;
  const capabilities = envelope[CLIENT_CAPABILITIES_META_KEY];
  return isRecord(capabilities) && isRecord(capabilities.elicitation);
}

function isBoundTo(state: unknown, request: ApprovalRequest): boolean {
  return (
    isRecord(state) &&
    state.key === request.key &&
    state.job === request.job &&
    state.cap === request.cap.toString()
  );
}

function approvalMessage(request: ApprovalRequest): string {
  return `Allow job "${request.job}" to charge up to ${request.cap.toString()} credits? The agent asked for it; nothing runs unless you tick the box.`;
}
