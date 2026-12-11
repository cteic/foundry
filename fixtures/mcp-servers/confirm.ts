import {
  acceptedContent,
  CLIENT_CAPABILITIES_META_KEY,
  inputRequired,
  type InputRequiredResult,
  type ServerContext,
} from '@modelcontextprotocol/server';
import * as z from 'zod';

import { isRecord } from './guards.ts';

export interface ApprovalRequest {
  key: string;
  job: string;
  cap: bigint;
}

export type Decision = 'approved' | 'declined' | 'unavailable';

const approvalSchema = z.object({
  approve: z.boolean().describe('Tick to allow this one charge.'),
});

const APPROVAL = 'approve';

export interface Confirmer {
  question: (
    ctx: ServerContext,
    request: ApprovalRequest
  ) => Promise<InputRequiredResult | undefined>;
  decide: (ctx: ServerContext, request: ApprovalRequest) => Decision;
}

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
