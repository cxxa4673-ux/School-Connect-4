/**
 * @vitest-environment node
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * APP SHELL SCROLL CONTRACT — "dono me alag alag scroll" (independent scrollbars).
 *
 * What the users reported: scrolling the dashboard dragged the sidebar along,
 * and past the sidebar's end an empty gap was left because the PAGE was the
 * only scroll container. The shell now pins the viewport:
 *
 *   <div h-screen/100dvh flex-col overflow-hidden>   ← the page never scrolls
 *     <Navbar/>
 *     <div flex flex-1 min-h-0 overflow-hidden>      ← the row
 *       <Sidebar/>                                   ← own internal scrollbar
 *       <main overflow-y-auto>                       ← separate scrollbar
 *
 * These source-contract assertions fail loudly if a refactor reintroduces a
 * page-level scroll (e.g. dropping `overflow-hidden` or `min-h-0`, which is
 * exactly what lets a flex child grow and push the page taller).
 */
const app = () => readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');

describe('app shell: sidebar and dashboard scroll independently', () => {
  it('the shell is a fixed-height column that never scrolls', () => {
    const text = app();
    expect(text).toContain('h-screen');
    expect(text).toContain('h-[100dvh]');
    expect(text).toContain('flex flex-col overflow-hidden');
  });

  it('the content row cannot grow past the shell (flex-1 + min-h-0 + overflow-hidden)', () => {
    const text = app();
    expect(text).toContain('flex flex-1 min-h-0 overflow-hidden');
  });

  it('the main content area owns its own scrollbar', () => {
    const text = app();
    expect(text).toMatch(/<main[^>]*overflow-y-auto/);
    // Navigation resets scroll on the CONTENT area only — proof the design
    // treats <main> as the scrolling surface.
    // Both the feature-detected call and its fallback must be present.
    expect(text).toContain("el.scrollTo({ top: 0 })");
    expect(text).toContain('el.scrollTop = 0');
  });

  it('every navigation starts the dashboard at the top, not at the sidebar', () => {
    const text = app();
    // The reset lives in an effect keyed on `currentView`, so it runs on every
    // route change rather than once at mount. `[\s\S]*?` (not `\s*`) because
    // the effect body opens with a comment explaining WHY it is guarded.
    expect(text).toMatch(/React\.useEffect\(\(\) => \{[\s\S]*?const el = mainRef\.current[\s\S]*?\}, \[currentView\]\)/);
  });

  it('the campus console never adds a left-to-right scroll track', () => {
    // The console moved onto the school's own template. No Tailwind class can
    // leak a horizontal track here any more; what matters is that every wide
    // table is wrapped in the template's scroller (`.table-scroll`) instead of
    // being allowed to push the page sideways.
    const folder = join(process.cwd(), 'src/components/institution');
    const files = readFileSync(join(folder, 'InstitutionPortalShell.tsx'), 'utf8')
      + readFileSync(join(folder, 'InstitutionStudents.tsx'), 'utf8')
      + readFileSync(join(folder, 'InstitutionTests.tsx'), 'utf8');
    expect(files).not.toMatch(/overflow-x-(?:auto|scroll)/);
    expect(files).toContain('table-scroll');
    expect(files).not.toContain('min-width: 1200px'); // no fixed page width
  });

  it('the parent scorecards confine their wide table to a keyboard-reachable scroller', () => {
    const dashboard = readFileSync(join(process.cwd(), 'src/components/dashboard/ParentDashboard.tsx'), 'utf8');
    const scores = readFileSync(join(process.cwd(), 'src/components/dashboard/ParentScorecards.tsx'), 'utf8');
    const styles = readFileSync(join(process.cwd(), 'src/components/dashboard/ParentScorecards.css'), 'utf8');
    expect(dashboard).not.toMatch(/overflow-x-(?:auto|scroll)/);
    expect(scores).toContain('className="ps-table-scroll" tabIndex={0} role="region"');
    expect(scores).toContain('Swipe horizontally to see all result details.');
    expect(styles).toContain('.ps-table-scroll{overflow-x:auto}');
  });

  it('the shared syllabus view wraps subject filters instead of scrolling sideways', () => {
    const text = readFileSync(join(process.cwd(), 'src/components/syllabus/SyllabusTracker.tsx'), 'utf8');
    expect(text).not.toMatch(/overflow-x-(?:auto|scroll)/);
    expect(text).toContain('flex flex-wrap items-center gap-2');
  });

  it('a missing/broken scrollTo can never swallow the click that caused the navigation', () => {
    // Regression guard: `Element.scrollTo` does not exist in older WebViews (or
    // in jsdom). An unguarded call threw inside the effect, which users saw as
    // "the sidebar link does nothing". The reset must feature-detect, fall back
    // to `scrollTop`, and be wrapped so a throw cannot escape.
    const text = app();
    expect(text).toContain("typeof el.scrollTo === 'function'");
    expect(text).toMatch(/catch\s*\{[\s\S]*?el\.scrollTop = 0/);
  });
});
