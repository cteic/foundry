import type { FontSizeName } from '@cteic/tokens';

import type { DrawVariant } from './component-set.ts';
import { bindRadius, fill, frame, layout, stroke, text } from './draw.ts';

const INPUT_HEIGHT = 44;
const FIELD_WIDTH = 320;
const CARD_WIDTH = 360;

/** `.cteic-field`: label, input, then a hint, or an error in the error state. */
export const drawField: DrawVariant = (kit, { state = 'default' }) => {
  const hasError = state === 'error';
  const component = figma.createComponent();
  layout(kit, component, { direction: 'VERTICAL', gap: 'xs' });
  const label = text(kit, { characters: 'Email', role: 'text', size: 'sm', font: 'bold' });
  const input = frame(kit, 'Input', { direction: 'HORIZONTAL', padX: 'sm', padY: 'xs' });
  input.minHeight = INPUT_HEIGHT;
  input.minWidth = FIELD_WIDTH;
  bindRadius(kit, input, 'sm');
  fill(kit, input, 'bg');
  stroke(kit, input, hasError ? 'errorText' : 'borderStrong');
  const value = text(kit, { characters: 'pete@example.com', role: 'text', size: 'md' });
  input.appendChild(value);
  const hint = text(kit, {
    characters: hasError ? 'Enter an email address, like name@example.com' : 'We never share it.',
    role: hasError ? 'errorText' : 'textMuted',
    size: 'sm',
    font: hasError ? 'bold' : 'regular',
  });
  component.appendChild(label);
  component.appendChild(input);
  component.appendChild(hint);
  return { component, texts: { label, value, hint } };
};

/** Heading size by level. Level 2 is the code's default and matches `.cteic-card__title`. */
const titleSizes: Readonly<Record<string, FontSizeName>> = {
  '2': 'lg',
  '3': 'lg',
  '4': 'md',
  '5': 'md',
  '6': 'sm',
};

/** `.cteic-card`: a bordered surface with an optional title. */
export const drawCard: DrawVariant = (kit, { headingLevel = '2' }) => {
  const component = figma.createComponent();
  layout(kit, component, { direction: 'VERTICAL', gap: 'sm', padX: 'lg', padY: 'lg' });
  component.counterAxisSizingMode = 'FIXED';
  component.resize(CARD_WIDTH, component.height);
  bindRadius(kit, component, 'md');
  fill(kit, component, 'surface');
  stroke(kit, component, 'border');
  const title = text(kit, {
    characters: 'Weekly summary',
    role: 'text',
    size: titleSizes[headingLevel] ?? 'lg',
    font: 'bold',
  });
  const body = text(kit, {
    characters: 'Put content here, or swap in other components.',
    role: 'textMuted',
    size: 'md',
  });
  component.appendChild(title);
  component.appendChild(body);
  body.layoutSizingHorizontal = 'FILL';
  return { component, texts: { title, body } };
};
