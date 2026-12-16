import { colorRoles, type ColorRole } from '@cteic/tokens';

import type { Foundations } from '../bundle.ts';
import { bindRadius, fill, frame, stroke, text, variable, type Kit } from './draw.ts';

const SWATCH = 64;

function swatch(kit: Kit, role: ColorRole): FrameNode {
  const card = frame(kit, role, { direction: 'VERTICAL', gap: 'xs' });
  const chip = figma.createFrame();
  chip.name = 'Colour';
  chip.resize(SWATCH, SWATCH);
  bindRadius(kit, chip, 'sm');
  fill(kit, chip, role);
  stroke(kit, chip, 'border');
  card.appendChild(chip);
  card.appendChild(text(kit, { characters: role, role: 'text', size: 'sm' }));
  return card;
}

function row(kit: Kit, name: string): FrameNode {
  const node = frame(kit, name, { direction: 'HORIZONTAL', gap: 'md' });
  node.layoutWrap = 'WRAP';
  node.counterAxisAlignItems = 'MIN';
  return node;
}

function spaceBar(kit: Kit, name: string): FrameNode {
  const item = frame(kit, `space/${name}`, { direction: 'HORIZONTAL', gap: 'sm' });
  const bar = figma.createFrame();
  bar.name = 'Size';
  bar.resize(8, 16);
  bar.setBoundVariable('width', variable(kit, `space/${name}`));
  fill(kit, bar, 'primary');
  item.appendChild(bar);
  item.appendChild(text(kit, { characters: `space/${name}`, role: 'textMuted', size: 'sm' }));
  return item;
}

function heading(kit: Kit, characters: string): TextNode {
  return text(kit, { characters, role: 'text', size: 'lg', font: 'bold' });
}

/**
 * The foundations page: every colour role in the active theme, the spacing scale and the type
 * sizes. Every value is bound to a variable, so switching the theme repaints it.
 */
export function buildFoundations(kit: Kit, foundations: Foundations): FrameNode {
  const page = frame(kit, 'Foundations', {
    direction: 'VERTICAL',
    gap: 'xl',
    padX: 'xl',
    padY: 'xl',
  });
  fill(kit, page, 'bg');
  const colours = row(kit, 'Colour roles');
  colours.resize(960, colours.height);
  colours.primaryAxisSizingMode = 'FIXED';
  for (const role of colorRoles) {
    colours.appendChild(swatch(kit, role));
  }
  const spacing = frame(kit, 'Spacing', { direction: 'VERTICAL', gap: 'sm' });
  for (const name of Object.keys(foundations.space)) {
    spacing.appendChild(spaceBar(kit, name));
  }
  const type = frame(kit, 'Type sizes', { direction: 'VERTICAL', gap: 'sm' });
  for (const size of ['lg', 'md', 'sm'] as const) {
    type.appendChild(
      text(kit, { characters: `font-size/${size}: The tide is in at six`, role: 'text', size })
    );
  }
  for (const [title, section] of [
    ['Colour roles', colours],
    ['Spacing', spacing],
    ['Type', type],
  ] as const) {
    page.appendChild(heading(kit, title));
    page.appendChild(section);
  }
  return page;
}
