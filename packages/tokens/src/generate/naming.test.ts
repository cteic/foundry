import { expect, it } from 'vitest';

import {
  camelCase,
  digitsLast,
  float,
  hexByte,
  kebabCase,
  pascalCase,
  snakeCase,
} from './naming.ts';

it.each([
  {
    name: 'indigo-light',
    pascal: 'IndigoLight',
    camel: 'indigoLight',
    snake: 'indigo_light',
    kebab: 'indigo-light',
  },
  {
    name: 'primaryHover',
    pascal: 'PrimaryHover',
    camel: 'primaryHover',
    snake: 'primary_hover',
    kebab: 'primary-hover',
  },
  {
    name: 'font_size',
    pascal: 'FontSize',
    camel: 'fontSize',
    snake: 'font_size',
    kebab: 'font-size',
  },
  { name: 'bg', pascal: 'Bg', camel: 'bg', snake: 'bg', kebab: 'bg' },
])('converts $name to each casing', ({ name, pascal, camel, snake, kebab }) => {
  expect(pascalCase(name)).toBe(pascal);
  expect(camelCase(name)).toBe(camel);
  expect(snakeCase(name)).toBe(snake);
  expect(kebabCase(name)).toBe(kebab);
});

it.each([
  ['2xl', 'xl2'],
  ['4xl', 'xl4'],
  ['xl', 'xl'],
  ['md', 'md'],
  ['24', '24'],
])('writes %s as %s where a name cannot start with a digit', (name, expected) => {
  expect(digitsLast(name)).toBe(expected);
});

it('keeps a size that starts with a digit whole in a CSS name', () => {
  expect(kebabCase('2xl')).toBe('2xl');
});

it('writes a whole number as a float', () => {
  expect(float(1)).toBe('1.0');
  expect(float(0.175)).toBe('0.175');
});

it('writes a channel as two hex digits', () => {
  expect(hexByte(0)).toBe('00');
  expect(hexByte(252)).toBe('fc');
});
