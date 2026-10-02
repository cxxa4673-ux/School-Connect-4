/**
 * Audit inventory helpers — NOT a test file (no `.test.` in the name), so vitest
 * never picks it up on its own. Used by the teacher-account full audit to
 * enumerate every interactive control the signed-in teacher can actually reach
 * and decide, from React's own props, whether that control is WIRED.
 *
 * Why fiber props and not just "click it and see": a button with no handler and
 * a button whose handler throws both look identical to a blind click sweep. The
 * `__reactProps$…` key React attaches to every host element exposes the real
 * `onClick` / `onChange` / `value` / `readOnly`, which lets the audit separate
 * "does nothing because nobody wired it" from "does something, but wrong".
 */

/** React attaches `__reactProps$<random>` to host DOM nodes. */
export function reactProps(el: Element): Record<string, any> | null {
  for (const key of Object.keys(el)) {
    if (key.startsWith('__reactProps$')) return (el as any)[key];
  }
  return null;
}

/** The React fiber behind a host node (used to walk up to the owner component). */
export function reactFiber(el: Element): any | null {
  for (const key of Object.keys(el)) {
    if (key.startsWith('__reactFiber$')) return (el as any)[key];
  }
  return null;
}

/** Nearest owner component names, for pointing at a file in the report. */
export function ownerChain(el: Element, depth = 6): string[] {
  const out: string[] = [];
  let f = reactFiber(el);
  let guard = 0;
  while (f && guard++ < 60 && out.length < depth) {
    const name =
      (typeof f.type === 'function' && (f.type.displayName || f.type.name)) ||
      (typeof f.type === 'string' ? null : null);
    if (name) out.push(name);
    f = f.return;
  }
  return out;
}

/** Best human-readable name for a control (what a tester would call it). */
export function controlName(el: Element): string {
  const aria = el.getAttribute('aria-label');
  if (aria) return aria.trim();
  const title = el.getAttribute('title');
  if (title) return title.trim();
  const id = el.getAttribute('id');
  if (id) {
    const lab = document.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (lab?.textContent?.trim()) return lab.textContent.trim();
  }
  // aria-labelledby
  const lb = el.getAttribute('aria-labelledby');
  if (lb) {
    const txt = lb
      .split(/\s+/)
      .map((i) => document.getElementById(i)?.textContent?.trim() || '')
      .filter(Boolean)
      .join(' ');
    if (txt) return txt;
  }
  // wrapping label
  const wrap = el.closest('label');
  if (wrap?.textContent?.trim()) return wrap.textContent.trim().slice(0, 80);
  const txt = (el as HTMLElement).innerText?.trim() || el.textContent?.trim() || '';
  if (txt) return txt.replace(/\s+/g, ' ').slice(0, 80);
  const ph = el.getAttribute('placeholder');
  if (ph) return `placeholder:${ph}`;
  const name = el.getAttribute('name');
  if (name) return `name:${name}`;
  return '(unnamed)';
}

/** Text supplied through aria-describedby (a disabled-control requirement, hint, etc.). */
export function descriptionFor(el: Element): string {
  return (el.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent?.replace(/\s+/g, ' ').trim() || '')
    .filter(Boolean)
    .join(' ')
    .slice(0, 300);
}

/** Which <label> (if any) is programmatically tied to this field. */
export function labelFor(el: Element): string | null {
  const id = el.getAttribute('id');
  if (id) {
    const lab = document.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (lab?.textContent?.trim()) return lab.textContent.trim();
  }
  const wrap = el.closest('label');
  if (wrap) {
    const clone = wrap.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('input,select,textarea').forEach((n) => n.remove());
    const t = clone.textContent?.trim();
    if (t) return t.replace(/\s+/g, ' ').slice(0, 80);
  }
  return null;
}

export interface ControlInfo {
  view: string;
  kind: 'button' | 'input' | 'select' | 'textarea' | 'anchor' | 'checkbox' | 'radio' | 'file' | 'submit';
  name: string;
  label: string | null;
  selector: string;
  type: string | null;
  wired: boolean;
  /** What made us call it wired / unwired — kept for the report. */
  wiring: string;
  disabled: boolean;
  readOnly: boolean;
  required: boolean;
  value: string;
  placeholder: string | null;
  options: number;
  /** `<a>` only. */
  href: string | null;
  visible: boolean;
  owner: string[];
  /** Text attached through aria-describedby. */
  description: string;
  /** extra notes collected by specific checks */
  notes: string[];
}

/**
 * Is the node actually rendered?
 *
 * jsdom performs NO layout: every element reports a 0×0 box and a null
 * offsetParent, and Tailwind utility classes (`hidden sm:block`) are never
 * resolved because the stylesheet is not applied. Geometry-based visibility is
 * therefore useless here — an earlier version of this helper filtered out every
 * real control on the page. What jsdom DOES know is inline style, the `hidden`
 * attribute and `aria-hidden`, so visibility is decided from those only, and
 * anything else is assumed rendered (which is what a desktop browser shows).
 */
export function isVisible(el: Element): boolean {
  const he = el as HTMLElement;
  if (!he.isConnected) return false;
  let cur: HTMLElement | null = he;
  let guard = 0;
  while (cur && guard++ < 40) {
    if (cur.hasAttribute?.('hidden')) return false;
    if (cur.getAttribute?.('aria-hidden') === 'true') return false;
    // Tailwind utilities ARE readable off the class attribute even though jsdom
    // never applies the stylesheet: `hidden` is display:none, `sr-only` is a
    // 1px clip. A responsive un-hide (`sm:block`, `md:flex`, …) means the
    // element IS shown on that breakpoint, so only treat bare `hidden` as
    // invisible. These hidden helper inputs (the file pickers behind an
    // "Attach" button) are not user-facing controls.
    const cls = (cur.getAttribute?.('class') || '').split(/\s+/);
    if (cls.includes('hidden') && !cls.some((c) => /^(sm|md|lg|xl|2xl):(block|flex|grid|inline|inline-block|inline-flex|table)$/.test(c))) return false;
    if (cls.includes('sr-only')) return false;
    const inline = cur.style;
    if (inline) {
      if (inline.display === 'none' || inline.visibility === 'hidden') return false;
      // Off-screen helper nodes (the clipboard fallback textarea parks itself
      // at left:-9999px) are implementation detail, not user-facing controls.
      if (/^-\d{4,}px$/.test(inline.left || '') || /^-\d{4,}px$/.test(inline.top || '')) return false;
    }
    cur = cur.parentElement;
  }
  return true;
}

/** True for the transient clipboard-helper textarea created by lib/clipboard.ts. */
export function isClipboardHelper(el: Element): boolean {
  if (el.tagName !== 'TEXTAREA') return false;
  const inline = (el as HTMLElement).style;
  return !!inline && (inline.position === 'fixed' || /^-\d{4,}px$/.test(inline.left || '')) && el.hasAttribute('readonly');
}

/** A CSS-ish selector good enough to point a human at the element. */
export function selectorFor(el: Element): string {
  const id = el.getAttribute('id');
  if (id) return `#${id}`;
  const parts: string[] = [];
  let cur: Element | null = el;
  let guard = 0;
  while (cur && cur.tagName !== 'BODY' && guard++ < 4) {
    let part = cur.tagName.toLowerCase();
    const t = cur.getAttribute('type');
    if (t) part += `[type=${t}]`;
    const test = cur.getAttribute('data-testid');
    if (test) part += `[data-testid=${test}]`;
    const ph = cur.getAttribute('placeholder');
    if (ph) part += `[placeholder="${ph.slice(0, 30)}"]`;
    parts.unshift(part);
    cur = cur.parentElement;
  }
  return parts.join(' > ');
}

const HANDLER_KEYS = [
  'onClick',
  'onMouseDown',
  'onPointerDown',
  'onTouchStart',
  'onKeyDown',
  'onKeyUp',
  'onPress',
];

/** Does this element (or a wrapping one) have a real interaction handler? */
export function handlerOn(el: Element): string | null {
  const props = reactProps(el);
  if (props) {
    for (const k of HANDLER_KEYS) if (typeof props[k] === 'function') return k;
  }
  return null;
}

/** Handler on the element itself OR any ancestor up to 4 levels (label-wrapped
 *  buttons, icon-inside-button, etc. are all legitimately "wired"). */
export function handlerNear(el: Element): { key: string; where: string } | null {
  let cur: Element | null = el;
  for (let i = 0; i < 5 && cur; i++) {
    const h = handlerOn(cur);
    if (h) return { key: h, where: i === 0 ? 'self' : `ancestor(${i})` };
    // A native submit button inside a form with onSubmit is wired too.
    if (cur.tagName === 'FORM') {
      const p = reactProps(cur);
      if (p && typeof p.onSubmit === 'function') return { key: 'form.onSubmit', where: `ancestor(${i})` };
    }
    cur = cur.parentElement;
  }
  return null;
}

/** Inventory every interactive control currently on screen (or under `root`). */
export function inventory(view: string, root: ParentNode = document): ControlInfo[] {
  const out: ControlInfo[] = [];
  const nodes = Array.from(
    root.querySelectorAll('button, a, input, select, textarea, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="menuitem"], [onclick]')
  );

  for (const el of nodes) {
    // Skip the transient clipboard-helper textarea (lib/clipboard.ts) — it is an
    // implementation detail of "copy ID", not a data-entry box the user sees.
    if (isClipboardHelper(el)) continue;
    const props = reactProps(el) || {};
    const tag = el.tagName.toLowerCase();
    const type = el.getAttribute('type');
    const notes: string[] = [];

    let kind: ControlInfo['kind'] =
      tag === 'button'
        ? type === 'submit'
          ? 'submit'
          : 'button'
        : tag === 'a'
        ? 'anchor'
        : tag === 'select'
        ? 'select'
        : tag === 'textarea'
        ? 'textarea'
        : type === 'checkbox'
        ? 'checkbox'
        : type === 'radio'
        ? 'radio'
        : type === 'file'
        ? 'file'
        : 'input';
    if ((el.getAttribute('role') === 'button' || el.getAttribute('role') === 'tab' || el.getAttribute('role') === 'switch') && tag !== 'button') {
      kind = 'button';
    }

    const near = handlerNear(el);
    let wired = !!near;
    let wiring = near ? `${near.key}@${near.where}` : 'no-handler';

    // Native semantics that make something work without a React handler.
    if (!wired) {
      if (tag === 'a') {
        const href = el.getAttribute('href') || '';
        if (href && href !== '#' && !/^javascript:/i.test(href)) {
          wired = true;
          wiring = `href=${href.slice(0, 60)}`;
        }
      }
      if (kind === 'submit' || type === 'submit') {
        const form = el.closest('form');
        const fp = form ? reactProps(form) : null;
        if (fp && typeof fp.onSubmit === 'function') {
          wired = true;
          wiring = 'submit->form.onSubmit';
        }
      }
    }

    const isField = ['input', 'select', 'textarea', 'checkbox', 'radio', 'file'].includes(kind);
    if (isField) {
      // A field is "usable" if it can take a value: onChange OR defaultValue OR
      // uncontrolled-without-readOnly. Flag the genuinely dead ones.
      const hasChange = typeof props.onChange === 'function' || typeof props.onInput === 'function';
      const valueProp = props.value !== undefined;
      const readOnly = !!props.readOnly || el.hasAttribute('readonly');
      const disabled = !!props.disabled || el.hasAttribute('disabled');
      if (!hasChange && valueProp && !readOnly && !disabled) {
        notes.push('CONTROLLED-NO-ONCHANGE: value prop set but no onChange — typing cannot change it');
      }
      if (!hasChange && !valueProp && props.defaultValue === undefined && !readOnly && !disabled && kind !== 'file') {
        notes.push('UNCONTROLLED-NO-ONCHANGE: nothing reads this field (no onChange, no value, no name registered)');
      }
      if (readOnly) notes.push('readOnly');
      if (disabled) notes.push('disabled');
      if (hasChange) {
        wired = true;
        wiring = typeof props.onChange === 'function' ? 'onChange' : 'onInput';
      } else if (!readOnly && !disabled) {
        wired = false;
        wiring = 'field:no-onChange';
      }
    }

    const optionCount = tag === 'select' ? el.querySelectorAll('option').length : 0;
    if (tag === 'select' && optionCount === 0) notes.push('SELECT-HAS-NO-OPTIONS');
    if (tag === 'select' && optionCount === 1) notes.push('select has a single option (nothing to choose)');

    if (tag === 'a') {
      const href = el.getAttribute('href');
      if (href === null) notes.push('ANCHOR-NO-HREF');
      else if (href === '' || href === '#') notes.push(`DEAD-HREF "${href}"`);
      else if (/^javascript:/i.test(href)) notes.push(`JAVASCRIPT-HREF ${href.slice(0, 40)}`);
      else if (href.startsWith('#') && href.length > 1 && !document.querySelector(href.replace(/([^\\])([:.])/g, '$1\\$2'))) notes.push(`in-page anchor target missing: ${href}`);
    }

    if ((el as HTMLButtonElement).disabled) notes.push('rendered disabled');
    if (props.disabled && !isField) notes.push('button disabled by props');

    const name = controlName(el);
    if (kind === 'button' && (name === '(unnamed)' || name === '')) notes.push('BUTTON-HAS-NO-ACCESSIBLE-NAME');

    out.push({
      view,
      kind,
      name,
      label: isField ? labelFor(el) : null,
      selector: selectorFor(el),
      type,
      wired,
      wiring,
      disabled: !!(props.disabled || (el as any).disabled),
      readOnly: !!props.readOnly || el.hasAttribute('readonly'),
      required: !!props.required || el.hasAttribute('required'),
      value: (el as HTMLInputElement).value ?? '',
      placeholder: el.getAttribute('placeholder'),
      options: optionCount,
      href: tag === 'a' ? el.getAttribute('href') : null,
      visible: isVisible(el),
      owner: ownerChain(el),
      description: descriptionFor(el),
      notes,
    });
  }
  return out;
}

/** Console/network error collector for the click sweep. */
export interface CapturedError {
  view: string;
  action: string;
  level: 'error' | 'warn';
  message: string;
}

export function startConsoleCapture(store: CapturedError[], viewRef: { current: string }, actionRef: { current: string }) {
  const origError = console.error;
  const origWarn = console.warn;
  console.error = (...args: any[]) => {
    store.push({ view: viewRef.current, action: actionRef.current, level: 'error', message: stringify(args) });
    origError(...args);
  };
  console.warn = (...args: any[]) => {
    store.push({ view: viewRef.current, action: actionRef.current, level: 'warn', message: stringify(args) });
    origWarn(...args);
  };
  return () => {
    console.error = origError;
    console.warn = origWarn;
  };
}

export function stringify(args: any[]): string {
  try {
    return args
      .map((a) => {
        if (typeof a === 'string') return a;
        if (a instanceof Error) return `${a.name}: ${a.message}`;
        try {
          return JSON.stringify(a)?.slice(0, 300) ?? String(a);
        } catch {
          return String(a);
        }
      })
      .join(' ')
      .slice(0, 500);
  } catch {
    return '(unstringifiable)';
  }
}

/**
 * DOM fingerprint — used to detect "the click changed nothing at all".
 *
 * Scoped to the WHOLE document, not `<main>`: the navbar, sidebar, mobile tab
 * bar and every global overlay (ProfileModal, AuthModal, RoleSwitcher sheet,
 * ConnectAIAssistant, toasts) are rendered OUTSIDE `<main>`, so a main-only
 * fingerprint reported a dozen perfectly-working buttons as no-ops.
 */
export function domFingerprint(): string {
  const body = document.body;
  const text = (body.textContent || '').replace(/\s+/g, ' ').trim();
  const nodes = body.querySelectorAll('*').length;
  const dialogs = body.querySelectorAll('[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]').length;
  // Theme + URL are part of "something happened" too (the light/dark toggle and
  // every navigation change them without touching body text much).
  const theme = document.documentElement.getAttribute('class') || document.documentElement.getAttribute('data-theme') || '';
  const sel = body.querySelectorAll('select,input:checked').length;
  // Many selectors correctly change only their semantic state (for example a
  // filter Chip updates aria-pressed without adding/removing text or nodes).
  // Attribute state is user-visible to assistive technology and is a real DOM
  // transition, so omitting it turns a valid filter into a false "no-op".
  const semanticState = Array.from(
    body.querySelectorAll('[aria-pressed],[aria-selected],[aria-current],[aria-expanded]')
  )
    .map((el) => [
      el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent?.trim().slice(0, 80) || el.tagName,
      el.getAttribute('aria-pressed') || '',
      el.getAttribute('aria-selected') || '',
      el.getAttribute('aria-current') || '',
      el.getAttribute('aria-expanded') || '',
    ].join(':'))
    .join('|');
  return `${nodes}|${dialogs}|${theme}|${window.location.search}|${sel}|${semanticState}|${text.slice(0, 20000)}`;
}
