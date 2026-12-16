import type { Bundle } from '../bundle.ts';
import type { ComponentSpec } from '../components.ts';
import { drawBadge, drawButton, drawMonoValue } from './atoms.ts';
import { buildComponent, type DrawVariant } from './component-set.ts';
import { fill, frame, GENERATED_KEY, markGenerated, text, type Kit } from './draw.ts';
import { buildFoundations } from './foundations.ts';
import { drawCard, drawField } from './molecules.ts';

const drawers: Readonly<Record<string, DrawVariant>> = {
  Button: drawButton,
  Badge: drawBadge,
  MonoValue: drawMonoValue,
  Field: drawField,
  Card: drawCard,
};

export interface BuildReport {
  built: string[];
  skipped: string[];
  missingDrawer: string[];
}

/**
 * Figma's free plan allows only a few pages, so the library asks for its two and falls back to
 * the current page when Figma refuses another.
 */
async function pageFor(name: string): Promise<PageNode> {
  await figma.loadAllPagesAsync();
  const existing = figma.root.children.find((page) => page.name === name);
  if (existing !== undefined) {
    return existing;
  }
  try {
    const page = figma.createPage();
    page.name = name;
    return page;
  } catch {
    return figma.currentPage;
  }
}

function findGenerated(page: PageNode, value: string): SceneNode | undefined {
  return page.children.find((node) => node.getPluginData(GENERATED_KEY) === value);
}

function levelSection(kit: Kit, page: PageNode, level: 'atom' | 'molecule'): FrameNode {
  const value = `level:${level}`;
  const found = findGenerated(page, value);
  if (found?.type === 'FRAME') {
    return found;
  }
  const title = level === 'atom' ? 'Atoms' : 'Molecules';
  const section = frame(kit, title, { direction: 'VERTICAL', gap: 'lg', padX: 'xl', padY: 'xl' });
  fill(kit, section, 'bg');
  section.appendChild(text(kit, { characters: title, role: 'text', size: 'lg', font: 'bold' }));
  section.x = level === 'atom' ? 0 : 900;
  markGenerated(section, value);
  page.appendChild(section);
  return section;
}

interface SpecTarget {
  page: PageNode;
  report: BuildReport;
}

function buildSpec(kit: Kit, spec: ComponentSpec, { page, report }: SpecTarget) {
  const draw = drawers[spec.name];
  if (draw === undefined) {
    report.missingDrawer.push(spec.name);
    return;
  }
  const parent = levelSection(kit, page, spec.level);
  if (parent.findChild((node) => node.getPluginData(GENERATED_KEY) === `component:${spec.name}`)) {
    report.skipped.push(spec.name);
    return;
  }
  buildComponent(kit, { spec, draw, parent });
  report.built.push(spec.name);
}

/**
 * Draws the foundations page and every component the bundle lists. A component that is already
 * in the file is left alone, because redrawing it would detach every instance a design uses.
 * Theme changes need no redraw: they re-point variables.
 */
export async function buildLibrary(kit: Kit, bundle: Bundle): Promise<BuildReport> {
  const report: BuildReport = { built: [], skipped: [], missingDrawer: [] };
  const foundationsPage = await pageFor('Foundations');
  if (findGenerated(foundationsPage, 'foundations') === undefined) {
    const sheet = buildFoundations(kit, bundle.foundations);
    markGenerated(sheet, 'foundations');
    foundationsPage.appendChild(sheet);
  }
  const componentsPage = await pageFor('Components');
  for (const spec of bundle.components) {
    buildSpec(kit, spec, { page: componentsPage, report });
  }
  return report;
}
