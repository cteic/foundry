export type DiagramTone = 'default' | 'highlight' | 'muted';

export type DiagramEdgeStyle = 'solid' | 'dashed';

export type DiagramDirection = 'horizontal' | 'vertical';

export interface DiagramNode {
  id: string;
  label: string;
  detail?: readonly string[];
  tone?: DiagramTone;
  /** Overrides the layout's nodeWidth for this node. */
  width?: number;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
  style?: DiagramEdgeStyle;
}

export interface DiagramSpec {
  /** Short name, rendered as the SVG <title>. */
  title: string;
  /** What the diagram shows, in full sentences. Rendered as the SVG <desc>. */
  description: string;
  nodes: readonly DiagramNode[];
  /** Node ids per lane. Lanes run left to right, or top to bottom when vertical. */
  lanes: readonly (readonly string[])[];
  edges: readonly DiagramEdge[];
}

export interface DiagramLayoutOptions {
  direction?: DiagramDirection;
  nodeWidth?: number;
  fontSize?: number;
  lineHeight?: number;
  paddingX?: number;
  paddingY?: number;
  laneGap?: number;
  nodeGap?: number;
  margin?: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface PositionedNode extends Omit<DiagramNode, 'width'> {
  x: number;
  y: number;
  width: number;
  height: number;
  lane: number;
}

export interface RoutedEdge extends DiagramEdge {
  path: string;
  labelAt: Point;
}

export interface DiagramLayout {
  width: number;
  height: number;
  direction: DiagramDirection;
  fontSize: number;
  lineHeight: number;
  paddingX: number;
  paddingY: number;
  nodes: PositionedNode[];
  edges: RoutedEdge[];
}
