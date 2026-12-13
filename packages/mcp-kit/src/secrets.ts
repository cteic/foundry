export const MIN_SECRET_LENGTH = 8;

const NAME_PATTERN = /^[a-z][a-z0-9_-]{0,39}$/;

const encoder = new TextEncoder();

interface SecretForm {
  name: string;
  pattern: RegExp;
}

export class SecretRegistry {
  readonly #forms = new Map<string, SecretForm>();

  add(name: string, value: string): void {
    if (!NAME_PATTERN.test(name)) throw new Error(`secret name must match ${NAME_PATTERN.source}`);
    if (value.length < MIN_SECRET_LENGTH) {
      throw new Error(`secret ${name} is shorter than ${String(MIN_SECRET_LENGTH)} characters`);
    }
    for (const form of encodedForms(value)) {
      this.#forms.set(form, { name, pattern: formPattern(form) });
    }
  }

  get size(): number {
    return new Set([...this.#forms.values()].map((form) => form.name)).size;
  }

  redact(text: string): string {
    let out = text;
    for (const [, form] of this.#sortedForms()) {
      out = out.replace(form.pattern, `[redacted:${form.name}]`);
    }
    return out;
  }

  redactValue(value: unknown): unknown {
    if (typeof value === 'string') return this.redact(value);
    if (typeof value === 'number' || typeof value === 'bigint') {
      const text = String(value);
      const redacted = this.redact(text);
      if (redacted !== text) return redacted;
      return typeof value === 'bigint' ? text : value;
    }
    if (Array.isArray(value)) return value.map((item: unknown) => this.redactValue(item));
    if (typeof value === 'object' && value !== null) {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [this.redact(key), this.redactValue(item)])
      );
    }
    return value;
  }

  findIn(text: string): string[] {
    const names = new Set<string>();
    for (const [, form] of this.#forms) {
      if (text.search(form.pattern) !== -1) names.add(form.name);
    }
    return [...names].sort();
  }

  #sortedForms(): [string, SecretForm][] {
    return [...this.#forms].sort(([a], [b]) => b.length - a.length);
  }
}

function formPattern(form: string): RegExp {
  const parts = form.split(/(%[0-9A-Fa-f]{2})/);
  const source = parts
    .map((part) =>
      /^%[0-9A-Fa-f]{2}$/.test(part)
        ? part.replace(/[A-Fa-f]/g, (digit) => `[${digit.toLowerCase()}${digit.toUpperCase()}]`)
        : part.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&')
    )
    .join('');
  return new RegExp(source, 'g');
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
