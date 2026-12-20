import { contrastRatio, firstReadable, TEXT_CONTRAST, UI_CONTRAST } from './contrast.ts';
import { deriveColors, type BaseColors } from './derive.ts';
import {
  FAINT_TEXT_CONTRAST,
  faintTextPairs,
  textPairs,
  uiPairs,
  type ContrastPair,
  type ThemeColors,
} from './roles.ts';
import {
  getScale,
  step,
  type AccentScaleName,
  type NeutralScaleName,
  type Scale,
  type ThemeMode,
} from './scales.ts';

export interface ThemeOptions {
  /** A stable id, such as `indigo-dark`. Used in CSS selectors and generated code. */
  name: string;
  /** The name a person sees in a theme picker. */
  label: string;
  mode: ThemeMode;
  /** The grey for backgrounds, borders and text. */
  neutral: NeutralScaleName;
  /** The brand colour for primary actions and the focus ring. */
  accent: AccentScaleName;
  danger?: AccentScaleName | undefined;
  success?: AccentScaleName | undefined;
  warning?: AccentScaleName | undefined;
  info?: AccentScaleName | undefined;
  /** Hex colours that replace a role, for a brand colour outside Radix. Audit the result. */
  overrides?: Partial<ThemeColors> | undefined;
}

export interface Theme {
  name: string;
  label: string;
  mode: ThemeMode;
  colors: ThemeColors;
}

const WHITE = '#ffffff';

interface Solid {
  base: string;
  hover: string;
  on: string;
}

/**
 * Picks a solid fill, its hover and a readable text colour. It starts at Radix steps 9 and 10
 * and moves to darker steps until white or the ink colour reaches text contrast on both.
 */
function pickSolid(scale: Scale, ink: string): Solid {
  const pairs = [9, 10, 11].map((number) => ({
    base: step(scale, number),
    hover: step(scale, number + 1),
  }));
  for (const { base, hover } of pairs) {
    const on = [WHITE, ink].find(
      (candidate) =>
        contrastRatio(candidate, base) >= TEXT_CONTRAST &&
        contrastRatio(candidate, hover) >= TEXT_CONTRAST
    );
    if (on !== undefined) {
      return { base, hover, on };
    }
  }
  const base = step(scale, 9);
  const hover = step(scale, 10);
  return { base, hover, on: firstReadable([WHITE, ink], [base, hover], TEXT_CONTRAST) };
}

interface Tone {
  bg: string;
  text: string;
}

/** A tinted background with text in the same hue: Radix step 3 with step 11, or 12 when 11 is too faint. */
function pickTone(scale: Scale): Tone {
  const bg = step(scale, 3);
  return { bg, text: firstReadable([step(scale, 11), step(scale, 12)], [bg], TEXT_CONTRAST) };
}

function resolveScales(options: ThemeOptions) {
  const { mode } = options;
  return {
    neutral: getScale(options.neutral, mode),
    accent: getScale(options.accent, mode),
    danger: getScale(options.danger ?? 'red', mode),
    success: getScale(options.success ?? 'green', mode),
    warning: getScale(options.warning ?? 'amber', mode),
    info: getScale(options.info ?? 'blue', mode),
    ink: step(getScale(options.neutral, 'dark'), 1),
  };
}

function pickTones(scales: ReturnType<typeof resolveScales>) {
  return {
    neutral: pickTone(scales.neutral),
    success: pickTone(scales.success),
    warning: pickTone(scales.warning),
    danger: pickTone(scales.danger),
    info: pickTone(scales.info),
  };
}

function buildColors(options: ThemeOptions): BaseColors {
  const scales = resolveScales(options);
  const { neutral } = scales;
  const page = [step(neutral, 1), step(neutral, 2)];
  const primary = pickSolid(scales.accent, scales.ink);
  const danger = pickSolid(scales.danger, scales.ink);
  const tones = pickTones(scales);
  const pick = (scale: Scale, steps: readonly [number, ...number[]], minimum: number) => {
    const [first, ...rest] = steps;
    return firstReadable(
      [step(scale, first), ...rest.map((number) => step(scale, number))],
      page,
      minimum
    );
  };

  return {
    bg: step(neutral, 1),
    surface: step(neutral, 2),
    text: step(neutral, 12),
    textMuted: step(neutral, 11),
    border: step(neutral, 6),
    borderStrong: pick(neutral, [9, 10, 11], UI_CONTRAST),
    focus: pick(scales.accent, [9, 10, 11], UI_CONTRAST),
    primary: primary.base,
    primaryHover: primary.hover,
    onPrimary: primary.on,
    secondary: step(neutral, 3),
    secondaryHover: step(neutral, 4),
    onSecondary: step(neutral, 12),
    danger: danger.base,
    dangerHover: danger.hover,
    onDanger: danger.on,
    errorText: pick(scales.danger, [11, 12], TEXT_CONTRAST),
    neutralBg: tones.neutral.bg,
    neutralText: tones.neutral.text,
    successBg: tones.success.bg,
    successText: tones.success.text,
    warningBg: tones.warning.bg,
    warningText: tones.warning.text,
    dangerBg: tones.danger.bg,
    dangerText: tones.danger.text,
    infoBg: tones.info.bg,
    infoText: tones.info.text,
  };
}

const HEX_ALPHA_PATTERN = /^#[0-9a-f]{8}$/i;

/** A role in a contrast pair has no single contrast once it has alpha, so only `scrim` takes it. */
function rejectAlpha(overrides: Partial<ThemeColors>): void {
  for (const [role, value] of Object.entries(overrides)) {
    if (role !== 'scrim' && HEX_ALPHA_PATTERN.test(value)) {
      throw new Error(`overrides.${role}: only scrim takes alpha digits, got "${value}"`);
    }
  }
}

function withDerived(options: ThemeOptions): ThemeColors {
  rejectAlpha(options.overrides ?? {});
  const base = buildColors(options);
  const derived = deriveColors({ ...base, ...options.overrides }, options.mode, options.overrides);
  return { ...base, ...derived, ...options.overrides };
}

/** Builds a theme from Radix scale names. Every role gets a colour, and the pairs meet WCAG AA. */
export function createTheme(options: ThemeOptions): Theme {
  return {
    name: options.name,
    label: options.label,
    mode: options.mode,
    colors: withDerived(options),
  };
}

export interface ContrastFailure extends ContrastPair {
  ratio: number;
  required: number;
}

function failuresFor(colors: ThemeColors, pairs: readonly ContrastPair[], required: number) {
  return pairs.flatMap((pair): ContrastFailure[] => {
    const ratio = contrastRatio(colors[pair.foreground], colors[pair.background]);
    return ratio >= required ? [] : [{ ...pair, ratio, required }];
  });
}

/** Lists every pair in a theme that misses WCAG AA. An empty list means the theme passes. */
export function auditTheme(theme: Theme): ContrastFailure[] {
  return [
    ...failuresFor(theme.colors, textPairs, TEXT_CONTRAST),
    ...failuresFor(theme.colors, uiPairs, UI_CONTRAST),
    ...failuresFor(theme.colors, faintTextPairs, FAINT_TEXT_CONTRAST),
  ];
}

/** Three colours that show a theme in a picker: page, surface and primary. */
export function themeSwatch(theme: Theme): readonly [string, string, string] {
  return [theme.colors.bg, theme.colors.surface, theme.colors.primary];
}
