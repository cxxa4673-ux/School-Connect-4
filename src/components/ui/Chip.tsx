/**
 * Chip — the single filter / segmented-control primitive.
 *
 * Companion to `Button.tsx` . A filter chip
 * IS a button with a persistent state, so it reuses the shared geometry and two
 * of the five button palettes instead of inventing a look of its own:
 *
 *   unselected → `secondary` palette   (slate fill, hairline border)
 *   selected   → `primary` palette     (solid blue, white label)
 *
 * That is what keeps a page full of filters inside the five-style budget: the
 * chip row adds states, not styles.
 *
 * Accessibility: renders a real <button type="button"> with `aria-pressed`, so
 * the selected state is announced instead of being colour-only.
 */
import React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import { buttonSpring } from './animations';

const BASE_CLASSES =
  'inline-flex shrink-0 items-center justify-center rounded-md border font-semibold leading-snug ' +
  'whitespace-nowrap px-3.5 py-2 min-h-9 max-md:min-h-11 gap-2 text-xs ' +
  'transition-colors select-none disabled:opacity-50 disabled:pointer-events-none hover:z-10';

/**
 * A caller's `hidden` must beat this base `inline-flex` — and in Tailwind v4 it
 * cannot do that on its own: `.inline-flex` is emitted AFTER `.hidden`
 * (verified against the built stylesheet), so with equal specificity the later
 * rule wins and `class="inline-flex … hidden"` stays `display:inline-flex` at
 * every breakpoint. That is the bug that left four desktop-only navbar buttons
 * visible on a phone, squeezed into one-character-per-line labels. When the
 * caller asks for `hidden`, the base display token is dropped instead of
 * stacked; the responsive re-show (`md:inline-flex`) still wins from 768px up
 * because breakpoint rules are emitted after every base utility.
 * Button.tsx carries the full write-up.
 */
const CALLER_HIDES = /(?:^|\s)hidden(?=\s|$)/;

const SELECTED_CLASSES = 'bg-blue-600 text-white border-transparent shadow-sm hover:bg-blue-500';
const UNSELECTED_CLASSES = 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700';

export interface ChipProps extends Omit<HTMLMotionProps<'button'>, 'ref'> {
  /** Selected (pressed) state — also sets `aria-pressed`. */
  selected?: boolean;
  /** Let a long label (or hint) wrap onto further lines instead of being clipped. */
  wrap?: boolean;
  /** LAYOUT ONLY (margins, widths, flex placement). Never colour/padding/type. */
  className?: string;
}

export const Chip: React.FC<ChipProps> = ({ selected = false, wrap = false, className = '', children, ...rest }) => {
  const reduceMotion = useReducedMotion();
  const callerWantsWrap =
    wrap ||
    /\bwhitespace-(?:normal|pre-wrap|break-spaces)\b/.test(className) ||
    /\bbreak-(?:words|all)\b/.test(className);
  const base = CALLER_HIDES.test(className)
    ? BASE_CLASSES.replace(/\binline-flex\s/, '')
    : BASE_CLASSES;
  const baseClasses = callerWantsWrap
    ? base.replace(/\bwhitespace-nowrap\b/, '')
    : base;
  const wrapClasses =
    callerWantsWrap && !/\bwhitespace-(?:normal|pre-wrap|break-spaces)\b/.test(className)
      ? 'whitespace-normal break-words'
      : '';
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      // Filters live shoulder-to-shoulder; a 5% expansion made the selected
      // chip visually collide with its neighbour. Retain feedback without
      // disturbing the row rhythm.
      whileHover={reduceMotion ? undefined : { scale: 1.015 }}
      whileTap={reduceMotion ? undefined : { scale: 0.985 }}
      transition={buttonSpring}
      data-chip={selected ? 'selected' : 'default'}
      className={[baseClasses, selected ? SELECTED_CLASSES : UNSELECTED_CLASSES, className, wrapClasses]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </motion.button>
  );
};

/**
 * ChipChoice — Chip's art with the ARIA of a *choice* family.
 *
 * Chips that belong to a `tablist` (Email / Phone OTP, Sign In / Create
 * Account, the chapter tabs), a `radiogroup` (role pickers) or a `menu` of
 * checkable items (the PYQ filter menu) need the state attribute their family
 * defines. `Chip` renders a
 * `role="button"` whose state is `aria-pressed`, which is not valid on a tab or
 * a radio, so this variant keeps Chip's geometry AND its two palettes — the page
 * still adds zero button styles — while exposing the state attribute its own
 * family defines. The dashboards' tab rows use plain `Chip` (aria-pressed);
 * these three screens are queried by `role="tab"` / `role="radio"` in the auth
 * suites, so their semantics are load-bearing.
 */
export const ChipChoice: React.FC<ChipProps & { role: 'tab' | 'radio' | 'menuitemcheckbox' }> = ({
  role,
  selected = false,
  ...rest
}) => (
  <Chip
    selected={selected}
    role={role}
    aria-pressed={undefined}
    {...(role === 'tab' ? { 'aria-selected': selected } : { 'aria-checked': selected })}
    {...rest}
  />
);

export default Chip;
