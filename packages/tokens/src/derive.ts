import {
  contrastRatio,
  firstReadable,
  parseHex,
  relativeLuminance,
  TEXT_CONTRAST,
} from './contrast.ts';
import type { ThemeColors } from './roles.ts';
import type { ThemeMode } from './scales.ts';

const BLACK = '#000000';
const WHITE = '#ffffff';
const DARK_INK = '#111111';

/** Faint text aims a little above 3:1, so rounding a channel never drops it below. */
const FAINT_TARGET = 3.2;
const FAINT_FLOOR = 3.05;
/** A dark page below this luminance cannot get darker, so its recess is lighter instead. */
const NEAR_BLACK = 0.002;

export const derivedRoles = [
  'accent',
  'onAccent',
  'accentBg',
  'accentText',
  'link',
  'textFaint',
  'recess',
  'scrim',
] as const;

export type DerivedRole = (typeof derivedRoles)[number];
export type BaseColors = Readonly<Omit<ThemeColors, DerivedRole>>;
export type DerivedColors = Readonly<Pick<ThemeColors, DerivedRole>>;

/** Moves each sRGB channel from `from` towards `to`. An amount of 0 gives `from`, 1 gives `to`. */
export function mixHex(from: string, to: string, amount: number): string {
  const start = parseHex(from);
  const end = parseHex(to);
  const channels = start.map((channel, index) => {
    const mixed = Math.round(channel + ((end[index] ?? channel) - channel) * amount);
    return mixed.toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`;
}

function lowestContrast(color: string, backgrounds: readonly string[]): number {
  return Math.min(...backgrounds.map((background) => contrastRatio(color, background)));
}

interface MixSearch {
  from: string;
  to: string;
  stepSize: number;
  backgrounds: readonly string[];
  minimum: number;
}

/** Mixes `from` towards `to` in equal steps and returns the first colour that reaches `minimum`. */
function mixUntilReadable({ from, to, stepSize, backgrounds, minimum }: MixSearch): string {
  const steps = Math.ceil(1 / stepSize);
  for (let count = 0; count <= steps; count += 1) {
    const candidate = mixHex(from, to, Math.min(1, count * stepSize));
    if (lowestContrast(candidate, backgrounds) >= minimum) {
      return candidate;
    }
  }
  return to;
}

function pickOnAccent(base: BaseColors, accent: string): string {
  if (accent === base.primary) {
    return base.onPrimary;
  }
  const preferred =
    contrastRatio(DARK_INK, accent) >= contrastRatio(WHITE, accent) ? DARK_INK : WHITE;
  return firstReadable([preferred, BLACK], [accent], TEXT_CONTRAST);
}

/** Fades muted text towards the page while it stays above 3:1, then checks the surface too. */
function pickTextFaint(base: BaseColors): string {
  let amount = 0;
  while (
    amount + 0.05 < 1 &&
    contrastRatio(mixHex(base.textMuted, base.bg, amount + 0.05), base.bg) >= FAINT_TARGET
  ) {
    amount += 0.05;
  }
  const faded = mixHex(base.textMuted, base.bg, amount);
  return mixUntilReadable({
    from: faded,
    to: base.text,
    stepSize: 0.04,
    backgrounds: [base.bg, base.surface],
    minimum: FAINT_FLOOR,
  });
}

function recessTarget(base: BaseColors, mode: ThemeMode): readonly [color: string, amount: number] {
  if (mode === 'light') {
    return [base.text, 0.05];
  }
  return relativeLuminance(base.bg) < NEAR_BLACK ? [WHITE, 0.04] : [BLACK, 0.3];
}

/** A well below the page. It gives up depth before it lets muted text drop under 4.5:1. */
function pickRecess(base: BaseColors, mode: ThemeMode): string {
  const [target, amount] = recessTarget(base, mode);
  for (let reduced = amount; reduced > 0; reduced -= 0.01) {
    const candidate = mixHex(base.bg, target, reduced);
    if (lowestContrast(candidate, [base.textMuted, base.text]) >= TEXT_CONTRAST) {
      return candidate;
    }
  }
  return base.bg;
}

type Accent = Pick<DerivedColors, 'accent' | 'onAccent' | 'accentBg' | 'accentText'>;

function deriveAccent(base: BaseColors, mode: ThemeMode, overrides: Partial<Accent>): Accent {
  const accent = overrides.accent ?? base.primary;
  const accentBg = overrides.accentBg ?? mixHex(base.bg, accent, mode === 'light' ? 0.14 : 0.22);
  const readable = { to: base.text, stepSize: 0.05, minimum: TEXT_CONTRAST };
  return {
    accent,
    onAccent: overrides.onAccent ?? pickOnAccent(base, accent),
    accentBg,
    accentText:
      overrides.accentText ??
      mixUntilReadable({ ...readable, from: accent, backgrounds: [accentBg, base.surface] }),
  };
}

function pickLink(base: BaseColors): string {
  return mixUntilReadable({
    from: base.primary,
    to: base.text,
    stepSize: 0.05,
    backgrounds: [base.bg, base.surface],
    minimum: TEXT_CONTRAST,
  });
}

/**
 * Works out the roles that follow from the others. A role in `overrides` replaces its derived
 * colour, and the roles after it follow the override: a custom `accent` gives its own `accentBg`.
 */
export function deriveColors(
  base: BaseColors,
  mode: ThemeMode,
  overrides: Partial<DerivedColors> = {}
): DerivedColors {
  return {
    ...deriveAccent(base, mode, overrides),
    link: overrides.link ?? pickLink(base),
    textFaint: overrides.textFaint ?? pickTextFaint(base),
    recess: overrides.recess ?? pickRecess(base, mode),
    scrim: overrides.scrim ?? (mode === 'light' ? '#00000066' : '#00000099'),
  };
}
