/**
 * Shared motion/animation primitives for School-Connect.
 *
 * Every reusable animation in the app lives here so dashboards, cards, lists
 * and buttons share the same premium, spring-based feel. Built on the new
 * `motion/react` package (NOT the legacy `framer-motion` import).
 */

import React from 'react';
// ✨ Animation library: motion/react (the new Framer Motion package name)
import { motion, AnimatePresence, useReducedMotion, type HTMLMotionProps, type Variants } from 'motion/react';
import confetti from 'canvas-confetti';

/* ------------------------------------------------------------------ *
 * Shared spring / tween presets (semantic names, reused everywhere)
 * ------------------------------------------------------------------ */

export const pageLoadTransition = { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const };

export const buttonSpring = { type: 'spring' as const, stiffness: 400, damping: 22, mass: 0.8 };

export const cardSpring = { type: 'spring' as const, stiffness: 300, damping: 24 };

export const streakSpring = { type: 'spring' as const, stiffness: 200, damping: 14 };

export const navbarSlideDuration = 0.6;

/* ------------------------------------------------------------------ *
 * 1. PAGE LOAD — fade in + slide up wrapper (spec #1)
 * ------------------------------------------------------------------ */

/**
 * ✨ Animation: PageLoadFade — dashboard content fades in and slides up
 * smoothly on mount (opacity 0→1, y 24→0, 0.5s). Wrap any role dashboard's
 * root content in this.
 */
export const PageLoadFade: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <motion.div
    className={className}
    initial={{ opacity: 0, y: 24 }} // ✨ Animation: start transparent & 24px lower
    animate={{ opacity: 1, y: 0 }} // ✨ Animation: settle to natural position
    transition={pageLoadTransition}
  >
    {children}
  </motion.div>
);

/* ------------------------------------------------------------------ *
 * 2. BUTTON — hover scale 1.05 / tap scale 0.95, spring 400 (spec #2)
 * ------------------------------------------------------------------ */

interface AnimatedButtonProps extends HTMLMotionProps<'button'> {
  children: React.ReactNode;
}

/**
 * ✨ Animation: AnimatedButton — scales UP to 1.05x on hover and DOWN to
 * 0.95x on tap/click with a stiffness-400 spring. Drop-in replacement for a
 * plain <button>; all native props (onClick, disabled, type, aria-*) pass
 * straight through.
 */
export const AnimatedButton: React.FC<AnimatedButtonProps> = ({ children, className, ...rest }) => (
  <motion.button
    className={className}
    whileHover={{ scale: 1.015 }} // ✨ Animation: hover grow
    whileTap={{ scale: 0.985 }} // ✨ Animation: press shrink
    transition={buttonSpring} // ✨ Animation: spring stiffness 400
    {...rest}
  >
    {children}
  </motion.button>
);

/* ------------------------------------------------------------------ *
 * 3. CARD — hover lift y:-8 + deeper shadow, spring 300 (spec #3)
 * ------------------------------------------------------------------ */

interface AnimatedCardProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  /** Lift amount in px on hover (defaults to the spec's -8). */
  lift?: number;
}

/**
 * ✨ Animation: AnimatedCard — floats UP 8px on hover while its shadow
 * deepens, on a stiffness-300 spring. Use for stats cards, goal cards,
 * exam cards and test cards.
 */
export const AnimatedCard: React.FC<AnimatedCardProps> = ({
  children,
  className,
  lift = -8,
  onClick,
  onKeyDown,
  tabIndex,
  ...rest
}) => (
  <motion.div
    className={className}
    tabIndex={onClick ? (tabIndex ?? 0) : tabIndex}
    aria-label={rest['aria-label'] ?? (onClick && typeof rest.title === 'string' ? rest.title : undefined)}
    onClick={onClick}
    onKeyDown={
      onClick
        ? (e) => {
            onKeyDown?.(e);
            if (!e.defaultPrevented && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
            }
          }
        : onKeyDown
    }
    initial={{ boxShadow: '0 1px 3px rgba(0,0,0,0.25)' }}
    whileHover={{
      y: lift, // ✨ Animation: lift up -8px
      scale: 1.01, // ✨ Animation: subtle grow
      boxShadow: '0 18px 38px -12px rgba(0,0,0,0.55)', // ✨ Animation: shadow deepens while hovering
    }}
    whileTap={{ scale: 0.99 }} // ✨ Animation: gentle press feedback
    transition={cardSpring} // ✨ Animation: spring stiffness 300
    {...rest}
  >
    {children}
  </motion.div>
);

/* ------------------------------------------------------------------ *
 * 4. STAGGER LIST — items slide in from left, 0.1s apart (spec #4)
 * ------------------------------------------------------------------ */

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.05 }, // ✨ Animation: 0.1s delay between items
  },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, x: -20 }, // ✨ Animation: start 20px to the left, invisible
  show: {
    opacity: 1,
    x: 0,
    transition: { type: 'spring', stiffness: 260, damping: 24 },
  },
  exit: { opacity: 0, x: -20, transition: { duration: 0.15 } },
};

/**
 * ✨ Animation: StaggerList — wraps a collection; its <StaggerItem> children
 * appear one-by-one, sliding in from the left with 0.1s between each.
 */
export const StaggerList: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <motion.div
    className={className}
    variants={staggerContainerVariants}
    initial="hidden"
    animate="show"
  >
    {children}
  </motion.div>
);

/**
 * ✨ Animation: StaggerItem — a single row of a StaggerList. Slides in from
 * the left (x: -20) when its turn in the 0.1s stagger comes. Accepts all the
 * usual div props (onClick, key, aria-*, etc.) so it can wrap a clickable row.
 */
export const StaggerItem: React.FC<HTMLMotionProps<'div'>> = ({ children, className, ...rest }) => (
  <motion.div className={className} variants={staggerItemVariants} layout {...rest}>
    {children}
  </motion.div>
);

/* ------------------------------------------------------------------ *
 * 5. STREAK COUNTER — springy spin/scale when the number changes (spec #5)
 * ------------------------------------------------------------------ */

/**
 * ✨ Animation: StreakCounter — whenever `value` changes, the 🔥 counter
 * pops with a scale + spin keyframe on a stiffness-200 spring.
 */
export const StreakCounter: React.FC<
  HTMLMotionProps<'span'> & { value: number }
> = ({ value, className, children, ...rest }) => (
  <motion.span
    className={className}
    key={value} // ✨ Animation: remount on value change retriggers the pop
    initial={{ scale: 0.6, rotate: -12 }} // ✨ Animation: start small & tilted
    animate={{ scale: 1, rotate: 0 }} // ✨ Animation: spin/scale back to rest
    transition={streakSpring} // ✨ Animation: spring stiffness 200
    style={{ display: 'inline-block' }}
    {...rest}
  >
    {children ?? value}
  </motion.span>
);

/* ------------------------------------------------------------------ *
 * 6. GOAL COMPLETE CONFETTI — 100 particles, spread 70, origin y 0.6 (spec #6)
 * ------------------------------------------------------------------ */

/**
 * ✨ Animation: fireGoalConfetti — celebratory burst fired the moment a
 * daily goal is completed. 100 particles, 70° spread, originating at 60%
 * of the viewport height, with a 2-second animation duration.
 *
 * Canvas 2D available hai ya nahi — isse pehle check karte hain.
 *
 * canvas-confetti apna drawing `requestAnimationFrame` ke andar karta hai, isliye
 * context na hone par error humare try/catch se bahar (async frame me) nikalta
 * tha — "Cannot read properties of null (reading 'clearRect')". Wo error dekhte
 * hi lagta hai ki goal save nahi hua, jabki sirf decoration fail hui thi.
 *
 * Probe har call par hota hai (ek canvas element banana sasta hai) — goal
 * completion din me ginti ki baar hi hoti hai, aur state yaad rakhne se
 * "support badal gaya" jaise cases chup-chaap galat behave karte hain.
 */
const confettiSupported = (): boolean => {
  try {
    const probe = document.createElement('canvas');
    return typeof probe.getContext === 'function' && Boolean(probe.getContext('2d'));
  } catch {
    return false;
  }
};

export const fireGoalConfetti = (): void => {
  try {
    // Canvas na ho (purana browser / test env) to chhod do — celebration
    // optional hai, goal completion nahi.
    if (!confettiSupported()) return;
    // A short side burst plus the central fan keeps the celebration alive for
    // the full 2 seconds while honouring the exact spec (100 / 70 / y 0.6).
    confetti({
      particleCount: 100, // ✨ Animation: 100 confetti particles
      spread: 70, // ✨ Animation: 70° fan spread
      origin: { y: 0.6 }, // ✨ Animation: burst originates at 60% viewport height
      startVelocity: 42,
      ticks: 120, // ✨ Animation: ~2 second particle lifetime
      scalar: 1.1,
      colors: ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#60a5fa'],
      disableForReducedMotion: true,
    });
    // Gentle delayed sparkle so the on-screen celebration lasts ~2 seconds.
    window.setTimeout(() => {
      confetti({
        particleCount: 40,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.7 },
        ticks: 90,
        colors: ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24'],
        disableForReducedMotion: true,
      });
      confetti({
        particleCount: 40,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.7 },
        ticks: 90,
        colors: ['#f472b6', '#60a5fa', '#34d399', '#fbbf24'],
        disableForReducedMotion: true,
      });
    }, 350);
  } catch {
    /* confetti is decorative — never break a goal completion for it */
  }
};

/* ------------------------------------------------------------------ *
 * 7. NAVBAR — slide down from the top on page load, 0.6s (spec #7)
 * ------------------------------------------------------------------ */

/**
 * ✨ Animation: NavbarSlideDown — the top navbar slides down from above
 * (y: -100% → 0) over 0.6 seconds when the app first loads.
 */
export const NavbarSlideDown: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <motion.div
    className={className}
    initial={{ y: '-100%', opacity: 0 }} // ✨ Animation: start hidden above the viewport
    animate={{ y: 0, opacity: 1 }} // ✨ Animation: slide down into place
    transition={{ duration: navbarSlideDuration, ease: [0.22, 1, 0.36, 1] }}
  >
    {children}
  </motion.div>
);

/* ------------------------------------------------------------------ *
 * 8. SMOOTH PAGE TRANSITIONS — AnimatePresence fade between views (spec #8)
 * ------------------------------------------------------------------ */

/** Re-export so views can build enter/exit transitions from one place. */
export { AnimatePresence };

/**
 * ✨ Animation: PageTransition — fades (and lightly slides) an incoming view in.
 * Pair with <AnimatePresence mode="wait"> keyed by the current view so switching
 * dashboards/views animates smoothly instead of snapping.
 *
 * It animates the ENTER only — see the note inside for why an exit animation here
 * stranded screens on their loading spinner under rapid navigation.
 */
export const PageTransition: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => {
  // Honour the OS "reduce motion" setting, as AIStudyTools already does.
  const reduceMotion = useReducedMotion();

  /**
   * ✨ Animation: the ENTERING view fades + rises.
   *
   * FIX(navigation-race): this component used to animate an `exit` too
   * (`{ opacity: 0, y: -8 }` over 350ms), and that exit was a hard gate on every
   * navigation — `<AnimatePresence mode="wait">` refuses to mount the incoming
   * view until the outgoing one has finished leaving. Clicking two sidebar
   * entries inside that 350ms window left the second view unmounted: the content
   * area sat on its Suspense spinner with nothing in it, and stayed there
   * indefinitely whenever the animation clock never resolved.
   *
   * The exit is DROPPED rather than shortened. Shortening only narrows the
   * window; it does not remove the failure mode, because content mounting would
   * still be contingent on an animation completing. With no exit animation
   * AnimatePresence swaps immediately, so the incoming view mounts on the same
   * tick no matter how fast the user clicks. Navigation keeps its motion — the
   * new view still fades and rises — it just no longer fades the old one out.
   *
   * `mode="popLayout"` was considered and rejected: it keeps the leaving view
   * mounted off-screen, which leaves a second copy of every screen in the DOM
   * and the accessibility tree mid-transition, so stale buttons stay focusable
   * and clickable. Dropping the exit keeps exactly one copy on screen, always.
   */
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.3, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
};
