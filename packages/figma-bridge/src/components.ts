import type { BadgeTone, ButtonSize, ButtonVariant, CardHeadingLevel } from '@cteic/ui';

/**
 * Atomic design levels. Foundry holds atoms and molecules only: an organism belongs to the one
 * product that needs it, in that product's own Figma file and repo.
 */
export type AtomicLevel = 'atom' | 'molecule';

/** One Figma component set, mirroring one `@cteic/ui` component prop for prop. */
export interface ComponentSpec {
  /** The same name as the code component. */
  name: string;
  level: AtomicLevel;
  description: string;
  /** Variant properties: each is a code prop with a union type, and its values. */
  variants: Readonly<Record<string, readonly string[]>>;
  /** Text properties: each is a code prop or children, with its sample text. */
  text: Readonly<Record<string, string>>;
}

/**
 * Accepts the list only when it names every member of `Union`, so a variant added in code
 * fails the build here until Figma gets it too.
 */
function everyMember<Union extends string>() {
  return <const List extends readonly Union[]>(
    list: List & ([Union] extends [List[number]] ? unknown : never)
  ): List => list;
}

const buttonVariants = everyMember<ButtonVariant>()(['primary', 'secondary', 'ghost', 'danger']);
const buttonSizes = everyMember<ButtonSize>()(['sm', 'md']);
const badgeTones = everyMember<BadgeTone>()(['neutral', 'success', 'warning', 'danger', 'info']);
const headingLevels = everyMember<`${CardHeadingLevel}`>()(['2', '3', '4', '5', '6']);

export const componentSpecs: readonly ComponentSpec[] = [
  {
    name: 'Button',
    level: 'atom',
    description: 'A native button. `<Button variant size>` in @cteic/ui.',
    variants: { variant: buttonVariants, size: buttonSizes },
    text: { label: 'Save changes' },
  },
  {
    name: 'Badge',
    level: 'atom',
    description: 'A short status label. `<Badge tone>` in @cteic/ui.',
    variants: { tone: badgeTones },
    text: { label: 'Synced' },
  },
  {
    name: 'MonoValue',
    level: 'atom',
    description: 'A hash, address or ID in a monospace font. `<MonoValue value>` in @cteic/ui.',
    variants: {},
    text: { value: '0x71c7…a9f3' },
  },
  {
    name: 'Field',
    level: 'molecule',
    description: 'A label, an input, a hint and an error, wired together. `<Field>` in @cteic/ui.',
    variants: { state: ['default', 'error'] },
    text: { label: 'Email', value: 'pete@example.com', hint: 'We never share it.' },
  },
  {
    name: 'Card',
    level: 'molecule',
    description:
      'A surface. With a title it is a named region. `<Card title headingLevel>` in @cteic/ui.',
    variants: { headingLevel: headingLevels },
    text: { title: 'Weekly summary', body: 'Put content here, or swap in other components.' },
  },
];
