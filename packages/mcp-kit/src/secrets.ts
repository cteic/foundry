export const MIN_SECRET_LENGTH = 8;

const NAME_PATTERN = /^[a-z][a-z0-9_-]{0,39}$/;

const encoder = new TextEncoder();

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

  redact(text: string): string {
    let out = text;
    for (const [form, name] of this.#sortedForms())
      out = out.split(form).join(`[redacted:${name}]`);
    return out;
  }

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

export const SECRET_KEY_PATTERN =
  /pass(word|phrase)?$|secret|token|api[-_]?key|authori[sz]ation|cookie|credential|private[-_]?key|mnemonic|seed/i;
