/**
 * Radial mind-map layout.
 *
 * A pure function: nodes in, coordinates out. The renderer only draws what this
 * returns, which is what makes the geometry testable (no SVG, no DOM).
 *
 * Model: root at the origin; every branch owns an angular sector; children are
 * spread evenly inside their parent's sector, with radius growing per depth. That
 * keeps siblings adjacent and avoids the classic "labels pile up at 3 o'clock"
 * problem of naive radial layouts.
 */

import type { MindMapNode } from '../types';

export interface PlacedNode {
  id: string;
  label: string;
  name?: string;
  x: number;
  y: number;
  depth: number;
  angle: number; // radians
  parentId: string | null;
  color?: MindMapNode['color'];
  /** Formula / one-line reason shown as the chip's second line on the canvas. */
  note?: string;
  childIds: string[];
  hasChildren: boolean;
}

export interface MindMapLayout {
  nodes: PlacedNode[];
  byId: Record<string, PlacedNode>;
  width: number;
  height: number;
  maxRadius: number;
  depth: number;
}

/** Radius of each ring. Depth 0 = centre. */
const RING_RADII = [0, 190, 330, 440, 530];

export function ringRadius(depth: number): number {
  if (depth <= 0) return 0;
  return RING_RADII[Math.min(depth, RING_RADII.length - 1)] + (depth > RING_RADII.length - 1 ? (depth - RING_RADII.length + 1) * 90 : 0);
}

/**
 * Lay the tree out. Orphans (a child whose parent is missing, e.g. after a bad
 * import) are re-parented to the root rather than dropped, so the canvas never
 * quietly loses somebody's notes.
 */
export function layoutRadialTree(nodes: MindMapNode[]): MindMapLayout {
  const list = Array.isArray(nodes) ? nodes.filter((n) => n && n.id) : [];
  const ids = new Set(list.map((n) => n.id));
  const root = list.find((n) => !n.parentId) || list[0];

  const childrenOf = new Map<string, MindMapNode[]>();
  for (const n of list) {
    if (n === root) continue;
    const parent = n.parentId && ids.has(n.parentId) ? n.parentId : root ? root.id : null;
    if (!parent) continue;
    childrenOf.set(parent, [...(childrenOf.get(parent) || []), n]);
  }

  const placed: PlacedNode[] = [];
  if (!root) {
    return { nodes: [], byId: {}, width: 0, height: 0, maxRadius: 0, depth: 0 };
  }

  const visit = (
    node: MindMapNode,
    depth: number,
    startAngle: number,
    sweep: number,
    parentId: string | null
  ) => {
    const angle = depth === 0 ? 0 : startAngle + sweep / 2;
    const radius = ringRadius(depth);
    const kids = childrenOf.get(node.id) || [];
    const resolvedLabel = (node.label || node.name || 'Untitled').trim();
    const entry: PlacedNode = {
      id: node.id,
      label: resolvedLabel,
      name: node.name || resolvedLabel,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      depth,
      angle,
      parentId,
      color: node.color,
      ...(node.note ? { note: node.note } : {}),
      childIds: kids.map((k) => k.id),
      hasChildren: kids.length > 0,
    };
    placed.push(entry);

    if (kids.length) {
      // Deeper rings get the full circle only at the root; children of a leaf
      // branch stay inside the parent's sector so branches never overlap.
      const gap = depth === 0 ? 0 : sweep * 0.06;
      const usable = Math.max(0.08, sweep - gap * (kids.length - 1));
      const step = usable / kids.length;
      let cursor = startAngle + (gap * (kids.length - 1)) / kids.length / 2;
      kids.forEach((kid) => {
        const kidSweep = depth === 0 ? step : Math.min(step, sweep);
        visit(kid, depth + 1, cursor, kidSweep, node.id);
        cursor += step + gap;
      });
    }
  };

  visit(root, 0, -Math.PI, Math.PI * 2, null);

  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;
  let maxRadius = 0;
  let depth = 0;
  for (const p of placed) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
    maxRadius = Math.max(maxRadius, Math.hypot(p.x, p.y));
    depth = Math.max(depth, p.depth);
  }

  const byId: Record<string, PlacedNode> = {};
  for (const p of placed) byId[p.id] = p;

  return {
    nodes: placed,
    byId,
    width: maxX - minX,
    height: maxY - minY,
    maxRadius,
    depth,
  };
}

/** Longest label per ring drives the canvas padding so text is never clipped. */
export function paddingFor(layout: MindMapLayout): { left: number; right: number; top: number; bottom: number } {
  let widest = 0;
  for (const n of layout.nodes) {
    if (n.depth > 0) widest = Math.max(widest, n.label.length * 3.6);
  }
  const side = Math.min(280, Math.max(120, widest));
  return { left: side, right: side, top: 90, bottom: 90 };
}

/** Quadratic bezier from a parent to a child — the "mind map" look. */
export function edgePath(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // Pull the control point sideways for a soft branch curve.
  const cx = mx - dy * 0.12;
  const cy = my + dx * 0.12;
  return `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`;
}

/**
 * How many characters fit on one rendered line, per depth. Kept next to the
 * sizing maths so the wrap and the chip width can never disagree.
 */
const LABEL_LINE_CHARS: Record<number, number> = { 0: 30, 1: 26, 2: 30 };

/**
 * Word-wrap a node label into at most `maxLines` lines.
 *
 * A real chapter revision map writes whole formulae on a branch ("v = u + at",
 * "β = λD/d"), which do not fit an 88 px chip on one line. Wrapping is done here
 * — in the pure layout module — so the renderer and the width maths agree, and
 * so the behaviour is testable without a DOM. Overflow is ellipsised, never
 * silently dropped.
 */
export function wrapNodeLabel(label: string, depth: number, maxLines = 2): string[] {
  const text = String(label ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return [''];
  const perLine = LABEL_LINE_CHARS[Math.min(Math.max(depth, 0), 2)] ?? 30;
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (lines.length === maxLines - 1) {
      // Last allowed line: keep absorbing words so nothing is lost before the
      // final ellipsis pass below.
      current = current ? `${current} ${word}` : word;
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (!current || candidate.length <= perLine) current = candidate;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current || !lines.length) lines.push(current);
  const kept = lines.slice(0, maxLines);
  return kept.map((line, index) => {
    const last = index === kept.length - 1;
    if (last && line.length > perLine) return `${line.slice(0, Math.max(1, perLine - 1))}…`;
    return line;
  });
}

/**
 * Node width grows with the longest wrapped line (not the whole label) and the
 * chip grows taller when the label wraps or the node carries a note — that is
 * how a formula/exception chip ends up readable instead of clipped. Widths stay
 * clamped so one runaway label cannot break the ring.
 */
export function nodeSize(label: string, depth: number, note?: string): { w: number; h: number } {
  const lines = wrapNodeLabel(label, depth);
  const chars = Math.max(4, ...lines.map((line) => line.length));
  const hasNote = Boolean(String(note ?? '').trim()) && depth > 0;
  if (depth === 0) return { w: Math.min(240, 74 + chars * 4.4), h: lines.length > 1 ? 66 : 54 };
  if (depth === 1) return { w: Math.min(190, 58 + chars * 3.9), h: 38 + (lines.length > 1 ? 13 : 0) + (hasNote ? 13 : 0) };
  return { w: Math.min(210, 50 + chars * 3.4), h: 30 + (lines.length > 1 ? 12 : 0) + (hasNote ? 12 : 0) };
}
