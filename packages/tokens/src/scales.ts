import {
  amber,
  amberDark,
  blue,
  blueDark,
  bronze,
  bronzeDark,
  brown,
  brownDark,
  crimson,
  crimsonDark,
  cyan,
  cyanDark,
  gold,
  goldDark,
  grass,
  grassDark,
  gray,
  grayDark,
  green,
  greenDark,
  indigo,
  indigoDark,
  iris,
  irisDark,
  jade,
  jadeDark,
  lime,
  limeDark,
  mauve,
  mauveDark,
  mint,
  mintDark,
  olive,
  oliveDark,
  orange,
  orangeDark,
  pink,
  pinkDark,
  plum,
  plumDark,
  purple,
  purpleDark,
  red,
  redDark,
  ruby,
  rubyDark,
  sage,
  sageDark,
  sand,
  sandDark,
  sky,
  skyDark,
  slate,
  slateDark,
  teal,
  tealDark,
  tomato,
  tomatoDark,
  violet,
  violetDark,
  yellow,
  yellowDark,
} from '@radix-ui/colors';

export type ThemeMode = 'light' | 'dark';

/** The six Radix greys. Each has a faint tint that suits a family of accents. */
export const neutralScaleNames = ['gray', 'mauve', 'slate', 'sage', 'olive', 'sand'] as const;

export const accentScaleNames = [
  'amber',
  'blue',
  'bronze',
  'brown',
  'crimson',
  'cyan',
  'gold',
  'grass',
  'green',
  'indigo',
  'iris',
  'jade',
  'lime',
  'mint',
  'orange',
  'pink',
  'plum',
  'purple',
  'red',
  'ruby',
  'sky',
  'teal',
  'tomato',
  'violet',
  'yellow',
] as const;

export type NeutralScaleName = (typeof neutralScaleNames)[number];
export type AccentScaleName = (typeof accentScaleNames)[number];
export type ScaleName = NeutralScaleName | AccentScaleName;

/** Twelve hex colours. Index 0 is Radix step 1. */
export type Scale = readonly string[];

type RadixScale = Readonly<Record<string, string>>;

const radixScales: Readonly<Record<ThemeMode, Readonly<Record<ScaleName, RadixScale>>>> = {
  light: {
    amber,
    blue,
    bronze,
    brown,
    crimson,
    cyan,
    gold,
    grass,
    gray,
    green,
    indigo,
    iris,
    jade,
    lime,
    mauve,
    mint,
    olive,
    orange,
    pink,
    plum,
    purple,
    red,
    ruby,
    sage,
    sand,
    sky,
    slate,
    teal,
    tomato,
    violet,
    yellow,
  },
  dark: {
    amber: amberDark,
    blue: blueDark,
    bronze: bronzeDark,
    brown: brownDark,
    crimson: crimsonDark,
    cyan: cyanDark,
    gold: goldDark,
    grass: grassDark,
    gray: grayDark,
    green: greenDark,
    indigo: indigoDark,
    iris: irisDark,
    jade: jadeDark,
    lime: limeDark,
    mauve: mauveDark,
    mint: mintDark,
    olive: oliveDark,
    orange: orangeDark,
    pink: pinkDark,
    plum: plumDark,
    purple: purpleDark,
    red: redDark,
    ruby: rubyDark,
    sage: sageDark,
    sand: sandDark,
    sky: skyDark,
    slate: slateDark,
    teal: tealDark,
    tomato: tomatoDark,
    violet: violetDark,
    yellow: yellowDark,
  },
};

export const STEP_COUNT = 12;

/** Returns the twelve steps of a Radix scale for one mode. */
export function getScale(name: ScaleName, mode: ThemeMode): Scale {
  const source = radixScales[mode][name];
  return Array.from({ length: STEP_COUNT }, (_, index) => {
    const key = `${name}${String(index + 1)}`;
    const value = source[key];
    if (value === undefined) {
      throw new Error(`Radix scale "${name}" has no step "${key}"`);
    }
    return value;
  });
}

/** Reads one step, numbered 1 to 12 as Radix numbers them. */
export function step(scale: Scale, number: number): string {
  const value = scale[number - 1];
  if (value === undefined) {
    throw new Error(`A scale has steps 1 to ${String(STEP_COUNT)}, got ${String(number)}`);
  }
  return value;
}
