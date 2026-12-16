/** A colour as read from Figma: its hex, and the variable it is bound to, if any. */
export interface RawPaint {
  hex: string;
  opacity: number;
  variableId?: string | undefined;
}

export interface RawLayout {
  mode: 'HORIZONTAL' | 'VERTICAL' | 'GRID';
  gap: number;
  /** Top, right, bottom, left. */
  padding: readonly [number, number, number, number];
}

export interface RawText {
  characters: string;
  /** Null when the text mixes sizes. */
  fontSize: number | null;
}

export interface RawComponent {
  name: string;
  properties: Readonly<Record<string, string | boolean>>;
}

/** A Figma node copied into plain data, so the snapshot logic runs and is tested without Figma. */
export interface RawNode {
  type: string;
  name: string;
  width: number;
  height: number;
  fills: readonly RawPaint[];
  strokes: readonly RawPaint[];
  radius: number | null;
  layout: RawLayout | null;
  /** Bound fields, such as `itemSpacing` or `paddingLeft`, mapped to variable ids. */
  bound: Readonly<Record<string, string>>;
  text: RawText | null;
  /** Set on an instance: its component set (or component) name and property values. */
  component: RawComponent | null;
  children: readonly RawNode[];
}
