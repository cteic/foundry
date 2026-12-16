import type { Bundle } from '../bundle.ts';
import { BUNDLE_SCHEMA, isRecord } from '../schema.ts';
import type { Snapshot } from './snapshot.ts';

/** What the plugin window sends to the plugin. */
export type ToPlugin =
  | { type: 'sync'; bundle: Bundle; themeId: string; shouldBuild: boolean }
  | { type: 'snapshot'; shouldExportPng: boolean }
  | { type: 'save-code'; code: string };

/** What the plugin sends to its window. */
export type ToWindow =
  | { type: 'ready'; code: string; themeId: string }
  | { type: 'status'; text: string; isError: boolean }
  | { type: 'snapshot'; name: string; snapshot: Snapshot; png?: string };

function isBundle(value: unknown): value is Bundle {
  return isRecord(value) && value.schema === BUNDLE_SCHEMA && Array.isArray(value.themes);
}

/** Checks a message from the plugin window, which is web content and may be anything. */
export function parseToPlugin(message: unknown): ToPlugin | undefined {
  if (!isRecord(message)) {
    return undefined;
  }
  const { type } = message;
  if (type === 'sync' && isBundle(message.bundle) && typeof message.themeId === 'string') {
    return {
      type,
      bundle: message.bundle,
      themeId: message.themeId,
      shouldBuild: message.shouldBuild === true,
    };
  }
  if (type === 'snapshot') {
    return { type, shouldExportPng: message.shouldExportPng !== false };
  }
  if (type === 'save-code' && typeof message.code === 'string') {
    return { type, code: message.code };
  }
  return undefined;
}
