import React, { useMemo } from 'react';
import {
  BRANCH_COLORS,
  layoutMindMap,
  measureText,
  type Chip,
  type Edge,
  type MapNode,
} from '../../lib/mindMapLayout';
import { fitsSingleSheet } from '../../lib/mindMapPrint';

/**
 * MindMapPoster — the printed-revision-sheet look, drawn as SVG.
 *
 * Geometry comes entirely from `layoutMindMap` (pure, tested): this component
 * only paints. Dark centre pill → thick tapering coloured branches → wrapped
 * fact chips in three columns, with the "Trace the Mind Map" legend box the
 * printed maps carry.
 *
 * Rendered at A4-landscape coordinates (1680 × 1188) and scaled by the browser
 * via `viewBox`, so it is crisp at any width and prints as one page.
 */

const INK = '#0f172a';
const MUTED = '#64748b';
const NOTE_INK = '#475569';

const chipFill = (chip: Chip): string => {
  if (chip.depth === 0) return INK;
  if (chip.depth === 1) return '#ffffff';
  if (chip.depth === 2) return '#f8fafc';
  return '#ffffff';
};

const chipStroke = (chip: Chip): string => {
  if (chip.depth === 0) return 'none';
  if (chip.depth === 1) return BRANCH_COLORS[chip.colorIndex % BRANCH_COLORS.length];
  if (chip.depth === 2) return '#cbd5e1';
  return '#e2e8f0';
};

const baseline = (chip: Chip, index: number): number =>
  chip.y + chip.padY + chip.fontSize * 0.88 + index * chip.fontSize * 1.26;

const noteBaseline = (chip: Chip, index: number): number =>
  chip.y +
  chip.padY +
  chip.lines.length * chip.fontSize * 1.26 +
  chip.noteFontSize * 0.95 +
  index * chip.noteFontSize * 1.24;

export interface MindMapPosterProps {
  map: MapNode;
  /** Small caps line above the centre pill: "Class 12 · Physics". */
  subtitle?: string;
  /** Optional footer note; defaults to the app name. */
  credit?: string;
  className?: string;
}

export const MindMapPoster: React.FC<MindMapPosterProps> = ({
  map,
  subtitle,
  credit = 'School Connect — revision sheet',
  className,
}) => {
  const layout = useMemo(() => layoutMindMap(map), [map]);
  const label = map.label || 'Mind map';

  const legend = layout.legend;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      className={className}
      role="img"
      aria-label={`${label} mind map`}
      style={{ display: 'block', width: '100%', height: 'auto', background: '#ffffff' }}
    >
      <defs>
        <filter id="mm-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.10" />
        </filter>
        <linearGradient id="mm-paper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#f7f9fc" />
        </linearGradient>
      </defs>

      {/* Paper */}
      <rect x="0" y="0" width={layout.width} height={layout.height} fill="url(#mm-paper)" />

      {/* Header */}
      <text x="42" y="46" fontSize="17" fontWeight={800} fill={INK} fontFamily="system-ui, sans-serif">
        {label}
      </text>
      {subtitle ? (
        <text x="42" y="68" fontSize="12.5" fontWeight={700} fill={MUTED} letterSpacing="0.08em" fontFamily="system-ui, sans-serif">
          {subtitle.toUpperCase()}
        </text>
      ) : null}
      {/* Reading order, stated on every sheet: the map is meant to be read
          branch by branch, top to bottom, so a beginner never has to guess. */}
      <text
        x={
          subtitle
            ? 42 + measureText(subtitle.toUpperCase(), 12.5, true) + subtitle.length + 30
            : 42
        }
        y="68"
        fontSize="11.5"
        fill="#475569"
        fontFamily="system-ui, sans-serif"
      >
        Padho: branch 1 se {layout.branchCount} tak, har branch ke chips upar se neeche
      </text>
      <text
        x={layout.width - 42}
        y="40"
        fontSize="12.5"
        fontWeight={700}
        fill={MUTED}
        textAnchor="end"
        fontFamily="system-ui, sans-serif"
      >
        MIND MAP
      </text>
      {!fitsSingleSheet(layout.width, layout.height) ? (
        <text
          x={layout.width - 42}
          y="60"
          fontSize={12}
          fill="#b45309"
          textAnchor="end"
          fontFamily="system-ui, sans-serif"
        >
          Detailed chapter — print on A3, or zoom in to read every chip
        </text>
      ) : null}

      {/* Connectors first, so chips sit on top */}
      {layout.edges.map((edge: Edge) =>
        edge.kind === 'branch' ? (
          <path
            key={edge.id}
            d={edge.d}
            fill={BRANCH_COLORS[edge.colorIndex % BRANCH_COLORS.length]}
            fillOpacity={0.3}
            stroke={BRANCH_COLORS[edge.colorIndex % BRANCH_COLORS.length]}
            strokeOpacity={0.8}
            strokeWidth={1.4}
          />
        ) : (
          <path
            key={edge.id}
            d={edge.d}
            fill="none"
            stroke={BRANCH_COLORS[edge.colorIndex % BRANCH_COLORS.length]}
            strokeOpacity={0.65}
            strokeWidth={edge.width}
            strokeLinecap="round"
          />
        ),
      )}

      {/* Chips */}
      {layout.chips.map((chip) => (
        <g key={chip.id}>
          <rect
            x={chip.x}
            y={chip.y}
            width={chip.w}
            height={chip.h}
            rx={chip.depth === 0 ? Math.min(chip.h / 2, 30) : 10}
            fill={chipFill(chip)}
            stroke={chipStroke(chip)}
            strokeWidth={chip.depth === 1 ? 2.2 : 1.1}
            filter={chip.depth === 0 ? 'url(#mm-shadow)' : undefined}
          />
          {/* First-level chips carry their reading number, so a student can
              follow the map 1 → N instead of hunting for a starting point. */}
          {chip.depth === 1 ? (
            <g>
              <rect
                x={chip.x + 1}
                y={chip.y + 6}
                width={4}
                height={chip.h - 12}
                rx={2}
                fill={BRANCH_COLORS[chip.colorIndex % BRANCH_COLORS.length]}
              />
              {chip.branchNo ? (
                <>
                  <circle
                    cx={chip.x - 13}
                    cy={chip.y + 13}
                    r={11}
                    fill={BRANCH_COLORS[chip.colorIndex % BRANCH_COLORS.length]}
                  />
                  <text
                    x={chip.x - 13}
                    y={chip.y + 17.5}
                    fontSize={12.5}
                    fontWeight={800}
                    fill="#ffffff"
                    textAnchor="middle"
                    fontFamily="system-ui, sans-serif"
                  >
                    {chip.branchNo}
                  </text>
                </>
              ) : null}
            </g>
          ) : null}
          {chip.lines.map((line, i) => (
            <text
              key={`l${i}`}
              x={chip.x + chip.padX}
              y={baseline(chip, i)}
              fontSize={chip.fontSize}
              fontWeight={chip.depth === 0 ? 800 : 700}
              fontStyle={chip.depth === 0 ? 'italic' : 'normal'}
              fill={chip.depth === 0 ? '#ffffff' : INK}
              fontFamily="system-ui, sans-serif"
            >
              {line}
            </text>
          ))}
          {chip.noteLines.map((line, i) => (
            <text
              key={`n${i}`}
              x={chip.x + chip.padX}
              y={noteBaseline(chip, i)}
              fontSize={chip.noteFontSize}
              fontStyle="italic"
              fill={chip.depth === 0 ? '#cbd5e1' : NOTE_INK}
              fontFamily="system-ui, sans-serif"
            >
              {line}
            </text>
          ))}
        </g>
      ))}

      {/* Legend strip — the layout reserves this band, so chips never cover it.
          It also carries the footer credit, which keeps the whole poster to one
          clean page. */}
      <g>
        <rect
          x={legend.x}
          y={legend.y}
          width={legend.w}
          height={legend.h}
          rx={10}
          fill="#ffffff"
          stroke="#cbd5e1"
        />
        <text
          x={legend.titleX}
          y={legend.y + legend.h / 2 + 4.5}
          fontSize={13}
          fontWeight={800}
          fill={INK}
          fontFamily="system-ui, sans-serif"
        >
          {legend.title}
        </text>
        {legend.items.map((l) => (
          <g key={l.text}>
            <circle
              cx={l.x + 5}
              cy={legend.y + legend.h / 2 - 0.5}
              r={5}
              fill={BRANCH_COLORS[l.colorIndex % BRANCH_COLORS.length]}
            />
            <text
              x={l.x + 16}
              y={legend.y + legend.h / 2 + 4.5}
              fontSize={12.5}
              fill={NOTE_INK}
              fontFamily="system-ui, sans-serif"
            >
              {l.text}
            </text>
          </g>
        ))}
        <text
          x={legend.x + legend.w - 16}
          y={legend.y + legend.h / 2 + 4.5}
          fontSize={12}
          fill={MUTED}
          textAnchor="end"
          fontFamily="system-ui, sans-serif"
        >
          {credit}
        </text>
      </g>

    </svg>
  );
};

export default MindMapPoster;
