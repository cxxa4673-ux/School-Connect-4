/**
 * Print planning for the mind-map poster.
 *
 * The layout engine refuses to shrink type below a readable floor, so a
 * "detailed" chapter gets a taller sheet than A4. Printing therefore has to
 * decide two things without the browser guessing:
 *
 *  1. which page size to use (A4 landscape when the map fits it, A3 landscape
 *     when it does not), and
 *  2. how many sheets the poster needs, drawing the poster at ONE fixed scale
 *     so a chip is the same size on every sheet — no clipping, no shrinking a
 *     whole chapter down to an unreadable blur.
 */

export const A4_LANDSCAPE = { width: 297, height: 210 };
export const A3_LANDSCAPE = { width: 420, height: 297 };
/** A4-landscape aspect ratio the engine treats as "fits on one sheet". */
export const SHEET_ASPECT = A4_LANDSCAPE.width / A4_LANDSCAPE.height;

/**
 * A sheet a hair taller than A4 (a few percent, e.g. 1680 x 1197) is still one
 * printed A4 page: it is scaled to fit instead of being declared "detailed" and
 * pushed to A3. Only a real overflow — the kind that would make type tiny —
 * counts as detailed.
 */
export const SHEET_TOLERANCE = 0.05;

export function fitsSingleSheet(width: number, height: number): boolean {
  if (!(width > 0) || !(height > 0)) return true;
  return height <= width / SHEET_ASPECT * (1 + SHEET_TOLERANCE) + 1;
}

export interface PrintPlan {
  /** 'A4' | 'A3' — printed page size (always landscape). */
  pageSize: 'A4' | 'A3';
  /** Printable box in millimetres, page minus margins. */
  boxWidth: number;
  boxHeight: number;
  /** mm per poster unit. One sheet that fits is scaled to fit BOTH ways; a
   *  tiled poster is drawn at full printable width for readability. */
  mmPerUnit: number;
  /** Printed poster width/height in mm (the slice inside the printable box). */
  sliceWidth: number;
  sliceHeight: number;
  /** Poster units visible on one sheet vertically. */
  bandUnits: number;
  /** Number of sheets, always at least 1 and always enough to reach the bottom. */
  sheets: number;
}

export function planPrintSheets(
  posterWidth: number,
  posterHeight: number,
  marginMm = 8,
): PrintPlan {
  const width = posterWidth > 0 ? posterWidth : 1680;
  const height = posterHeight > 0 ? posterHeight : 1188;
  const detailed = !fitsSingleSheet(width, height);
  const page = detailed ? A3_LANDSCAPE : A4_LANDSCAPE;
  const boxWidth = page.width - marginMm * 2;
  const boxHeight = page.height - marginMm * 2;
  const mmPerUnit = detailed
    ? boxWidth / width
    : Math.min(boxWidth / width, boxHeight / height);
  const sliceWidth = width * mmPerUnit;
  const sliceHeight = height * mmPerUnit;
  const bandUnits = boxHeight / mmPerUnit;
  // Never round a partial sheet away: the last sheet must reach the bottom.
  const sheets = Math.max(1, Math.ceil(height / bandUnits - 1e-9));
  return {
    pageSize: detailed ? 'A3' : 'A4',
    boxWidth,
    boxHeight,
    mmPerUnit,
    sliceWidth,
    sliceHeight,
    bandUnits,
    sheets,
  };
}
