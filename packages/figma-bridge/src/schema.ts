/** Shared by the bridge (Node) and the plugin (Figma's sandbox), so it imports nothing. */

export const BUNDLE_SCHEMA = 'cteic.figma-bundle/1';
export const SNAPSHOT_SCHEMA = 'cteic.figma-snapshot/1';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
