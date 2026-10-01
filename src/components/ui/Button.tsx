/**
 * Button — the product's ONLY button surface.
 *
 * Why this file exists (usability audit 2026-09-28, issue 3)
 * ---------------------------------------------------------
 * The dashboard rendered 44 visually distinct buttons: every call-to-action
 * hand-rolled its own padding, radius, font size, weight, border and hover
 * treatment, so two buttons doing the same kind of job (two "open this
 * section" links, two secondary CTAs) still looked like they came from
 * different products. Nothing was individually wrong — the page simply had no
 * shared button vocabulary, which is what the audit measured.
 *
 * The fix is a closed vocabulary: FIVE variants, TWO sizes.
 *
 *   variant   primary   the single main action of a view
 *             secondary everything that supports it (also tiles/rows)
 *             ghost     navigation, icon buttons, inline "link" actions
 *             success   affirmative + share (accept, send, good news)
 *             danger    destructive / negative (decline, delete, reset)
 *
 *   size      md        default — 36px minimum height, 12px label
 *             sm        dense toolbars — 32px minimum height, 12px label
 *
 * Two deliberate rules keep the vocabulary closed:
 *
 *  1. A variant changes COLOUR ONLY; a size changes GEOMETRY ONLY. So a page
 *     can mix variants freely and still render one padding/radius/type setting.
 *  2. Geometry is padding-based (`min-h-*` + `px/py`), never fixed height. A
 *     button whose label wraps, or a tile that carries three lines, grows
 *     instead of switching to a different geometry — which is why tiles, rows
 *     and one-line CTAs all count as the same style.
 *
 * Icon-only buttons are a normal `md` button with an `aria-label` (the default
 * padding makes them comfortably tappable; see the 44×36 target below).
 *
 * Accessibility notes:
 *  - Renders a real <button type="button">: Enter/Space, focus order and the
 *    app-wide `:focus-visible` ring (src/index.css) apply for free.
 *  - The spring hover/press scale is skipped when the user asks for reduced
 *    motion (a CSS media query cannot reach motion/react's JS springs).
 *  - `disabled` is a real disabled attribute, and `aria-busy` is exposed while
 *    `loading`, so assistive tech hears the in-flight state.
 *  - Pass `aria-label` for icon-only buttons; pass `wrap` when a long label
 *    must wrap instead of being clipped.
 */
import React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import { buttonSpring } from './animations';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'success' | 'danger';
export type ButtonSize = 'sm' | 'md';

/** Variant = colour only. Geometry lives in SIZE_CLASSES so the two never mix. */
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-blue-600 text-white border border-transparent shadow-sm shadow-blue-600/30 hover:bg-blue-500',
  secondary: 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700',
  ghost: 'bg-transparent text-slate-300 border border-transparent hover:bg-slate-800 hover:text-white',
  success: 'bg-emerald-600 text-white border border-transparent shadow-sm shadow-emerald-600/30 hover:bg-emerald-500',
  danger: 'bg-rose-600 text-white border border-transparent shadow-sm shadow-rose-600/30 hover:bg-rose-500',
};

/** Size = geometry only. `min-h` (not `h`) so wrapped labels and tiles grow. */
const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'min-h-9 px-3.5 py-2 gap-2 text-xs',
  sm: 'min-h-8 px-3 py-1.5 gap-1.5 text-xs',
};

const BASE_CLASSES =
  'relative inline-flex items-center justify-center rounded-md font-semibold leading-snug ' +
  'whitespace-nowrap transition-colors select-none disabled:opacity-50 disabled:pointer-events-none hover:z-10';

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'ref'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Stretch to the container's width (rows, tiles, full-width CTAs). */
  fullWidth?: boolean;
  /** Left-align the label — use with `fullWidth` for row/tile buttons. */
  align?: 'center' | 'left';
  /** Let a long label wrap onto a second line instead of being clipped. */
  wrap?: boolean;
  /** In-flight state: disables the button and exposes `aria-busy`. */
  loading?: boolean;
  /**
   * LAYOUT ONLY (margins, widths, grid/flex placement, `flex-col`). Never pass
   * colour, radius, padding or type-size utilities here — that is exactly the
   * drift this component exists to remove.
   */
  className?: string;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  align = 'center',
  wrap = false,
  loading = false,
  disabled,
  className = '',
  children,
  ...rest
}) => {
  const reduceMotion = useReducedMotion();
  const isDisabled = disabled || loading;

  return (
    <motion.button
      type="button"
      className={[
        BASE_CLASSES,
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth ? 'w-full' : '',
        align === 'left' ? 'justify-start text-left' : '',
        wrap ? 'whitespace-normal break-words' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      // A 5% spring made neighbours look as though they were jumping out of
      // their row in dense toolbars. Keep tactile feedback, but inside the
      // control's visual footprint so adjacent actions stay aligned.
      whileHover={reduceMotion || isDisabled ? undefined : { scale: 1.015 }}
      whileTap={reduceMotion || isDisabled ? undefined : { scale: 0.985 }}
      transition={buttonSpring}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      {...rest}
    >
      {children}
    </motion.button>
  );
};

export default Button;
