/**
 * Mind-map poster layout — turns a chapter's editorial map tree into the
 * printed-poster geometry that `MindMapPoster.tsx` draws as SVG: a dark centre
 * chip, thick tapering branches, and wrapped chips in three columns per side.
 *
 * Why a layout engine instead of a graph library: the target is a fixed A4
 * page (the Oswaal-style revision sheet), so every chapter has to fit the same
 * frame, and chips must never overlap or cut their own text. That needs
 * measurement + wrapping + a shrink loop, not force-directed physics.
 *
 * Pure and deterministic — no DOM measurement, no randomness, no clock. Text
 * is measured from a per-character width table that errs generous (see
 * `measureText`), so a chip is never narrower than the text inside it. Tests
 * pin determinism, non-overlap, text-fits and legend placement.
 */

/** The editorial tree shape: what a chapter record's `map` field holds. */
export interface MapNode {
  label: string;
  note?: string;
  children?: MapNode[];
}

export interface Chip {
  id: string;
  depth: 0 | 1 | 2 | 3;
  label: string;
  note?: string;
  colorIndex: number;
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
  noteLines: string[];
  fontSize: number;
  noteFontSize: number;
  padX: number;
  padY: number;
  /** 1-based reading order, set on first-level (branch) chips only. */
  branchNo?: number;
}

export interface Edge {
  id: string;
  d: string;
  kind: 'branch' | 'link';
  colorIndex: number;
  width: number;
}

export interface LegendItem {
  colorIndex: number;
  text: string;
  /** Where this item's dot starts, in page coordinates. */
  x: number;
}

export interface LegendBox {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  /** X of the title text. */
  titleX: number;
  items: LegendItem[];
}

export interface MapLayout {
  width: number;
  height: number;
  root: Chip;
  chips: Chip[];
  edges: Edge[];
  branchCount: number;
  /** Layout scale that was chosen to fit the page (1 = full size). */
  scale: number;
  /** True when the map fits the standard A4 frame; false means the page grew. */
  fitsPage: boolean;
  /** The bottom strip legend (also carries the footer). Chips never overlap it. */
  legend: LegendBox;
}

/* ------------------------------------------------------------------ */
/* Page frame                                                          */
/* ------------------------------------------------------------------ */

/** A4 landscape proportions (297 × 210 mm) in layout units. */
export const PAGE_W = 1680;
export const PAGE_H = 1188;
const MARGIN = 34;
const V_GAP = 15;
const COL_GAP = 72;
/** Gap between one branch group and the next on the same side. */
const GROUP_GAP = 26;

const FONT = { 0: 22, 1: 14.5, 2: 12.5, 3: 11.5 } as const;
const NOTE_FONT = { 0: 12.5, 1: 11.5, 2: 10.6, 3: 10 } as const;
const PAD_X = { 0: 26, 1: 16, 2: 13, 3: 12 } as const;
const PAD_Y = { 0: 17, 1: 11, 2: 9.5, 3: 8.5 } as const;
const MAX_TEXT_W = { 0: 300, 1: 252, 2: 238, 3: 218 } as const;
const LINE_H = 1.26;
const NOTE_LINE_H = 1.24;

/** Branch colours, in assignment order. Index is stable per branch. */
export const BRANCH_COLORS = [
  '#4f46e5', // indigo
  '#0891b2', // cyan
  '#059669', // emerald
  '#d97706', // amber
  '#dc2626', // red
  '#7c3aed', // violet
  '#db2777', // pink
  '#0f766e', // teal
] as const;

/** Legend copy — fixed here so the layout can reserve real space for it. */
export const LEGEND_TITLE = 'Trace the Mind Map';
export const LEGEND_ITEMS: ReadonlyArray<{ colorIndex: number; text: string }> = [
  { colorIndex: 0, text: 'first level = chapter topic' },
  { colorIndex: 1, text: 'second level = fact / formula' },
  { colorIndex: 2, text: 'third level = condition, exception' },
];

const LEGEND_FONT = 12.5;
/** Height of the bottom strip that holds the legend and the footer. */
const LEGEND_STRIP_H = 52;
const LEGEND_DOT_GAP = 24;

/** Title + items laid out left-to-right; returns the item X positions. */
function legendStrip(pageW: number, pageH: number): LegendBox {
  const x = 26;
  const w = pageW - 52;
  const h = LEGEND_STRIP_H;
  const y = pageH - 26 - h;
  const titleW = measureText(LEGEND_TITLE, LEGEND_FONT, true) + 30;
  let cursor = x + 18 + titleW;
  const items = LEGEND_ITEMS.map((item) => {
    const at = cursor;
    cursor += measureText(item.text, LEGEND_FONT) + LEGEND_DOT_GAP + 30;
    return { ...item, x: at };
  });
  return { x, y, w, h, title: LEGEND_TITLE, titleX: x + 18, items };
}

/* ------------------------------------------------------------------ */
/* Text measurement                                                    */
/* ------------------------------------------------------------------ */

const NARROW = new Set([
  'i', 'l', 'j', 't', 'f', 'r', 'I', '1', '.', ',', ';', ':', "'", '"',
  '|', '!', '(', ')', '[', ']', '{', '}', '-', '\u00b7', ' ',
]);
const WIDE = new Set(['m', 'w', 'M', 'W', '@', '%', '&']);

/** Per-character advance width as a fraction of the font size (generous). */
function charWidth(ch: string, size: number): number {
  if (ch === ' ') return size * 0.32;
  if (NARROW.has(ch)) return size * 0.35;
  if (WIDE.has(ch)) return size * 0.9;
  if (ch >= 'A' && ch <= 'Z') return size * 0.72;
  if (ch >= '0' && ch <= '9') return size * 0.59;
  // Non-ASCII (maths glyphs, Devanagari) runs wider than latin.
  if (ch.charCodeAt(0) > 127) return size * 0.66;
  // 0.56, not 0.53: wide fallback faces (DejaVu, used by server-side SVG
  // renderers) are broader than the app's system-ui stack, and a chip must
  // never be narrower than its own text in either.
  return size * 0.56;
}

/**
 * Estimated advance width of `text`. Deliberately errs ~2% wide: a chip that
 * looks slightly roomy is a chip whose text cannot overflow.
 */
export function measureText(text: string, fontSize: number, bold = false): number {
  let w = 0;
  for (const ch of text) w += charWidth(ch, fontSize);
  // Safety margin: the sheet renders in the reader's system font, which is a
  // touch wider than this table for bold labels and dashes. Under-measuring is
  // what pushes a branch label past its pill, so err on the wide side.
  return w * (bold ? 1.15 : 1.08);
}

/**
 * Greedy word wrap. Never truncates: a word longer than the line box is
 * hard-broken, and the line count is whatever the text needs \u2014 the chip grows
 * taller instead of hiding content.
 */
export function wrapLabel(
  text: string,
  maxWidth: number,
  fontSize: number,
  bold = false,
): string[] {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  const flush = () => {
    if (cur) lines.push(cur);
    cur = '';
  };
  for (const word of words) {
    if (measureText(word, fontSize, bold) > maxWidth) {
      // A single token too long for a line is hard-broken by character count.
      // This has to happen BEFORE it is parked on a fresh line: `cur = word`
      // used to leave the token on one over-wide line, and the chip (whose
      // width is clamped to `maxWidth`) then had text sticking out of its box.
      flush();
      let rest = word;
      while (rest && measureText(rest, fontSize, bold) > maxWidth) {
        let cut = 1;
        while (cut < rest.length && measureText(rest.slice(0, cut + 1), fontSize, bold) <= maxWidth) cut++;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      cur = rest;
      continue;
    }
    const test = cur ? `${cur} ${word}` : word;
    if (measureText(test, fontSize, bold) <= maxWidth) cur = test;
    else {
      flush();
      cur = word;
    }
  }
  flush();
  return lines;
}

/* ------------------------------------------------------------------ */
/* Chips                                                               */
/* ------------------------------------------------------------------ */

interface MeasuredChip {
  chip: Chip;
  node: MapNode;
  children: MeasuredChip[];
}

const round1 = (n: number): number => Math.round(n * 10) / 10;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const r = round1;

function measureChip(
  node: MapNode,
  depth: 0 | 1 | 2 | 3,
  colorIndex: number,
  id: string,
  scale: number,
): MeasuredChip {
  const fontSize = FONT[depth] * scale;
  const noteFontSize = NOTE_FONT[depth] * scale;
  const padX = PAD_X[depth] * scale;
  const padY = PAD_Y[depth] * scale;
  const maxText = MAX_TEXT_W[depth] * scale;
  const lines = wrapLabel(node.label, maxText, fontSize, true);
  const noteLines = node.note ? wrapLabel(node.note, maxText, noteFontSize, false) : [];
  const textW = Math.max(
    ...lines.map((l) => measureText(l, fontSize, true)),
    ...(noteLines.length ? noteLines.map((l) => measureText(l, noteFontSize)) : [0]),
    0,
  );
  const w = round2(Math.min(textW, maxText) + padX * 2);
  const labelH = lines.length * fontSize * LINE_H;
  const noteH = noteLines.length
    ? noteLines.length * noteFontSize * NOTE_LINE_H + 3 * scale
    : 0;
  const h = round2(labelH + noteH + padY * 2);
  return {
    node,
    children: [],
    chip: {
      id,
      depth,
      label: node.label,
      note: node.note,
      colorIndex,
      x: 0,
      y: 0,
      w,
      h,
      lines,
      noteLines,
      fontSize,
      noteFontSize,
      padX,
      padY,
    },
  };
}

/** Re-measure a whole tree at a scale (font sizes and wrap widths shrink). */
function rescaleTree(
  node: MapNode,
  depth: 0 | 1 | 2 | 3,
  colorIndex: number,
  path: string,
  scale: number,
): MeasuredChip {
  const me = measureChip(node, depth, colorIndex, path, scale);
  if (depth < 3 && node.children?.length) {
    me.children = node.children
      .filter((c) => c && String(c.label || '').trim())
      .map((c, i) => rescaleTree(c, (depth + 1) as 1 | 2 | 3, colorIndex, `${path}.${i}`, scale));
  }
  return me;
}

/* ------------------------------------------------------------------ */
/* Vertical blocks                                                      */
/* ------------------------------------------------------------------ */

/** Height of a chip's own children column (grandchildren stacked below). */
function blockHeight(me: MeasuredChip, scale: number): number {
  if (!me.children.length) return me.chip.h;
  const inner = me.children.reduce(
    (sum, child, i) => sum + blockHeight(child, scale) + (i ? V_GAP * scale : 0),
    0,
  );
  return Math.max(me.chip.h, inner);
}

function sideHeight(trees: MeasuredChip[], scale: number, gap: number): number {
  return trees.reduce(
    (sum, t, i) => sum + blockHeight(t, scale) + (i ? gap : 0),
    0,
  );
}

/**
 * Printed posters fill their page. A sparse chapter's branches would otherwise
 * huddle in the middle with two empty bands above and below, so the gap between
 * branch groups is stretched (never past `MAX_STRETCH`) to use the height the
 * map actually has.
 */
const MAX_STRETCH = 150;
function stretchGap(trees: MeasuredChip[], scale: number, availH: number): number {
  const base = GROUP_GAP * scale;
  if (trees.length < 2) return base;
  const extra = availH - sideHeight(trees, scale, base);
  if (extra <= 0) return base;
  return base + Math.min(extra / (trees.length - 1), MAX_STRETCH * scale);
}

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                     */
/* ------------------------------------------------------------------ */

/** A tapering band from the centre chip to a branch chip. */
function branchPath(
  x1: number, y1: number, x2: number, y2: number,
  thick: number, thin: number, dir: 1 | -1,
): string {
  const midX = x1 + (x2 - x1) * 0.45;
  const c2y = y2 - (y2 - y1) * 0.18;
  return [
    `M ${r(x1)} ${r(y1 - thick)}`,
    `C ${r(midX)} ${r(y1 - thick * 0.92)} ${r(x1 + (x2 - x1) * 0.6)} ${r(c2y - thin)} ${r(x2)} ${r(y2 - thin)}`,
    `L ${r(x2)} ${r(y2 + thin)}`,
    `C ${r(x1 + (x2 - x1) * 0.6)} ${r(c2y + thin)} ${r(midX)} ${r(y1 + thick * 0.92)} ${r(x1)} ${r(y1 + thick)}`,
    'Z',
  ].join(' ');
}

/** A thin curved connector between two chips. */
function linkPath(x1: number, y1: number, x2: number, y2: number, dir: 1 | -1): string {
  const dx = Math.abs(x2 - x1);
  return [
    `M ${r(x1)} ${r(y1)}`,
    `C ${r(x1 + dir * dx * 0.45)} ${r(y1)} ${r(x2 - dir * dx * 0.5)} ${r(y2)} ${r(x2)} ${r(y2)}`,
  ].join(' ');
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

interface Side {
  groups: MeasuredChip[];
  colA: number;
  colB: number;
  colC: number;
}

interface Attempt {
  scale: number;
  rootChip: MeasuredChip;
  right: Side;
  left: Side;
  colGap: number;
  halfW: number;
  rightH: number;
  leftH: number;
}

/** Height reserved at the top of the page for the title / MIND MAP header. */
const HEADER_H = 56;

function groupWidths(trees: MeasuredChip[]): { a: number; b: number; c: number } {
  const maxOf = (items: MeasuredChip[]) => items.reduce((m, x) => Math.max(m, x.chip.w), 0);
  const level2 = trees.flatMap((t) => t.children);
  const level3 = level2.flatMap((t) => t.children);
  return { a: maxOf(trees), b: maxOf(level2), c: maxOf(level3) };
}

/** Half the page width a side needs, measured from the centre outwards. */
function halfWidth(side: Side, rootW: number, colGap: number): number {
  if (!side.groups.length) return 0;
  return (
    rootW / 2 +
    colGap +
    side.colA +
    (side.colB ? colGap + side.colB : 0) +
    (side.colC ? colGap + side.colC : 0)
  );
}

/**
 * Lays a chapter map out on an A4-landscape page.
 *
 * Branches alternate right/left in author order, each side stacks its groups
 * around the vertical centre, and the scale is stepped down until everything
 * fits (deterministic — first fit wins). A header band and the "Trace the Mind
 * Map" legend both get real reserved space, so no chip is ever printed under
 * them; a map too dense for every corner gets a taller page instead of a
 * covered chip.
 */
export function layoutMindMap(root: MapNode, opts?: { width?: number; height?: number }): MapLayout {
  const width = opts?.width ?? PAGE_W;
  const height = opts?.height ?? PAGE_H;

  const source: MapNode = {
    label: String(root?.label || 'Chapter').trim(),
    note: root?.note,
    // Every authored branch must reach the sheet: a detailed chapter is allowed
    // to carry many branches, and the page grows instead of dropping content.
    children: (root?.children || []).filter((c) => c && String(c.label || '').trim()),
  };

  // Sparse chapters are scaled UP so the sheet reads like a printed poster
  // instead of a small map floating in white space; dense ones step DOWN —
  // but never past MIN_SCALE. A detailed chapter that cannot fit at a readable
  // size grows the sheet instead: text a student cannot read is worse than a
  // bigger page.
  const SCALES = [
    1.32, 1.26, 1.2, 1.14, 1.08, 1.04,
    1, 0.96, 0.92, 0.88, 0.84,
  ];
  const MIN_SCALE = 0.84;
  
  const attempt = (scale: number): Attempt => {
    const rootChip = measureChip(source, 0, 0, 'root', scale);
    const branches = (source.children || []).map((child, i) =>
      rescaleTree(child, 1, i % BRANCH_COLORS.length, `b${i}`, scale),
    );
    const colGap = COL_GAP * scale;
    const mk = (trees: MeasuredChip[]): Side => {
      const w = groupWidths(trees);
      return { groups: trees, colA: w.a, colB: w.b, colC: w.c };
    };
    branches.forEach((b, i) => treeNo.set(b, i + 1));
    const right = mk(branches.filter((_, i) => i % 2 === 0));
    const left = mk(branches.filter((_, i) => i % 2 === 1));
    const baseGap = GROUP_GAP * scale;
    return {
      scale,
      rootChip,
      right,
      left,
      colGap,
      halfW: Math.max(
        halfWidth(right, rootChip.chip.w, colGap),
        halfWidth(left, rootChip.chip.w, colGap),
      ),
      rightH: sideHeight(right.groups, scale, baseGap),
      leftH: sideHeight(left.groups, scale, baseGap),
    };
  };

  /** Branch number by author order (branch chips alternate sides, so the
   *  numbering has to be assigned from the source order, not the side). */
  const treeNo = new Map<MeasuredChip, number>();

  /** Places every chip and edge for an attempt; returns the drawn geometry. */
  const place = (
    a: Attempt,
    pageW: number,
    pageH: number,
    rightAvail: number,
    leftAvail: number,
    bandTop: number,
  ) => {
    const chips: Chip[] = [];
    const edges: Edge[] = [];
    // The legend strip is part of the page, not part of the chip band — leaving
    // it out of this bound pushed the lower half of every map under the legend.
    const bandBottom = pageH - MARGIN - LEGEND_STRIP_H;
    const centreY = (bandTop + bandBottom) / 2;
    const { scale, rootChip, right, left, colGap } = a;

    rootChip.chip.x = r(pageW / 2 - rootChip.chip.w / 2);
    rootChip.chip.y = r(centreY - rootChip.chip.h / 2);
    chips.push(rootChip.chip);

    const placeSide = (side: Side, dir: 1 | -1, availH: number) => {
      const trees = side.groups;
      if (!trees.length) return;
      const treeOrder = new Map(trees.map((t) => [t, treeNo.get(t) ?? 0]));
      const gap = stretchGap(trees, scale, availH);
      const totalH = sideHeight(trees, scale, gap);
      let cursorY = centreY - totalH / 2;
      const edgeFromCentre = rootChip.chip.w / 2 + colGap;
      const colAx = dir === 1 ? pageW / 2 + edgeFromCentre : pageW / 2 - edgeFromCentre - side.colA;
      const colBx = dir === 1 ? colAx + side.colA + colGap : colAx - colGap - side.colB;
      const colCx = dir === 1 ? colBx + side.colB + colGap : colBx - colGap - side.colC;

      for (const tree of trees) {
        const blockH = blockHeight(tree, scale);
        const blockTop = cursorY;
        tree.chip.x = r(colAx);
        tree.chip.y = r(blockTop + (blockH - tree.chip.h) / 2);
        // Reading order: students follow 1 → N instead of hunting for a start.
        tree.chip.branchNo = treeOrder.get(tree) ?? undefined;
        chips.push(tree.chip);

        const anchorY = Math.max(
          centreY - rootChip.chip.h / 2 + 14 * scale,
          Math.min(centreY + rootChip.chip.h / 2 - 14 * scale, tree.chip.y + tree.chip.h / 2),
        );
        const fromX = dir === 1 ? pageW / 2 + rootChip.chip.w / 2 : pageW / 2 - rootChip.chip.w / 2;
        const toX = dir === 1 ? tree.chip.x : tree.chip.x + tree.chip.w;
        edges.push({
          id: `branch-${tree.chip.id}`,
          kind: 'branch',
          colorIndex: tree.chip.colorIndex,
          width: 9 * scale,
          d: branchPath(fromX, anchorY, toX, tree.chip.y + tree.chip.h / 2, 9 * scale, 2.6 * scale, dir),
        });

        let childY = blockTop;
        for (const child of tree.children) {
          const childBlockH = blockHeight(child, scale);
          child.chip.x = r(dir === 1 ? colBx : colBx + (side.colB - child.chip.w));
          child.chip.y = r(childY + (childBlockH - child.chip.h) / 2);
          chips.push(child.chip);
          const cFromX = dir === 1 ? tree.chip.x + tree.chip.w : tree.chip.x;
          const cToX = dir === 1 ? child.chip.x : child.chip.x + child.chip.w;
          edges.push({
            id: `link-${child.chip.id}`,
            kind: 'link',
            colorIndex: tree.chip.colorIndex,
            width: 1.7 * scale,
            d: linkPath(cFromX, tree.chip.y + tree.chip.h / 2, cToX, child.chip.y + child.chip.h / 2, dir),
          });

          let gcY = childY;
          for (const gc of child.children) {
            gc.chip.x = r(dir === 1 ? colCx : colCx + (side.colC - gc.chip.w));
            gc.chip.y = r(gcY);
            chips.push(gc.chip);
            const gFromX = dir === 1 ? child.chip.x + child.chip.w : child.chip.x;
            const gToX = dir === 1 ? gc.chip.x : gc.chip.x + gc.chip.w;
            const gFromY = Math.max(
              child.chip.y,
              Math.min(child.chip.y + child.chip.h, gc.chip.y + gc.chip.h / 2),
            );
            edges.push({
              id: `link-${gc.chip.id}`,
              kind: 'link',
              colorIndex: tree.chip.colorIndex,
              width: 1.4 * scale,
              d: linkPath(gFromX, gFromY, gToX, gc.chip.y + gc.chip.h / 2, dir),
            });
            gcY += gc.chip.h + V_GAP * scale;
          }
          childY += childBlockH + V_GAP * scale;
        }
        cursorY = blockTop + blockH + gap;
      }
    };

    placeSide(right, 1, rightAvail);
    placeSide(left, -1, leftAvail);
    return { chips, edges };
  };

  /** Chips live between the header band and the legend strip — never under
   *  either, so the printed sheet is always readable. */
  const bandTopFor = () => MARGIN + HEADER_H;
  const bandBottomFor = (pageH: number) => pageH - MARGIN - LEGEND_STRIP_H;

  const build = (
    a: Attempt,
    pageW: number,
    pageH: number,
    fitsPage: boolean,
  ): MapLayout => {
    const bandTop = bandTopFor();
    const bandAvail = bandBottomFor(pageH) - bandTop;
    const { chips: placed, edges } = place(a, pageW, pageH, bandAvail, bandAvail, bandTop);
    return {
      width: pageW,
      height: pageH,
      root: a.rootChip.chip,
      chips: placed,
      edges,
      branchCount: (source.children || []).length,
      scale: a.scale,
      fitsPage,
      legend: legendStrip(pageW, pageH),
    };
  };

  for (const scale of SCALES) {
    const a = attempt(scale);
    const bandTop = bandTopFor();
    const avail = bandBottomFor(height) - bandTop;
    if (a.halfW <= width / 2 - MARGIN && a.rightH <= avail && a.leftH <= avail) {
      return build(a, width, height, true);
    }
  }

  // Too detailed for one readable A4: keep the type size readable and grow the
  // sheet (A3-ish), instead of shrinking 100 chips into illegibility.
  const a = attempt(MIN_SCALE);
  const pageW = Math.max(width, Math.ceil((a.halfW + MARGIN) * 2));
  const pageH = Math.max(height, Math.ceil(Math.max(a.rightH, a.leftH) + MARGIN * 2 + HEADER_H + LEGEND_STRIP_H));
  return build(a, pageW, pageH, pageW === width && pageH === height);
}
