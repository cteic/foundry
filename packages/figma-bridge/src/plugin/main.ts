import type { Bundle } from '../bundle.ts';
import { applyVariables } from './apply-variables.ts';
import { loadFonts } from './draw.ts';
import { buildLibrary } from './library.ts';
import { parseToPlugin, type ToWindow } from './messages.ts';
import { readNode } from './read-node.ts';
import { toSnapshot } from './snapshot.ts';
import { planVariables } from './variable-plan.ts';

const THEME_KEY = 'theme';
const CODE_KEY = 'bridge-code';
const PNG_SCALE = 2;

function post(message: ToWindow) {
  figma.ui.postMessage(message);
}

function status(text: string, isError = false) {
  post({ type: 'status', text, isError });
}

async function sync(bundle: Bundle, themeId: string, shouldBuild: boolean) {
  const variables = await applyVariables(planVariables(bundle, themeId));
  figma.root.setPluginData(THEME_KEY, themeId);
  if (!shouldBuild) {
    status(`Theme is now ${themeId}. ${String(variables.size)} variables up to date.`);
    return;
  }
  const report = await buildLibrary({ variables, fonts: await loadFonts() }, bundle);
  const parts = [
    `Theme ${themeId}.`,
    report.built.length > 0 ? `Built ${report.built.join(', ')}.` : 'No new components.',
    report.skipped.length > 0 ? `Kept ${report.skipped.join(', ')}.` : '',
  ];
  status(parts.filter((part) => part !== '').join(' '));
}

async function variableNames(): Promise<Map<string, string>> {
  const variables = await figma.variables.getLocalVariablesAsync();
  return new Map(variables.map((variable) => [variable.id, variable.name]));
}

async function componentNames(): Promise<Set<string>> {
  await figma.loadAllPagesAsync();
  const sets = figma.root.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] });
  return new Set(
    sets.filter((node) => node.parent?.type !== 'COMPONENT_SET').map((node) => node.name)
  );
}

async function snapshot(shouldExportPng: boolean) {
  const [node] = figma.currentPage.selection;
  if (node === undefined) {
    status('Select one frame first.', true);
    return;
  }
  const raw = await readNode(node);
  const result = toSnapshot(raw, {
    file: figma.root.name,
    theme: figma.root.getPluginData(THEME_KEY),
    variableNames: await variableNames(),
    componentNames: await componentNames(),
  });
  const bytes = shouldExportPng
    ? await node.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: PNG_SCALE } })
    : undefined;
  const png = bytes === undefined ? {} : { png: figma.base64Encode(bytes) };
  post({ type: 'snapshot', name: node.name, snapshot: result, ...png });
}

async function handle(message: unknown) {
  const parsed = parseToPlugin(message);
  if (parsed === undefined) {
    return;
  }
  if (parsed.type === 'sync') {
    await sync(parsed.bundle, parsed.themeId, parsed.shouldBuild);
  } else if (parsed.type === 'snapshot') {
    await snapshot(parsed.shouldExportPng);
  } else {
    await figma.clientStorage.setAsync(CODE_KEY, parsed.code);
  }
}

async function start() {
  figma.showUI(__html__, { width: 360, height: 560, themeColors: true });
  figma.ui.onmessage = (message: unknown) => {
    handle(message).catch((error: unknown) => {
      status(error instanceof Error ? error.message : 'Something went wrong', true);
    });
  };
  const code: unknown = await figma.clientStorage.getAsync(CODE_KEY);
  post({
    type: 'ready',
    code: typeof code === 'string' ? code : '',
    themeId: figma.root.getPluginData(THEME_KEY),
  });
}

void start();
