/** Secrets shorter than this would match ordinary text and are too weak to hold anyway. */
export const MIN_SECRET_LENGTH = 8;

const NAME_PATTERN = /^[a-z][a-z0-9_-]{0,39}$/;

const encoder = new TextEncoder();

/**
 * The secret values this process holds: API keys, tokens, credentials, preimages. Register each
 * one when it is loaded. The registry knows the common encodings of each value too, so a key that
 * reaches a log base64- or URL-encoded is still caught.
 *
 * A secret embedded in a larger encoded value (a key inside a base64 Basic auth header) has a
 * different encoding; register the composite value as well.
 */
export class SecretRegistry {
  readonly #forms = new Map<string, string>();

  add(name: string, value: string): void {
    if (!NAME_PATTERN.test(name)) throw new Error(`secret name must match ${NAME_PATTERN.source}`);
    if (value.length < MIN_SECRET_LENGTH) {
      throw new Error(`secret ${name} is shorter than ${String(MIN_SECRET_LENGTH)} characters`);
    }
    for (const form of encodedForms(value)) this.#forms.set(form, name);
  }

  get size(): number {
    return new Set(this.#forms.values()).size;
  }

  /** Replaces every registered secret, in every known encoding, with `[redacted:name]`. */
  redact(text: string): string {
    let out = text;
    for (const [form, name] of this.#sortedForms())
      out = out.split(form).join(`[redacted:${name}]`);
    return out;
  }

  /** The names of the secrets that appear in the text, in any known encoding. */
  findIn(text: string): string[] {
    const names = new Set<string>();
    for (const [form, name] of this.#forms) if (text.includes(form)) names.add(name);
    return [...names].sort();
  }

  #sortedForms(): [string, string][] {
    return [...this.#forms].sort(([a], [b]) => b.length - a.length);
  }
}

function encodedForms(value: string): Set<string> {
  const bytes = encoder.encode(value);
  const base64 = btoa(String.fromCharCode(...bytes));
  const base64Url = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  const forms = [
    value,
    encodeURIComponent(value),
    JSON.stringify(value).slice(1, -1),
    base64,
    base64.replace(/=+$/, ''),
    base64Url,
    hex,
    hex.toUpperCase(),
  ];
  if (/^[0-9a-f]+$/i.test(value)) forms.push(value.toLowerCase(), value.toUpperCase());
  return new Set(forms.filter((form) => form.length >= MIN_SECRET_LENGTH));
}

/** Object keys whose values are redacted whatever they hold, as a second line behind the registry. */
export const SECRET_KEY_PATTERN =
  /pass(word|phrase)?$|secret|token|api[-_]?key|authori[sz]ation|cookie|credential|preimage|private[-_]?key|mnemonic|seed/i;
