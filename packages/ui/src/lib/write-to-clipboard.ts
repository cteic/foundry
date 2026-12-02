/**
 * Writes text with the async Clipboard API. Rejects when the browser refuses, for example on a
 * page served over plain HTTP, where `navigator.clipboard` is undefined.
 */
export async function writeToClipboard(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}
