import React from 'react';

/**
 * The Registrar pack's two charts, hand-rolled.
 *
 * The template draws both with inline SVG: one polyline with an area fill and a
 * dashed target, and twelve bars with the current month in amber. There is no
 * charting library here on purpose — the campus console already ships on a
 * Bootstrap base the school's own template uses, and 90 kB of charting JS for
 * six grades and twelve months would be the heaviest thing on the page.
 *
 * Both charts are progressive: the same numbers are rendered as a real table
 * underneath (`.viz-table`), so a screen reader and a slow connection get the
 * data without the picture.
 */

export interface TrendPoint {
  label: string;
  value: number;
}

export const TrendChart: React.FC<{
  points: TrendPoint[];
  target?: number;
  /** Accessible name of the line, e.g. "Share of students in school". */
  seriesLabel?: string;
  height?: number;
}> = ({ points, target = 95, seriesLabel = 'Attendance', height = 250 }) => {
  if (points.length === 0) return null;
  const width = 900;
  const padX = 46;
  const padY = 22;
  const values = points.map((point) => point.value);
  const min = Math.max(0, Math.floor(Math.min(...values, target) - 3));
  const max = Math.min(100, Math.ceil(Math.max(...values, target) + 2));
  const span = Math.max(1, max - min);
  const x = (index: number) => padX + (index * (width - padX * 2)) / Math.max(1, points.length - 1);
  const y = (value: number) => height - padY - ((value - min) / span) * (height - padY * 2);
  const line = points.map((point, index) => `${x(index).toFixed(1)},${y(point.value).toFixed(1)}`).join(' L');
  const area = `M${x(0).toFixed(1)},${height - padY} L${line} L${x(points.length - 1).toFixed(1)},${height - padY} Z`;
  const last = points[points.length - 1];
  const step = Math.max(1, Math.round((points.length - 1) / 5));

  return (
    <div className="viz-wrap">
      <div className="viz-host">
        <svg
          className="viz"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${seriesLabel}, last ${points.length} days: ${points
            .map((point) => `${point.label} ${point.value}%`)
            .join(', ')}. Target ${target}%.`}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const value = min + span * ratio;
            return (
              <g key={ratio}>
                <line className="viz-grid" x1={padX} x2={width - padX} y1={y(value)} y2={y(value)} />
                <text className="viz-tick" x={padX - 8} y={y(value) + 4} textAnchor="end">
                  {Math.round(value)}%
                </text>
              </g>
            );
          })}
          <path className="viz-area" d={area} />
          <path className="viz-line" d={`M${line}`} />
          <line className="viz-target" x1={padX} x2={width - padX} y1={y(target)} y2={y(target)} />
          <text className="viz-note" x={width - padX} y={y(target) - 6} textAnchor="end">
            Target {target}%
          </text>
          {points.map((point, index) =>
            index === points.length - 1 ? (
              <circle key={`dot-${point.label}`} className="viz-dot" cx={x(index)} cy={y(point.value)} r="4.5" />
            ) : null,
          )}
          {points.map((point, index) =>
            index === points.length - 1 ? (
              <g key={`last-${point.label}`}>
                <rect
                  className="viz-label-pill"
                  x={x(index) - 58}
                  y={y(point.value) - 26}
                  width="46"
                  height="19"
                  rx="9"
                />
                <text className="viz-value" x={x(index) - 35} y={y(point.value) - 12} textAnchor="middle">
                  {point.value}%
                </text>
              </g>
            ) : null,
          )}
          {points.map((point, index) =>
            index % step === 0 || index === points.length - 1 ? (
              <text key={`tick-${point.label}-${index}`} className="viz-tick" x={x(index)} y={height - 4} textAnchor="middle">
                {point.label}
              </text>
            ) : null,
          )}
        </svg>
      </div>
      <svg className="visually-hidden" aria-hidden="true" width="0" height="0">
        <text>{last?.value}</text>
      </svg>
      <div className="table-wrap table-responsive viz-table">
        <table className="table-data table-compact">
          <caption className="visually-hidden">{seriesLabel} by day</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col" className="text-end">
                {seriesLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            {[...points].reverse().map((point) => (
              <tr key={`row-${point.label}`}>
                <th scope="row">{point.label}</th>
                <td className="num text-end">{point.value}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export interface ColumnPoint {
  label: string;
  value: number;
  current?: boolean;
}

export const ColumnChart: React.FC<{
  points: ColumnPoint[];
  height?: number;
  seriesLabel?: string;
  format?: (value: number) => string;
}> = ({ points, height = 250, seriesLabel = 'Collected', format = (value) => String(value) }) => {
  if (points.length === 0) return null;
  const width = 900;
  const padX = 56;
  const padY = 26;
  const max = Math.max(1, ...points.map((point) => point.value));
  const niceMax = Math.pow(10, Math.floor(Math.log10(max))) * Math.ceil(max / Math.pow(10, Math.floor(Math.log10(max))));
  const slot = (width - padX * 2) / points.length;
  const barWidth = Math.min(38, slot * 0.56);
  const baseline = height - padY;
  const scale = (value: number) => (value / niceMax) * (height - padY * 2);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const peakIndex = points.reduce((best, point, index) => (point.value > points[best].value ? index : best), 0);
  const last = points[points.length - 1];

  return (
    <div className="viz-wrap">
      <div className="viz-host">
        <svg
          className="viz"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${seriesLabel} by month: ${points.map((point) => `${point.label} ${format(point.value)}`).join(', ')}`}
        >
          {ticks.map((ratio) => {
            const value = niceMax * ratio;
            return (
              <g key={ratio}>
                <line className="viz-grid" x1={padX} x2={width - padX} y1={baseline - scale(value)} y2={baseline - scale(value)} />
                <text className="viz-tick" x={padX - 10} y={baseline - scale(value) + 4} textAnchor="end">
                  {value === 0 ? '$0' : `$${value >= 1000000 ? `${(value / 1000000).toFixed(1)}M` : `${Math.round(value / 1000)}k`}`}
                </text>
              </g>
            );
          })}
          {points.map((point, index) => {
            const x = padX + slot * index + (slot - barWidth) / 2;
            const barHeight = Math.max(point.value > 0 ? 3 : 0, scale(point.value));
            return (
              <g key={`${point.label}-${index}`}>
                <rect
                  className={`viz-bar${point.current ? ' is-current' : ''}`}
                  x={x}
                  y={baseline - barHeight}
                  width={barWidth}
                  height={barHeight}
                  rx="3"
                />
                <text className="viz-tick" x={x + barWidth / 2} y={height - 4} textAnchor="middle">
                  {point.label}
                </text>
                {index === peakIndex ? (
                  <text className="viz-value" x={x + barWidth / 2} y={baseline - barHeight - 8} textAnchor="middle">
                    {format(point.value)}
                  </text>
                ) : null}
                {index === points.length - 1 && index !== peakIndex ? (
                  <text className="viz-value" x={x + barWidth / 2} y={baseline - barHeight - 8} textAnchor="middle">
                    {format(point.value)}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="viz-note-line">
        {last ? `${last.label}: ${format(last.value)} so far this month` : null}
      </p>
    </div>
  );
};
