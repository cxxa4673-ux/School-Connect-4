import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { Button } from '../ui/Button';
import type { MindChapter, MindNode } from './types';
import { wrapLines } from './mindMapLib';

/**
 * Excalidraw-style 4-level mind-map canvas (native React SVG).
 *
 * Layout ports the supplied design's engine: centre root ellipse, L1 branch
 * boxes at x=±425, L2 at ±860, L3 at ±1275, L4 at ±1655, with block heights
 * that grow with visible children and curved dashed connectors. Pan by
 * dragging the paper (not a node), wheel/buttons zoom around the centre,
 * Fit/Expand All/2-Level/Compact mirror the design's toolbar semantics.
 * Node click selects (drawer in the parent); +/- chips toggle collapse.
 */

const L4_H = 112;
const L4_GAP = 10;
const L3_H = 126;
const L3_GAP = 12;
const L2_H = 154;
const L2_GAP = 16;
const L1_H = 192;
const L1_GAP = 36;

const SKETCH_FONT = "'Caveat', 'Segoe Print', cursive";

type CollapsedMap = Record<string, boolean>;

interface Positioned {
  node: MindNode;
  level: number;
  x: number;
  y: number;
  branchColor: string;
  side: number;
}

interface Edge {
  d: string;
  stroke: string;
  width: number;
  dash: string;
  opacity: number;
}

interface Layout {
  positions: Positioned[];
  edges: Edge[];
  bounds: { x: number; y: number; w: number; h: number };
  leftBoundX: number;
  rightBoundX: number;
  frameHalfH: number;
}

function l3BlockHeight(n: MindNode, collapsed: CollapsedMap): number {
  const kids = n.children || [];
  if (!kids.length || collapsed[n.id]) return L3_H;
  return Math.max(L3_H, kids.length * L4_H + (kids.length - 1) * L4_GAP);
}

function l2BlockHeight(n: MindNode, collapsed: CollapsedMap): number {
  const kids = n.children || [];
  if (!kids.length || collapsed[n.id]) return L2_H;
  const sum = kids.reduce((acc, c) => acc + l3BlockHeight(c, collapsed), 0) + (kids.length - 1) * L2_GAP;
  return Math.max(L2_H, sum);
}

function l1BlockHeight(n: MindNode, collapsed: CollapsedMap): number {
  const kids = n.children || [];
  if (!kids.length || collapsed[n.id]) return L1_H + 14;
  const sum = kids.reduce((acc, c) => acc + l2BlockHeight(c, collapsed), 0) + (kids.length - 1) * L2_GAP;
  return Math.max(L1_H + 14, sum);
}

function computeLayout(ch: MindChapter, collapsed: CollapsedMap): Layout {
  const positions: Positioned[] = [];
  const edges: Edge[] = [];
  const flags = { l3L: false, l3R: false, l4L: false, l4R: false };

  const layoutSide = (list: MindNode[], dir: number): number => {
    const heights = list.map((b) => l1BlockHeight(b, collapsed));
    const totalH = heights.reduce((a, h) => a + h, 0) + Math.max(0, list.length - 1) * L1_GAP;
    let curY = -totalH / 2;

    list.forEach((b, i) => {
      const bH = heights[i];
      const bx = dir * 425;
      const by = curY + bH / 2;
      curY += bH + L1_GAP;
      const color = b.color || '#0284c7';
      positions.push({ node: b, level: 1, x: bx, y: by, branchColor: color, side: dir });

      const sx = dir * 185;
      const sy = (i - (list.length - 1) / 2) * 18;
      edges.push({
        d: `M ${sx} ${sy} C ${dir * 225} ${sy + (by - sy) * 0.16}, ${dir * 235} ${by}, ${bx - dir * 175} ${by}`,
        stroke: color, width: 2.7, dash: '9 4', opacity: 1,
      });

      if (collapsed[b.id] || !(b.children && b.children.length)) return;
      const l2Heights = b.children.map((c) => l2BlockHeight(c, collapsed));
      const l2Sum = l2Heights.reduce((a, h) => a + h, 0) + (b.children.length - 1) * L2_GAP;
      let curC = by - l2Sum / 2;
      const togX = bx + dir * 175;

      b.children.forEach((c, ci) => {
        const cH = l2Heights[ci];
        const cx = dir * 860;
        const cy = curC + cH / 2;
        curC += cH + L2_GAP;
        positions.push({ node: c, level: 2, x: cx, y: cy, branchColor: color, side: dir });
        edges.push({
          d: `M ${togX + dir * 11} ${by} C ${togX + dir * 52} ${by}, ${cx - dir * 195} ${cy}, ${cx - dir * 166} ${cy}`,
          stroke: color, width: 1.9, dash: '6 3', opacity: 0.82,
        });

        if (collapsed[c.id] || !(c.children && c.children.length)) return;
        if (dir < 0) flags.l3L = true; else flags.l3R = true;
        const l2TogX = cx + dir * 166;
        const l3Heights = c.children.map((l3) => l3BlockHeight(l3, collapsed));
        const l3Sum = l3Heights.reduce((a, h) => a + h, 0) + (c.children.length - 1) * L3_GAP;
        let curL3 = cy - l3Sum / 2;

        c.children.forEach((l3, l3i) => {
          const l3H = l3Heights[l3i];
          const lx = dir * 1275;
          const ly = curL3 + l3H / 2;
          curL3 += l3H + L3_GAP;
          positions.push({ node: l3, level: 3, x: lx, y: ly, branchColor: color, side: dir });
          edges.push({
            d: `M ${l2TogX + dir * 9.5} ${cy} C ${l2TogX + dir * 42} ${cy}, ${lx - dir * 175} ${ly}, ${lx - dir * 154} ${ly}`,
            stroke: color, width: 1.5, dash: '4 3', opacity: 0.72,
          });

          if (collapsed[l3.id] || !(l3.children && l3.children.length)) return;
          if (dir < 0) flags.l4L = true; else flags.l4R = true;
          const l3TogX = lx + dir * 154;
          const l4Sum = l3.children.length * L4_H + (l3.children.length - 1) * L4_GAP;
          let curL4 = ly - l4Sum / 2;
          l3.children.forEach((l4) => {
            const l4x = dir * 1655;
            const l4y = curL4 + L4_H / 2;
            curL4 += L4_H + L4_GAP;
            positions.push({ node: l4, level: 4, x: l4x, y: l4y, branchColor: color, side: dir });
            edges.push({
              d: `M ${l3TogX + dir * 8.5} ${ly} C ${l3TogX + dir * 36} ${ly}, ${l4x - dir * 160} ${l4y}, ${l4x - dir * 142} ${l4y}`,
              stroke: color, width: 1.3, dash: '3 3', opacity: 0.68,
            });
          });
        });
      });
    });
    return totalH;
  };

  const leftH = layoutSide(ch.branches.filter((b) => b.side !== 'right'), -1);
  const rightH = layoutSide(ch.branches.filter((b) => b.side === 'right'), 1);
  const maxHalfH = Math.max(leftH / 2, rightH / 2, 250);
  const leftBoundX = flags.l4L ? -1835 : flags.l3L ? -1455 : -1055;
  const rightBoundX = flags.l4R ? 1835 : flags.l3R ? 1455 : 1055;
  const frameHalfH = Math.ceil(maxHalfH + 48);

  return {
    positions,
    edges,
    bounds: {
      x: leftBoundX - 25,
      y: -(frameHalfH + 25),
      w: rightBoundX - leftBoundX + 50,
      h: (frameHalfH + 25) * 2,
    },
    leftBoundX,
    rightBoundX,
    frameHalfH,
  };
}

export interface MindMapCanvasProps {
  chapter: MindChapter;
  collapsed: CollapsedMap;
  mastered: Record<string, boolean>;
  selectedId: string | null;
  themeDark: boolean;
  onSelectNode: (id: string) => void;
  onToggleNode: (id: string) => void;
  onExpandAll: () => void;
  onTwoLevel: () => void;
  onCompact: () => void;
}

export function MindMapCanvas({
  chapter: ch,
  collapsed,
  mastered,
  selectedId,
  themeDark,
  onSelectNode,
  onToggleNode,
  onExpandAll,
  onTwoLevel,
  onCompact,
}: MindMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: number; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const [cam, setCam] = useState({ x: 0, y: 0, scale: 0.6 });

  const layout = useMemo(() => computeLayout(ch, collapsed), [ch, collapsed]);
  const boundsRef = useRef(layout.bounds);
  boundsRef.current = layout.bounds;

  const ink = themeDark ? '#f1f5f9' : '#1e293b';
  const cardBg = themeDark ? '#181d2b' : '#ffffff';
  const subBg = themeDark ? '#22293b' : '#fffdf7';
  const leafBg = themeDark ? '#1e293b' : '#f8fafc';
  const hlYellow = themeDark ? 'rgba(250, 204, 21, 0.22)' : '#fef08a';
  const mutedInk = themeDark ? '#94a3b8' : '#475569';

  const fit = useCallback(() => {
    const box = containerRef.current;
    if (!box) return;
    const vw = box.clientWidth || 1000;
    const vh = box.clientHeight || 640;
    const b = boundsRef.current;
    const pad = vw < 640 ? 14 : 34;
    const minScale = vw < 640 ? 0.24 : 0.2;
    const s = Math.max(minScale, Math.min(1.12, Math.min((vw - pad * 2) / b.w, (vh - pad * 2) / b.h)));
    setCam({ scale: s, x: vw / 2 - (b.x + b.w / 2) * s, y: vh / 2 - (b.y + b.h / 2) * s });
  }, []);

  const zoomBy = useCallback((f: number) => {
    const box = containerRef.current;
    if (!box) return;
    const cx = box.clientWidth / 2;
    const cy = box.clientHeight / 2;
    setCam((prev) => {
      const next = Math.max(0.18, Math.min(2.2, prev.scale * f));
      const ratio = next / prev.scale;
      return { scale: next, x: cx - (cx - prev.x) * ratio, y: cy - (cy - prev.y) * ratio };
    });
  }, []);

  // Fit when a new chapter mounts; keep fit on window resize (design behaviour).
  useEffect(() => {
    const t = window.setTimeout(fit, 30);
    return () => window.clearTimeout(t);
  }, [ch.id, fit]);

  useEffect(() => {
    const onResize = () => fit();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fit]);

  // Wheel zoom (non-passive so the surrounding page does not scroll away).
  useEffect(() => {
    const box = containerRef.current;
    if (!box) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.12 : 0.89);
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  const fitSoon = () => window.setTimeout(fit, 60);

  const totalL2 = ch.branches.reduce((a, b) => a + (b.children || []).length, 0);
  const totalL3 = ch.branches.reduce((a, b) => a + (b.children || []).reduce((x, c) => x + (c.children || []).length, 0), 0);
  const totalL4 = ch.branches.reduce((a, b) => a + (b.children || []).reduce((x, c) => x + (c.children || []).reduce((y, l3) => y + (l3.children || []).length, 0), 0), 0);
  const stats = `· ${ch.num} · ${ch.branches.length} L1 · ${totalL2} L2 · ${totalL3} L3${totalL4 ? ` · ${totalL4} L4` : ''} (${1 + ch.branches.length + totalL2 + totalL3 + totalL4} Cards)`;

  const toggleChip = (p: Positioned, r: number, fontSize: number) => (
    <g
      key={`tog-${p.node.id}`}
      data-mm-toggle={p.node.id}
      style={{ cursor: 'pointer' }}
      onClick={(e) => {
        e.stopPropagation();
        onToggleNode(p.node.id);
      }}
    >
      <circle cx={p.x + p.side * (p.level === 1 ? 175 : p.level === 2 ? 166 : 154)} cy={p.y} r={r} fill={cardBg} stroke={p.branchColor} strokeWidth={p.level === 1 ? 2 : 1.7} />
      <text x={p.x + p.side * (p.level === 1 ? 175 : p.level === 2 ? 166 : 154)} y={p.y} textAnchor="middle" dominantBaseline="central" fontSize={fontSize} fontWeight={800} fill={p.branchColor}>
        {collapsed[p.node.id] ? '+' : '−'}
      </text>
    </g>
  );

  const renderNode = (p: Positioned) => {
    const n = p.node;
    const selected = selectedId === n.id;
    const mast = !!mastered[n.id];
    const glow = selected ? 'drop-shadow(0 0 10px rgba(2,132,199,0.5))' : undefined;
    const common = {
      'data-mm-node': n.id,
      style: { cursor: 'pointer' } as React.CSSProperties,
      onClick: () => onSelectNode(n.id),
    };

    if (p.level === 1) {
      const lines = wrapLines(n.hinglishBox || n.overview, 55, 5);
      return (
        <g key={n.id} {...common}>
          <rect className="node-box" x={p.x - 173} y={p.y - 96} width={346} height={L1_H} rx={17} fill={cardBg} stroke={p.branchColor} strokeWidth={selected ? 3.4 : 2.6} strokeDasharray="16 2.5" filter="url(#mm-paper-shadow)" style={{ filter: glow }} />
          <rect x={p.x - 160} y={p.y - 86} width={136} height={17} rx={6} fill={p.branchColor} opacity={0.14} />
          <text x={p.x - 153} y={p.y - 74} fontSize={9.2} fontWeight={800} fill={p.branchColor}>{String(n.tag || '').slice(0, 26)}</text>
          <text x={p.x + 158} y={p.y - 74} textAnchor="end" fontSize={9} fontWeight={700} fill={mast ? '#10b981' : mutedInk}>{mast ? '✓ Revised' : `↳ ${(n.children || []).length} topics`}</text>
          <text x={p.x} y={p.y - 52} textAnchor="middle" fontSize={18.5} fontWeight={700} fill={ink} style={{ fontFamily: SKETCH_FONT }}>{String(n.title || '').slice(0, 38)}</text>
          <rect x={p.x - 160} y={p.y - 40} width={320} height={21} rx={6} fill={hlYellow} />
          <text x={p.x} y={p.y - 26.5} textAnchor="middle" dominantBaseline="central" fontSize={9.5} fontWeight={700} fill={ink}>{String(n.formula || '').slice(0, 50)}</text>
          {lines.map((ln, li) => (
            <text key={li} x={p.x - 158} y={p.y - 5 + li * 15} fontSize={9.5} fontWeight={600} fill={ink}>{ln}</text>
          ))}
          <text x={p.x + 158} y={p.y + 84} textAnchor="end" fontSize={8.6} fontWeight={800} fill="#0284c7">🎓 Full Hinglish Teacher Notes + Solved Ex →</text>
        </g>
      );
    }
    if (p.level === 2) {
      const hasL3 = !!(n.children && n.children.length);
      const lines = wrapLines(n.hinglishBox || n.overview, 54, 5);
      return (
        <g key={n.id} {...common}>
          <rect className="node-box" x={p.x - 164} y={p.y - 77} width={328} height={L2_H} rx={13} fill={subBg} stroke={ink} strokeWidth={selected ? 2.7 : 1.65} strokeDasharray="10 2" filter="url(#mm-paper-shadow)" style={{ filter: glow }} />
          <rect x={p.x - 164} y={p.y - 77} width={328} height={4.5} rx={2} fill={p.branchColor} opacity={0.88} />
          <text x={p.x - 152} y={p.y - 56} fontSize={11.5} fontWeight={800} fill={ink}>{String(n.title || '').slice(0, 38)}</text>
          <text x={p.x + 152} y={p.y - 56} textAnchor="end" fontSize={9} fontWeight={800} fill={mast ? '#10b981' : hasL3 ? p.branchColor : '#0284c7'}>{mast ? '✓' : hasL3 ? `↳ ${n.children!.length}` : 'Leaf'}</text>
          <text x={p.x - 152} y={p.y - 39} fontSize={9.4} fontWeight={700} fill={p.branchColor}>{String(n.formula || '').slice(0, 48)}</text>
          {lines.map((ln, li) => (
            <text key={li} x={p.x - 152} y={p.y - 21 + li * 14.5} fontSize={9} fontWeight={600} fill={ink}>{ln}</text>
          ))}
          <text x={p.x + 152} y={p.y + 67} textAnchor="end" fontSize={8.4} fontWeight={800} fill="#0284c7">✎ Solved Example + Full Notes →</text>
        </g>
      );
    }
    if (p.level === 3) {
      const hasL4 = !!(n.children && n.children.length);
      const lines = wrapLines(n.hinglishBox || n.overview, 48, 4);
      return (
        <g key={n.id} {...common}>
          <rect className="node-box" x={p.x - 152} y={p.y - 63} width={304} height={L3_H} rx={11} fill={leafBg} stroke={p.branchColor} strokeWidth={selected ? 2.3 : 1.35} strokeDasharray="7 2" style={{ filter: glow }} />
          <text x={p.x - 140} y={p.y - 44} fontSize={10.5} fontWeight={800} fill={ink}>{String(n.title || '').slice(0, 34)}</text>
          <text x={p.x + 140} y={p.y - 44} textAnchor="end" fontSize={8.8} fontWeight={800} fill={mast ? '#10b981' : p.branchColor}>{mast ? '✓' : hasL4 ? `↳ ${n.children!.length} L4` : ''}</text>
          <text x={p.x - 140} y={p.y - 28} fontSize={8.9} fontWeight={700} fill={p.branchColor}>{String(n.formula || '').slice(0, 44)}</text>
          {lines.map((ln, li) => (
            <text key={li} x={p.x - 140} y={p.y - 11 + li * 14} fontSize={8.6} fontWeight={600} fill={ink}>{ln}</text>
          ))}
          <text x={p.x + 140} y={p.y + 53} textAnchor="end" fontSize={8} fontWeight={700} fill="#0284c7">Full Notes →</text>
        </g>
      );
    }
    const lines = wrapLines(n.hinglishBox || n.overview, 44, 3);
    return (
      <g key={n.id} {...common}>
        <rect className="node-box" x={p.x - 140} y={p.y - 56} width={280} height={L4_H} rx={10} fill={leafBg} stroke={p.branchColor} strokeWidth={selected ? 2.1 : 1.2} strokeDasharray="5 2" style={{ filter: glow }} />
        <text x={p.x - 129} y={p.y - 38} fontSize={9.8} fontWeight={800} fill={ink}>{String(n.title || '').slice(0, 32)}</text>
        {mast ? (
          <text x={p.x + 129} y={p.y - 38} textAnchor="end" fontSize={9.5} fontWeight={800} fill="#10b981">✓</text>
        ) : (
          <text x={p.x + 129} y={p.y - 38} textAnchor="end" fontSize={8} fontWeight={800} fill={p.branchColor}>L4</text>
        )}
        <text x={p.x - 129} y={p.y - 23} fontSize={8.4} fontWeight={700} fill={p.branchColor}>{String(n.formula || '').slice(0, 42)}</text>
        {lines.map((ln, li) => (
          <text key={li} x={p.x - 129} y={p.y - 7 + li * 13.5} fontSize={8.2} fontWeight={600} fill={ink}>{ln}</text>
        ))}
        <text x={p.x + 129} y={p.y + 46} textAnchor="end" fontSize={7.6} fontWeight={700} fill="#0284c7">L4 Notes →</text>
      </g>
    );
  };

  const rootLines = wrapLines(ch.hinglishBox || ch.teacherNote || ch.overview, 44, 3);
  const rootSelected = selectedId === 'root';

  return (
    <div
      ref={containerRef}
      data-testid="mindmap-canvas"
      className="relative h-full w-full overflow-hidden bg-[#faf8f3] dark:bg-[#111521]"
      style={{
        backgroundImage: `radial-gradient(${themeDark ? 'rgba(148,163,184,0.16)' : 'rgba(100,116,139,0.22)'} 1.3px, transparent 1.3px)`,
        backgroundSize: '22px 22px',
      }}
    >
      <div className="pointer-events-none absolute left-3 top-3 z-20 hidden items-center gap-2 rounded-full border border-slate-200 bg-white/85 px-3 py-1 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/85 sm:flex">
        <span className="text-base font-bold text-amber-600 dark:text-amber-300" style={{ fontFamily: SKETCH_FONT }}>✎ 4-Level Sketch</span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">{stats}</span>
      </div>

      <svg
        className="absolute inset-0 h-full w-full touch-none select-none"
        style={{ cursor: dragRef.current ? 'grabbing' : 'grab' }}
        role="img"
        aria-label={`${ch.title} mind map`}
        onPointerDown={(e) => {
          if ((e.target as Element).closest('[data-mm-node],[data-mm-toggle]')) return;
          dragRef.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: cam.x, oy: cam.y };
          (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const drag = dragRef.current;
          if (!drag || drag.id !== e.pointerId) return;
          setCam((prev) => ({ ...prev, x: drag.ox + (e.clientX - drag.sx), y: drag.oy + (e.clientY - drag.sy) }));
        }}
        onPointerUp={(e) => {
          if (dragRef.current?.id === e.pointerId) dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
      >
        <defs>
          <marker id="mm-sk-arrow" viewBox="0 0 10 10" refX={8} refY={5} markerWidth={6.5} markerHeight={6.5} orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748b" />
          </marker>
          <filter id="mm-paper-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="2" dy="3" stdDeviation="2" floodColor="#0f172a" floodOpacity="0.12" />
          </filter>
        </defs>
        <g transform={`translate(${cam.x.toFixed(1)}, ${cam.y.toFixed(1)}) scale(${cam.scale.toFixed(3)})`}>
          <rect
            x={layout.leftBoundX}
            y={-layout.frameHalfH}
            width={layout.rightBoundX - layout.leftBoundX}
            height={layout.frameHalfH * 2}
            rx={22}
            fill="none"
            stroke={ink}
            strokeWidth={1.6}
            strokeDasharray="12 6"
            opacity={0.22}
          />
          {layout.edges.map((ed, i) => (
            <path
              key={`edge-${i}`}
              d={ed.d}
              fill="none"
              stroke={ed.stroke}
              strokeWidth={ed.width}
              strokeDasharray={ed.dash}
              strokeLinecap="round"
              opacity={ed.opacity}
              markerEnd="url(#mm-sk-arrow)"
            />
          ))}
          {layout.positions.map((p) => renderNode(p))}
          {layout.positions.map((p) =>
            p.node.children && p.node.children.length && p.level <= 3 ? toggleChip(p, p.level === 1 ? 11 : p.level === 2 ? 9.5 : 8.5, p.level === 1 ? 14 : p.level === 2 ? 12.5 : 11.5) : null,
          )}
          <g
            data-mm-node="root"
            style={{ cursor: 'pointer', filter: rootSelected ? 'drop-shadow(0 0 12px rgba(2,132,199,0.45))' : undefined }}
            onClick={() => onSelectNode('root')}
          >
            <ellipse cx={0} cy={0} rx={185} ry={90} fill={themeDark ? '#422006' : '#fef08a'} stroke={ink} strokeWidth={rootSelected ? 4 : 3.2} strokeDasharray="18 3" />
            <ellipse cx={0} cy={0} rx={176} ry={82} fill="none" stroke={ink} strokeWidth={1.1} strokeDasharray="5 5" opacity={0.45} />
            <text x={0} y={-48} textAnchor="middle" fontSize={9.5} fontWeight={800} letterSpacing={1.2} fill={themeDark ? '#fde047' : '#854d0e'}>
              {`${ch.part >= 4 ? 'CLASS XII JEE · ' : 'CLASS XI JEE · '}${String(ch.num).toUpperCase()}`}
            </text>
            <text x={0} y={-20} textAnchor="middle" fontSize={23} fontWeight={700} fill={ink} style={{ fontFamily: SKETCH_FONT }}>
              {String(ch.title || '').slice(0, 29)}
            </text>
            {rootLines.map((ln, li) => (
              <text key={li} x={0} y={2 + li * 13.5} textAnchor="middle" fontSize={8.8} fontWeight={700} fill={mutedInk}>{ln}</text>
            ))}
            <text x={0} y={56} textAnchor="middle" fontSize={9} fontWeight={800} fill="#0284c7">Tap for Hinglish Guide, Table &amp; AI ✨</text>
          </g>
        </g>
      </svg>

      <div className="mm-canvas-toolbar absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-slate-300 bg-white/95 px-2 py-1.5 shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
        <Button type="button" variant="ghost" size="sm" aria-label="Zoom out" onClick={() => zoomBy(0.82)}>
          <Minus size={14} aria-hidden="true" />
        </Button>
        <span className="w-11 text-center text-[11px] font-bold text-slate-700 dark:text-slate-200">{Math.round(cam.scale * 100)}%</span>
        <Button type="button" variant="ghost" size="sm" aria-label="Zoom in" onClick={() => zoomBy(1.2)}>
          <Plus size={14} aria-hidden="true" />
        </Button>
        <span className="mx-0.5 h-4 w-px bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
        <Button type="button" variant="ghost" size="sm" onClick={() => fit()}>
          <Maximize2 size={13} aria-hidden="true" /> Fit
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="font-bold text-sky-600 dark:text-sky-400"
          title="Expand All 3 Levels"
          onClick={() => {
            onExpandAll();
            fitSoon();
          }}
        >
          Expand All
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            onTwoLevel();
            fitSoon();
          }}
        >
          2-Level
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            onCompact();
            fitSoon();
          }}
        >
          Compact
        </Button>
      </div>
    </div>
  );
}
