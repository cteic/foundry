import { formatNumber, layoutDiagram } from './layout.js';
import type {
  DiagramLayout,
  DiagramLayoutOptions,
  DiagramSpec,
  DiagramTone,
  PositionedNode,
  RoutedEdge,
} from './types.js';

export interface RenderDiagramOptions extends DiagramLayoutOptions {
  /** Prefix for element ids. Must be unique per page when one page holds several diagrams. */
  idPrefix: string;
  /** Class added to the root <svg>. */
  className?: string;
}

/**
 * Theme hooks. Set these CSS custom properties on any ancestor to re-skin a
 * diagram; the fallbacks give a neutral light theme.
 */
export const diagramCssVariables = {
  nodeFill: '--cteic-diagram-node-fill',
  nodeStroke: '--cteic-diagram-node-stroke',
  text: '--cteic-diagram-text',
  muted: '--cteic-diagram-muted',
  highlightFill: '--cteic-diagram-highlight-fill',
  highlightStroke: '--cteic-diagram-highlight-stroke',
  highlightText: '--cteic-diagram-highlight-text',
  edge: '--cteic-diagram-edge',
  background: '--cteic-diagram-background',
} as const;

interface ToneColours {
  fill: string;
  stroke: string;
  label: string;
  detail: string;
}

const cssVar = (name: string, fallback: string): string => `var(${name},${fallback})`;

const v = diagramCssVariables;
const textColour = cssVar(v.text, '#1f2937');
const mutedColour = cssVar(v.muted, '#4b5563');
const strokeColour = cssVar(v.nodeStroke, '#c7ccd1');
const highlightText = cssVar(v.highlightText, '#ffffff');
const edgeColour = cssVar(v.edge, '#6b7280');
const backgroundColour = cssVar(v.background, '#ffffff');

const toneColours: Record<DiagramTone, ToneColours> = {
  default: {
    fill: cssVar(v.nodeFill, '#ffffff'),
    stroke: strokeColour,
    label: textColour,
    detail: mutedColour,
  },
  highlight: {
    fill: cssVar(v.highlightFill, '#1f2937'),
    stroke: cssVar(v.highlightStroke, '#1f2937'),
    label: highlightText,
    detail: highlightText,
  },
  muted: {
    fill: cssVar(v.background, '#f3f4f6'),
    stroke: strokeColour,
    label: mutedColour,
    detail: mutedColour,
  },
};

const ID_PATTERN = /^[A-Za-z][\w-]*$/;

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function renderNode(node: PositionedNode, layout: DiagramLayout): string {
  const tone = toneColours[node.tone ?? 'default'];
  const x = formatNumber(node.x + layout.paddingX);
  const baseline = node.y + layout.paddingY + layout.lineHeight * 0.72;
  const detailSize = formatNumber(layout.fontSize - 1);
  const detail = (node.detail ?? [])
    .map((text, index) => {
      const y = formatNumber(baseline + layout.lineHeight * (index + 1));
      return `<text x="${x}" y="${y}" style="fill:${tone.detail}" font-size="${detailSize}">${escapeXml(text)}</text>`;
    })
    .join('');
  const rect = `<rect x="${formatNumber(node.x)}" y="${formatNumber(node.y)}" width="${formatNumber(node.width)}" height="${formatNumber(node.height)}" rx="10" style="fill:${tone.fill};stroke:${tone.stroke}" stroke-width="1.5"/>`;
  const label = `<text x="${x}" y="${formatNumber(baseline)}" style="fill:${tone.label}" font-size="${formatNumber(layout.fontSize)}" font-weight="700">${escapeXml(node.label)}</text>`;
  return `<g data-node="${escapeXml(node.id)}">${rect}${label}${detail}</g>`;
}

function renderEdge(edge: RoutedEdge, layout: DiagramLayout, arrowId: string): string {
  const dash = edge.style === 'dashed' ? ' stroke-dasharray="6 5"' : '';
  const path = `<path d="${edge.path}" fill="none" style="stroke:${edgeColour}" stroke-width="1.5"${dash} marker-end="url(#${arrowId})"/>`;
  const label =
    edge.label === undefined
      ? ''
      : `<text x="${formatNumber(edge.labelAt.x)}" y="${formatNumber(edge.labelAt.y + 4)}" text-anchor="middle" font-size="${formatNumber(layout.fontSize - 2)}" style="fill:${mutedColour};stroke:${backgroundColour}" stroke-width="5" stroke-linejoin="round" paint-order="stroke">${escapeXml(edge.label)}</text>`;
  return `<g data-edge="${escapeXml(edge.from)}-${escapeXml(edge.to)}">${path}${label}</g>`;
}

/**
 * Render a diagram to a self-contained SVG string with no script and no
 * external requests. Text stays real text, and the root carries role="img"
 * with the spec's title and description, so assistive tech reads one summary.
 */
export function renderDiagramSvg(spec: DiagramSpec, options: RenderDiagramOptions): string {
  if (!ID_PATTERN.test(options.idPrefix)) {
    throw new Error(
      `idPrefix "${options.idPrefix}" must start with a letter and use only letters, digits, - and _.`
    );
  }
  const layout = layoutDiagram(spec, options);
  const prefix = options.idPrefix;
  const arrowId = `${prefix}-arrow`;
  const width = formatNumber(layout.width);
  const height = formatNumber(layout.height);
  const className =
    options.className === undefined ? '' : ` class="${escapeXml(options.className)}"`;

  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="${prefix}-title ${prefix}-desc"${className} data-direction="${layout.direction}" font-family="inherit">`;
  const heading = `<title id="${prefix}-title">${escapeXml(spec.title)}</title><desc id="${prefix}-desc">${escapeXml(spec.description)}</desc>`;
  const defs = `<defs><marker id="${arrowId}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" style="fill:${edgeColour}"/></marker></defs>`;
  const edges = layout.edges.map((edge) => renderEdge(edge, layout, arrowId)).join('');
  const nodes = layout.nodes.map((node) => renderNode(node, layout)).join('');

  return `${open}${heading}${defs}${edges}${nodes}</svg>`;
}
