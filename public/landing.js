/**
 * Landing-page interactive demo.
 *
 * Extracted from an inline <script> in landing.html: production serves a CSP
 * with `script-src 'self'`, which blocks inline scripts outright — the demo was
 * dead (and spamming the console with CSP violations) on every self-hosted
 * build. The file is loaded at the same place, after the markup it mounts into,
 * so behaviour is unchanged.
 */

class DCLogic {
  constructor() { this.props = {}; this.state = {}; }
  setState(o) { Object.assign(this.state, o); mount(); }
}

class Component extends DCLogic {
  renderVals() {
    const st = this.state || {};
    const START = [2, 4, 7, 13, 18, 19];
    const CH = ['Ray optics', 'Rotational motion', 'Electric charges and fields', 'Coordination compounds', 'Chemical kinetics', 'Laws of motion'];
    const MAP = [2,0,5,3,1,4, 0,2,5,1,3,4, 0,5,2,4,1,3, 0,1,5,2,4,3, 2,0,1,5,3,4];

    const wrong = st.wrong || START;
    const set = new Set(wrong);
    const toggle = (n) => () => {
      const cur = new Set((this.state && this.state.wrong) || START);
      if (cur.has(n)) cur.delete(n); else cur.add(n);
      this.setState({ wrong: Array.from(cur) });
    };

    const tiles = MAP.map((c, i) => {
      const n = i + 1;
      const w = set.has(n);
      return {
        n: n,
        w: w,
        ok: !w,
        label: 'Question ' + n + ', ' + CH[c] + ', ' + (w ? 'marked wrong. Press to undo.' : 'correct. Press to mark wrong.'),
        toggle: toggle(n)
      };
    });

    const counts = {};
    wrong.forEach((n) => { const c = MAP[n - 1]; counts[c] = (counts[c] || 0) + 1; });
    const groups = Object.keys(counts)
      .map((k) => ({ idx: +k, name: CH[+k], count: counts[k] }))
      .sort((a, b) => b.count - a.count || a.idx - b.idx)
      .map((g) => ({ name: g.name, missed: g.count === 1 ? '1 missed' : g.count + ' missed' }));
    const nCh = groups.length;
    const summary = nCh ? (nCh === 1 ? '1 chapter' : nCh + ' chapters') + ', about ' + (nCh * 15) + ' min' : 'Nothing queued';

    const nWrong = wrong.length;
    const mascotSays = nWrong === 0
      ? 'Not a single mistake? Impressive. Tap a question to see what happens when you miss one.'
      : 'Oops, ' + (nWrong === 1 ? '1 mistake' : nWrong + ' mistakes') + '. No stress, they are all waiting in tomorrow’s list.';

    const P = [
      { id: 'student', label: 'Student', title: 'Student',
        lead: 'Your own workspace, scoped to your exam: attempts, revision queue and planner.',
        sees: ['Your attempts, mistakes and revision queue', 'Syllabus progress, chapter by chapter', 'Today’s goals and your streak'],
        does: ['Attempt PYQs, CBT mocks and drills', 'Revise from formula sheets, notes and flashcards', 'Ask Connect AI to explain a solution'] },
      { id: 'parent', label: 'Parent', title: 'Parent',
        lead: 'A read-only mirror of your child’s progress. You see progress, not a live feed of every click.',
        sees: ['Reports and test results', 'Weak topics, chapter by chapter', 'The goals your child has set'],
        does: ['Link your account to your child’s', 'Check in without hovering', 'Nothing here can edit attempts or post to the dashboard'] },
      { id: 'teacher', label: 'Teacher', title: 'Teacher',
        lead: 'Batch-level performance and a queue of student doubts, in one portal.',
        sees: ['How a whole batch is doing, chapter by chapter', 'Doubts waiting for an answer'],
        does: ['Create questions and tests', 'Answer student doubts'] },
      { id: 'institute', label: 'Institute', title: 'Institute',
        lead: 'Run your own batches on the same engine your students already use.',
        sees: ['Performance per student and per chapter'],
        does: ['Schedule timed papers for batches', 'Get listed in the institute directory so students and parents can find you'] }
    ];
    const tab = st.tab || 'student';
    const cur = P.find((p) => p.id === tab) || P[0];
    const tabs = P.map((p) => ({
      label: p.label,
      selected: p.id === tab,
      idle: p.id !== tab,
      pick: () => this.setState({ tab: p.id })
    }));

    const F = [
      { q: 'Is School-Connect only for JEE and NEET?', a: 'No. It covers Class 1 to Class 12 and dropper batches, with Boards, JEE Main, JEE Advanced, NEET UG, CUET UG, WBJEE and NDA/CDS preparation.' },
      { q: 'Do I need to join a coaching institute?', a: 'No. Independent learners get the full student workspace on their own account: question bank, test series, revision engine and syllabus tracker.' },
      { q: 'Is there an AI tutor?', a: 'Yes. Connect AI explains solutions step by step, makes formula sheets, notes, flashcards and practice sets, and answers doubts inside the chapter you are reading. It runs on our own servers, so a slow phone gets the same answer as a laptop.' },
      { q: 'Can my parents see what I am doing?', a: 'Parents get a read-only Parent Mirror with reports, weak topics and goals. It shows progress, not a live feed of every click.' },
      { q: 'Does it work on a phone?', a: 'Yes. It is a responsive web app that installs from the browser, so it works on a phone without an app store.' }
    ];
    const openIdx = st.faq === undefined ? 0 : st.faq;
    const faqs = F.map((f, i) => ({
      q: f.q,
      a: f.a,
      open: i === openIdx,
      closed: i !== openIdx,
      toggle: () => this.setState({ faq: i === openIdx ? -1 : i })
    }));

    return {
      tiles: tiles,
      groups: groups,
      hasGroups: nCh > 0,
      noGroups: nCh === 0,
      summary: summary,
      mascotSays: mascotSays,
      tabs: tabs,
      isStudent: tab === 'student',
      isParent: tab === 'parent',
      isTeacher: tab === 'teacher',
      isInstitute: tab === 'institute',
      portalTitle: cur.title,
      portalLead: cur.lead,
      sees: cur.sees.map((t) => ({ t: t })),
      does: cur.does.map((t) => ({ t: t })),
      faqs: faqs
    };
  }
}

const logic = new Component();
const tpl = document.getElementById('tpl');
function get(path, scope) {
  path = path.trim();
  if (path === 'true') return true;
  if (path === 'false') return false;
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
}
const HOLE = /\{\{([^}]*)\}\}/g;
function expand(node, scope) {
  if (node.nodeType === 3) {
    const t = node.textContent.replace(HOLE, (_, p) => { const v = get(p, scope); return v == null ? '' : v; });
    return [document.createTextNode(t)];
  }
  if (node.nodeType !== 1) return [];
  const tag = node.tagName.toLowerCase();
  const kids = () => Array.from(node.childNodes).flatMap((c) => expand(c, scope));
  if (tag === 'sc-for') {
    const list = get(node.getAttribute('list').replace(/[{}]/g, ''), scope) || [];
    const as = node.getAttribute('as');
    return list.flatMap((item, i) => Array.from(node.childNodes).flatMap((c) => expand(c, Object.assign({}, scope, { [as]: item, $index: i }))));
  }
  if (tag === 'sc-if') {
    return get(node.getAttribute('value').replace(/[{}]/g, ''), scope) ? kids() : [];
  }
  const el = node.cloneNode(false);
  Array.from(node.attributes).forEach((a) => {
    if (a.name.startsWith('hint-')) { el.removeAttribute(a.name); return; }
    const m = a.value.match(/^\{\{([^}]*)\}\}$/);
    if (m) {
      const v = get(m[1], scope);
      if (a.name.toLowerCase().startsWith('on') && typeof v === 'function') {
        el.removeAttribute(a.name);
        el.addEventListener('click', v);
      } else if (v === false || v == null) {
        el.setAttribute(a.name, String(v));
      } else el.setAttribute(a.name, String(v));
    } else if (a.value.includes('{{')) {
      el.setAttribute(a.name, a.value.replace(HOLE, (_, p) => { const v = get(p, scope); return v == null ? '' : v; }));
    }
  });
  kids().forEach((k) => el.appendChild(k));
  return [el];
}
function mount() {
  const y = window.scrollY;
  const root = document.getElementById('app');
  const vals = logic.renderVals();
  const out = Array.from(tpl.content.childNodes).flatMap((c) => expand(c, vals));
  root.replaceChildren(...out);
  window.scrollTo(0, y);
}
mount();

