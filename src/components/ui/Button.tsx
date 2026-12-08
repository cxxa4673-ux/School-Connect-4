/**
 * Button — the product's ONLY button surface.
 *
 * Why this file exists 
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
 *             sm        compatibility alias for dense call-sites; it now uses
 *                       the same geometry so one action vocabulary cannot
 *                       silently become several visual styles
 *             cell      fixed-pixel data-viz squares (contribution heatmap):
 *                       a 13px day cell cannot carry the 36px tap target +
 *                       padding of md, so this size strips geometry to zero
 *                       and lets the caller own the exact box size. Never use
 *                       for text-labelled actions.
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
import { BUTTON_HOVER_SCALE, BUTTON_TAP_SCALE } from '../../constants/ui';
import { buttonSpring } from './animations';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'success' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'cell';

/** Variant = colour only. Geometry lives in SIZE_CLASSES so the two never mix. */
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-blue-600 text-white border border-transparent shadow-sm hover:bg-blue-500',
  secondary: 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700',
  ghost: 'bg-transparent text-slate-300 border border-transparent hover:bg-slate-800 hover:text-white',
  success: 'bg-emerald-600 text-white border border-transparent shadow-sm hover:bg-emerald-500',
  danger: 'bg-rose-600 text-white border border-transparent shadow-sm hover:bg-rose-500',
};

/** Size = geometry only. `min-h` (not `h`) so wrapped labels and tiles grow. */
const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'min-h-9 max-md:min-h-11 px-3.5 py-2 gap-2 text-xs',
  // Keep the prop for API compatibility, but resolve it to the same visual
  // geometry. Five colour variants must produce five styles—not a second set
  // solely because one toolbar asked for a slightly shorter control.
  sm: 'min-h-9 max-md:min-h-11 px-3.5 py-2 gap-2 text-xs',
  // Contribution-grid cells: exact fixed-pixel squares, geometry stripped.
  // Without this, md's padding + min-h-9 inflated every 13px heatmap day to
  // ~41×36px and the 26-week grid grew a page-wide horizontal scroller.
  cell: 'min-h-0 p-0',
};

const BASE_CLASSES =
  'relative inline-flex items-center justify-center rounded-md font-semibold leading-snug ' +
  'whitespace-nowrap transition-colors select-none disabled:opacity-50 disabled:pointer-events-none hover:z-10';

/**
 * A caller's `hidden` must beat this primitive's base `inline-flex` — and in
 * Tailwind v4 it cannot do that on its own.
 *
 * v4 emits the display utilities in an order where `.inline-flex` lands AFTER
 * `.hidden` (verified against the built stylesheet: `.hidden` ~19.2 kB,
 * `.inline-flex` ~19.3 kB). Equal specificity means the LATER rule wins, so
 * `class="inline-flex … hidden"` renders `display:inline-flex` at every
 * breakpoint — stacking the caller's token on top never hides anything.
 *
 * That is exactly how the phone navbar broke. The brand lockup, the
 * School-Connect ID pill, the Connect AI button and the theme toggle are all
 * `className="hidden md:inline-flex"`, and on a 360–412px phone they stayed
 * visible: the header's flex row squeezed them to a few pixels wide and every
 * label wrapped one character per line, producing the overlapping garble in the
 * bug report. The bottom tab bar (a plain `<nav>`, no base display class) hid
 * correctly — so the page showed a desktop header AND a mobile tab bar at once.
 *
 * So when the caller asks for `hidden`, the base display token is DROPPED
 * instead of stacked. The responsive re-show still works: breakpoint rules are
 * emitted after every base utility, so `md:inline-flex` wins from 768px up. A
 * `md:hidden`-only caller keeps the base (there is nothing to override below
 * the breakpoint) and still hides from `md` up.
 */
const CALLER_HIDES = /(?:^|\s)hidden(?=\s|$)/;

/** The base recipes minus their display token — for callers that own `display`. */
const withoutBaseDisplay = (base: string): string => base.replace(/\binline-flex\s/, '');

/**
 * A caller that positions the control itself owns the position too.
 *
 * The same story as `hidden` above, one level down. The base recipe carries
 * `relative` so that a button's own absolutely-positioned children have a
 * positioning context. But Tailwind v4 emits the position utilities in the
 * order `.absolute → .fixed → .relative → .static → .sticky` (verified in the
 * built stylesheet), so `.relative` lands AFTER `.absolute` and wins on equal
 * specificity. A caller who asked for `absolute right-1 top-1/2` therefore
 * silently got `position: relative` — the control stayed in the normal flow
 * instead of floating over its input. That is exactly what put the "show
 * password" eye BELOW the password field instead of on its right edge.
 *
 * So when the caller supplies a position of its own, the base `relative` is
 * DROPPED rather than stacked — the same rule the `hidden` case follows.
 *
 * Only a BARE position token counts: a responsive `md:absolute` still leaves
 * the base breakpoint on `relative`, which is what that caller asked for.
 */
const CALLER_POSITION = /(?:^|\s)(?:absolute|fixed|sticky|static)(?=\s|$)/;

/** The base recipe minus its position token — for callers that own `position`. */
const withoutBasePosition = (base: string): string => base.replace(/\brelative\b\s*/, '');

/**
 * A glyph cell supplies its own deliberate geometry, palette and hit target
 * (a circular launcher, call disc, emoji cell, etc.). It still gets the same
 * semantic button behaviour, but never inherits the rectangular default's
 * radius or padding — otherwise `rounded-md` wins in Tailwind's stylesheet and
 * turns a requested circle back into a box.
 */
const GLYPH_BASE_CLASSES =
  'relative inline-flex items-center justify-center font-semibold leading-snug ' +
  'whitespace-nowrap transition-colors select-none disabled:opacity-50 disabled:pointer-events-none hover:z-10';

/**
 * Legacy views used to pass complete hand-written button recipes through
 * `className` (background, border, padding, radius, type and hover colour).
 * Once those views render the shared Button, allowing those tokens through
 * would silently recreate the very visual drift this primitive removes.
 *
 * Keep only placement/layout tokens here. The Button itself owns all visual
 * geometry and colour. This is intentionally runtime enforcement rather than a
 * documentation rule: every migrated legacy control is normalised immediately.
 */
const layoutOnlyClassName = (className: string): string =>
  className
    .split(/\s+/)
    .filter(Boolean)
    /* The caller's own `smp-*` design classes (student/teacher/institute mobile
       portals) are a SCOPED template vocabulary, exactly like the Gradebook
       template's `.btn`/`.side-link` in the raw-button guard: the stylesheet in
       the same feature folder owns their whole look. They are not the
       background/radius drift this filter removes, so they pass through. */
    .filter((token) => /^smp-/.test(token))
    .concat(
      className
        .split(/\s+/)
        .filter(Boolean)
        .filter((token) => !/^smp-/.test(token))
        .filter((token) => {
      const utility = token.split(':').at(-1) || token;
      if (/^(bg|text-(?!left$|right$|center$)|border|rounded|p[trblxy]?|font|leading|tracking|shadow|ring|outline|opacity|transition|duration|ease|animate)-/.test(utility)) return false;
          if (/^(hover|focus|active|disabled|group-hover|dark):/.test(token) && /(bg|text|border|shadow|ring|opacity|scale|translate)/.test(token)) return false;
          return true;
        }),
    )
    .join(' ');

/**
 * A migration-safe hierarchy bridge. A legacy button that used a solid success,
 * danger or accent background gets the equivalent closed-vocabulary variant;
 * text-only actions remain ghost. New code should always set `variant`
 * explicitly — this only exists for historic controls now routed through Button.
 */
const inferLegacyVariant = (variant: ButtonVariant, className: string): ButtonVariant => {
  if (variant !== 'ghost') return variant;
  // Only a control's resting fill should infer its role. Matching `hover:bg-*`
  // made a slate secondary action such as Revoke/Reject turn into a solid blue
  // or red button before the legacy styles were stripped. Responsive, focus,
  // hover, active and disabled variants must not choose the base palette.
  const baseClasses = className
    .split(/\s+/)
    .filter((token) => !/^(?:[a-z0-9_-]+:)+/i.test(token))
    .join(' ');
  if (/bg-(?:emerald|green|teal)-/.test(baseClasses)) return 'success';
  if (/bg-(?:rose|red)-/.test(baseClasses)) return 'danger';
  if (/bg-(?:blue|cyan|sky|indigo|violet|purple|amber|yellow|orange)-/.test(baseClasses)) return 'primary';
  if (/bg-slate-|border-slate-/.test(baseClasses)) return 'secondary';
  return 'ghost';
};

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
   * Allows a selected/answered/palette control to retain its state-dependent
   * fill and border. Use only when colour itself conveys the control's current
   * state; ordinary actions must use a shared variant instead.
   */
  stateful?: boolean;
  /**
   * Marks a deliberately shaped, icon-only glyph cell. It preserves that
   * control's circular/icon visual recipe while retaining Button semantics.
   */
  'data-glyph-cell'?: string;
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
  loading: loadingProp = false,
  stateful = false,
  disabled,
  onClick,
  className = '',
  children,
  ...rest
}) => {
  const reduceMotion = useReducedMotion();
  // Workaround: React 19 batches `setAsyncLoading(true)`, leaving a single-frame
  // window on slow Android devices where a double-tap dispatches two submits
  // before `disabled` commits to the DOM. Scope the lock to the button's current
  // action identity so two-step confirmations ("Withdraw" -> "Are you sure?")
  // and cancelled tool switches release immediately on re-render.
  const inFlightRef = React.useRef(false);
  const lockOwnerRef = React.useRef<{
    id: number;
    onClick: ButtonProps['onClick'];
    title: string | undefined;
    ariaLabel: string | undefined;
  } | null>(null);
  const nextLockIdRef = React.useRef(0);
  const [activeLockId, setActiveLockId] = React.useState(0);

  if (
    lockOwnerRef.current !== null &&
    (lockOwnerRef.current.onClick !== onClick ||
      lockOwnerRef.current.title !== rest.title ||
      lockOwnerRef.current.ariaLabel !== rest['aria-label'])
  ) {
    inFlightRef.current = false;
    lockOwnerRef.current = null;
  }

  const loading =
    loadingProp || (activeLockId !== 0 && lockOwnerRef.current?.id === activeLockId);
  const isDisabled = disabled || loading;

  const handleButtonActivate = React.useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      if (isDisabled || inFlightRef.current) {
        event.preventDefault();
        return;
      }
      if (!onClick) return;
      const clickOutcome: unknown = onClick(event);
      if (clickOutcome && typeof (clickOutcome as PromiseLike<unknown>).then === 'function') {
        const lockId = (nextLockIdRef.current += 1);
        inFlightRef.current = true;
        lockOwnerRef.current = {
          id: lockId,
          onClick,
          title: rest.title,
          ariaLabel: rest['aria-label'],
        };
        setActiveLockId(lockId);
        Promise.resolve(clickOutcome)
          .catch(() => {
            // Caller owns user-facing error handling; just release the button lock.
          })
          .finally(() => {
            if (lockOwnerRef.current?.id === lockId) {
              inFlightRef.current = false;
              lockOwnerRef.current = null;
              setActiveLockId(0);
            }
          });
      }
    },
    [isDisabled, onClick, rest.title, rest['aria-label']],
  );
  const resolvedVariant = inferLegacyVariant(variant, className);
  // Stateful answer/tab/palette controls deliberately own a fill that conveys
  // state. Glyph cells are the other intentional exception: these are compact,
  // icon-only controls (for example, the circular AI mentor launcher) whose
  // shape itself communicates their purpose. Both retain the shared Button's
  // semantic, focus and motion behaviour; only their deliberately bespoke
  // visual recipe is left intact.
  const isGlyphCell = Boolean(rest['data-glyph-cell']);
  const layoutClassName =
    stateful || isGlyphCell ? className : layoutOnlyClassName(className);
  // Visibility is the caller's decision: `hidden` drops the base display token
  // rather than losing to it (see CALLER_HIDES for why stacking cannot work).
  const callerHidesControl = CALLER_HIDES.test(layoutClassName);
  const callerOwnsPosition = CALLER_POSITION.test(layoutClassName);
  const baseClasses = isGlyphCell ? GLYPH_BASE_CLASSES : BASE_CLASSES;
  const activeBaseClasses = callerHidesControl ? withoutBaseDisplay(baseClasses) : baseClasses;
  // The caller that positions the button owns the position: the base
  // `relative` is dropped, not stacked (see CALLER_POSITION).
  const positionedBaseClasses = callerOwnsPosition
    ? withoutBasePosition(activeBaseClasses)
    : activeBaseClasses;

  // A glyph cell owns its geometry and palette outright, so it takes the
  // stripped base recipe (no `rounded-md`/padding) and skips the variant and
  // size tokens entirely; every other button keeps the closed vocabulary.
  const classList = [
    positionedBaseClasses,
    isGlyphCell ? '' : VARIANT_CLASSES[resolvedVariant],
    isGlyphCell ? '' : SIZE_CLASSES[size],
    fullWidth ? 'w-full' : '',
    align === 'left' ? 'justify-start text-left' : '',
    layoutClassName,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <motion.button
      type="button"
      // `wrap` must REPLACE `whitespace-nowrap`, not stack `whitespace-normal`
      // on top of it: Tailwind v4 emits `.whitespace-nowrap` after
      // `.whitespace-normal` in the stylesheet, so with equal specificity the
      // stacked override silently loses and the label still cannot wrap
      // (verified in the built CSS).
      className={
        wrap ? classList.replace(/\bwhitespace-nowrap\b/, 'whitespace-normal break-words') : classList
      }
      // A 5% spring made neighbours look as though they were jumping out of
      // their row in dense toolbars. Keep tactile feedback, but inside the
      // control's visual footprint so adjacent actions stay aligned.
      whileHover={reduceMotion || isDisabled ? undefined : { scale: BUTTON_HOVER_SCALE }}
      whileTap={reduceMotion || isDisabled ? undefined : { scale: BUTTON_TAP_SCALE }}
      transition={buttonSpring}
      disabled={isDisabled}
      onClick={onClick ? handleButtonActivate : undefined}
      aria-busy={loading || undefined}
      // The visual vocabulary is exposed as data, not baked in: a host surface
      // with its own design system (the Gradebook portals) restyles these
      // attributes and every button inside that surface follows, while the
      // rest of the app keeps this primitive's default look.
      data-variant={isGlyphCell || stateful ? undefined : resolvedVariant}
      data-size={isGlyphCell || stateful ? undefined : size}
      data-full={fullWidth ? '' : undefined}
      {...rest}
    >
      {children}
    </motion.button>
  );
};

export default Button;
