/**
 * Editorial copy for the PUBLIC landing pages that render for logged-out
 * visitors on `?view=` deep links (`components/seo/PublicSeoLanding.tsx`).
 *
 * Why this exists
 * ---------------
 * The app is a single-page shell. A crawler that lands on `/?view=revise`
 * without a session is not signed in, so it used to receive nothing but the
 * sign-in card — no H2s, no internal or external links, no structured data and
 * no answer-shaped text for an AI engine to extract. Each view below is the
 * honest public description of that feature, and it is real content: the same
 * page a signed-out human sees, not a hidden block for bots.
 *
 * Honesty rule (see CLAUDE.md): every number here is countable from the repo —
 * 39 chapter records (`data/study-content/*.json`), 304 curated formulas, and
 * the bundled question banks. No invented rankings, ratings or user counts.
 */

export interface LandingFaq {
  q: string;
  a: string;
}

export interface LandingSection {
  /** Question-style H2 — matches how the query is actually typed. */
  heading: string;
  /** Direct answer paragraph(s), immediately after the heading. */
  paragraphs: string[];
  bullets?: string[];
  /** Optional H3 sub-block inside the section. */
  subsections?: { heading: string; paragraphs: string[]; bullets?: string[] }[];
}

export interface LandingComparison {
  heading: string;
  intro: string;
  /** First column is the row label; the rest are the compared methods. */
  columns: string[];
  rows: { label: string; cells: string[] }[];
  note: string;
}

export interface LandingStep {
  name: string;
  text: string;
}

export interface LandingLink {
  href: string;
  label: string;
  note: string;
}

export interface PublicLandingContent {
  /** Absolute canonical URL for this view. */
  url: string;
  title: string;
  description: string;
  keywords: string[];
  eyebrow: string;
  /** The one H1 on the page. Shares the title's topic, not its wording. */
  h1: string;
  /** Key takeaway rendered directly under the H1. */
  summary: string;
  /** Plain-language "X is …" sentence. */
  definition: string;
  audience: string;
  useCases: string[];
  sections: LandingSection[];
  stepsHeading?: string;
  steps?: LandingStep[];
  comparison?: LandingComparison;
  faqs: LandingFaq[];
  internalLinks: LandingLink[];
  externalLinks: LandingLink[];
  /** ISO date; rendered as a visible <time> and used by the WebPage schema. */
  dateModified: string;
  ogImage?: string;
  ogImageAlt?: string;
}

/** Every claim below was verified against the repository on this date. */
export const CONTENT_REVIEWED_ON = '2026-09-29';

const SITE = 'https://school-connect-4-bvtv.vercel.app';

/* ------------------------------------------------------------------ revise */

const REVISE: PublicLandingContent = {
  url: `${SITE}/?view=revise`,
  title: 'Revise Smarter for JEE, NEET & CBSE | Formula & PYQ Drills',
  description:
    'Revise only what you got wrong. Chapter formula sheets, short notes, a mistake notebook and 5-minute PYQ drills for JEE, NEET, CUET and CBSE.',
  keywords: [
    'spaced revision',
    'JEE revision planner',
    'NEET formula sheet',
    'CBSE short notes',
    'PYQ mistake notebook',
    'spaced repetition flashcards',
    'rapid revision drill',
  ],
  eyebrow: 'Revise',
  h1: 'Revision Hub: Formula Sheets, Short Notes and PYQ Mistake Drills for JEE, NEET and CBSE',
  summary:
    'Bottom line: Revise turns every wrong answer into a revision task. Your PYQ attempts, CBT mock slips and bookmarked doubts feed one queue — chapter formula sheets, short notes, a mistake notebook and 5-minute rapid drills — so you re-attempt the chapters you lost marks in instead of re-reading the whole book.',
  definition:
    'Revision on School-Connect is a closed loop: attempt → diagnose → revise → re-test. Each attempt writes its wrong answers to a mistake notebook, the notebook decides which chapter deck comes back tomorrow, and a short drill checks that the fix held.',
  audience:
    'Who it is for: Class 11–12 students and dropper-batch aspirants preparing for JEE Main, JEE Advanced, NEET UG, CUET UG, WBJEE and CBSE Boards, plus the teachers and parents who track the same dashboard through their own portals.',
  useCases: [
    'The 15-minute loop before a class test or a weekly mock.',
    'Next-morning repair after a full-length CBT paper: convert every negative-mark question into a drill.',
    'Exam-eve consolidation — formula sheets and short notes for 39 NCERT-aligned chapters, no re-reading.',
    'Final-week triage: revise high-weightage chapters first, skip what you already answer correctly.',
    'Parent and teacher check-ins: see which chapters a student revised, not just their score.',
  ],
  sections: [
    {
      heading: 'What is spaced revision, and why does it beat re-reading?',
      paragraphs: [
        'Spaced revision means revisiting a topic after a gap that grows each time you get it right — one day, then three, then a week — instead of reading the same chapter five times in one sitting. The gap is what does the work: retrieving a half-forgotten formula rebuilds the memory far more durably than recognising it on a page you just read.',
        'Two findings drive the design of this hub. Distributed practice reliably beats massed practice for long-term retention (Cepeda et al., 2006), and taking a test on material produces better retention than spending the same time restudying it — the testing effect (Roediger & Karpicke, 2006). That is why every tool here is built around retrieval: a deck you answer, a drill you score, a notebook you close by getting the question right.',
        'Re-reading feels productive because the text is familiar, but familiarity is not recall. In an exam you get a blank page and a question, so revision has to be practice at pulling the answer out, not at recognising it.',
      ],
    },
    {
      heading: 'How do I revise a chapter in 15 minutes?',
      paragraphs: [
        'Open the chapter formula sheet first, then the short notes, then run a 5-minute drill. Fifteen minutes is enough for one chapter, and one chapter is the right unit — a "whole Physics in one evening" session almost always turns into re-reading.',
      ],
      subsections: [
        {
          heading: 'Minutes 0–5: the formula sheet',
          paragraphs: [
            'Read the sheet once, then close it and write out the formulas you could not recall from memory. The gap between what you read and what you could write is exactly your revision list.',
          ],
        },
        {
          heading: 'Minutes 5–10: short notes and traps',
          paragraphs: [
            'Short notes carry the definitions, exceptions and common traps that cost marks in assertion-reason and single-correct questions. Skim them for anything that surprised you during the attempt.',
          ],
        },
        {
          heading: 'Minutes 10–15: the 5-minute rapid drill',
          paragraphs: [
            'Answer a short mixed set from the same chapter. Every wrong answer goes straight back into the mistake notebook, which is what makes the next session shorter rather than longer.',
          ],
        },
      ],
    },
    {
      heading: 'Which chapters should I revise first?',
      paragraphs: [
        'Revise in this order: chapters where you lost marks, then high-weightage chapters you have not touched recently, then everything else. Marks lost is a better signal than difficulty — a hard chapter you are already solving correctly does not need your evening.',
        'The Weak Topics tab builds exactly that queue from your own attempts: it reads your wrong answers, groups them by chapter, and generates a pack with a flashcard deck, revision notes, a 7-day plan and a short booster test for the chapters that actually cost you marks.',
      ],
      bullets: [
        'Lost marks in the last attempt → revise first, same week.',
        'High weightage, last revised more than a week ago → schedule next.',
        'Low weightage and consistently correct → one glance at the formula sheet is enough.',
        'Chapters you have never attempted → read the notes before you touch a drill.',
      ],
    },
    {
      heading: 'How does the mistake notebook work?',
      paragraphs: [
        'Every wrong answer you leave in a PYQ attempt, a CBT mock or a rapid drill is recorded with the chapter it belongs to. The notebook is not a diary you maintain by hand — it is filled by your own attempts, and it closes itself when you answer the same question correctly in a later drill.',
        'That distinction matters after a bad paper. A score of 90 tells you the paper went badly; a notebook with 14 entries, nine of them from two chapters, tells you exactly what to do on Monday morning.',
      ],
    },
    {
      heading: 'Should I revise from notes or from mock tests?',
      paragraphs: [
        'Both, in that order, and never a full paper as revision. Use notes and formula sheets to rebuild recall, then a short drill to prove it — a 3-hour paper once a week for stamina and ranking, short drills on the other days for repair.',
        'The trap is treating a full mock as revision. A three-hour paper tells you your rank; it does not fix the two chapters that cost you marks, and the analysis that follows it is usually abandoned for lack of time.',
      ],
    },
    {
      heading: 'How is Revise different from the Study Hub and the PYQ Explorer?',
      paragraphs: [
        'Study Hub is where you learn a chapter for the first time — lectures, NCERT-aligned notes and concept maps. PYQ Explorer is where you practise original exam questions by chapter and year. Revise is what you do after both: it works only on the subset you have already got wrong.',
      ],
    },
    {
      heading: 'What does a revision loop look like in practice?',
      paragraphs: [
        'A NEET aspirant finishes a full-length CBT paper on Sunday and loses 28 marks across eight questions, five of them from Ray Optics and two from Coordination Compounds. On Monday the Weak Topics pack has already grouped those seven questions into two chapters and generated a booster set.',
        'She spends twelve minutes on the Ray Optics formula sheet, writes out the three sign conventions she keeps mixing up, and runs a five-minute drill. Four of five come back right; the fifth goes back into the notebook with a note. Tuesday returns the same chapter with a longer gap, plus Coordination Compounds. By Thursday both chapters are closed, and nothing else in the syllabus was re-read to get there.',
        'This is the whole design: the unit of revision is the mistake, not the chapter, and the unit of time is fifteen minutes, not an evening.',
      ],
    },
  ],
  stepsHeading: 'How to run a 15-minute revision loop',
  steps: [
    {
      name: 'Open the mistake notebook',
      text: 'Start from your own wrong answers in Revise › Mistake Notebook. If it is empty, run a short drill first so there is something real to work from.',
    },
    {
      name: 'Pick one chapter',
      text: 'Choose the chapter with the most entries, or the highest weightage if the counts are close. One chapter per session.',
    },
    {
      name: 'Read the formula sheet, then close it',
      text: 'Write out the formulas from memory. Anything you could not write is today’s revision item.',
    },
    {
      name: 'Skim the short notes for traps',
      text: 'Focus on exceptions, sign conventions and the assertion-reason style points that cost marks.',
    },
    {
      name: 'Run the 5-minute rapid drill and close entries',
      text: 'Answer a short mixed set from that chapter. Correct answers close notebook entries; wrong ones stay and come back with a longer gap.',
    },
  ],
  comparison: {
    heading: 'Revision methods compared',
    intro:
      'Four ways students revise a chapter, and what each one is actually for. The point is not that one is best — it is that re-reading and full papers are the two most common and the two least efficient use of a weekday evening.',
    columns: ['', 'Revise (formula sheet + drill)', 'Re-reading the chapter', 'Re-attempting a full paper', 'Watching a one-shot lecture'],
    rows: [
      {
        label: 'Best for',
        cells: [
          'Fixing specific chapters you lost marks in',
          'First exposure to a new chapter',
          'Rank, stamina and time management',
          'Building a first mental model',
        ],
      },
      {
        label: 'Time cost',
        cells: ['10–15 minutes per chapter', '45–90 minutes per chapter', '3 hours', '2–6 hours'],
      },
      {
        label: 'What it fixes',
        cells: [
          'Recall gaps and repeated mistakes, tracked to the chapter',
          'Nothing measurable — no attempt, no diagnosis',
          'Endurance and exam temperament',
          'Concept understanding, not recall under time pressure',
        ],
      },
      {
        label: 'When to use it',
        cells: [
          'Every weekday, on the chapters your last attempt flagged',
          'Once, when the chapter is new',
          'Once a week during the final two months',
          'Before you attempt questions at all',
        ],
      },
      {
        label: 'What you get afterwards',
        cells: [
          'A shorter mistake notebook and a scheduled next review',
          'A sense of familiarity that fades by the exam',
          'A rank and a long analysis most students never finish',
          'Notes, if you made them',
        ],
      },
    ],
    note:
      'Rule of thumb: one full paper a week, one chapter of Revise a day, and lectures only for chapters you have not studied yet.',
  },
  faqs: [
    {
      q: 'How long should one revision session be?',
      a: 'Fifteen to twenty-five minutes per chapter. Past that, attention drops and revision quietly turns into re-reading. Two short sessions on different days beat one long session for the same chapter.',
    },
    {
      q: 'What is the fastest way to revise Physics formulas?',
      a: 'Write them out from memory rather than reading them. Open the chapter formula sheet, close it, and reproduce it on paper — the formulas you cannot write are the only ones worth revising.',
    },
    {
      q: 'How many times should I revise a chapter before the exam?',
      a: 'Three to five retrieval passes with growing gaps — roughly day 1, day 3, day 7 and once in the final week. The scheduler extends the gap each time you answer correctly and resets it when you do not.',
    },
    {
      q: 'Is the revision content NCERT-aligned?',
      a: 'Yes. The bundled library covers 39 NCERT-aligned chapter records across Physics, Chemistry, Mathematics and Biology, each with a formula sheet, short notes, common traps and exam strategy.',
    },
    {
      q: 'Can I revise on my phone?',
      a: 'Yes. School-Connect is a responsive web app and installs as a PWA from the browser, so revision decks and formula sheets work on a phone without an app store.',
    },
    {
      q: 'Do parents or teachers see revision progress?',
      a: 'They see their own portal rather than the student’s revision screen: parents get the Parent Mirror dashboard with weak-topic and report views, and teachers track batch-level performance and doubts from the teacher portal.',
    },
  ],
  internalLinks: [
    { href: '/?view=pyq', label: 'PYQ Explorer', note: 'Practise previous-year questions by chapter, year and exam.' },
    { href: '/?view=test-series', label: 'CBT mock tests', note: 'NTA-standard timed papers with a full analysis afterwards.' },
    { href: '/?view=mind-maps', label: 'Mind Map & Flashcards', note: 'Spaced-repetition decks generated from the same chapter records.' },
    { href: '/?view=study', label: 'Study Hub', note: 'Learn a chapter first — lectures, NCERT notes and concept maps.' },
    { href: '/?view=syllabus', label: 'Syllabus tracker', note: 'See which chapters are done, in progress or not started.' },
  ],
  externalLinks: [
    { href: 'https://www.nta.ac.in/', label: 'National Testing Agency', note: 'Official conducting body for JEE Main, NEET UG and CUET UG — syllabus and exam pattern.' },
    { href: 'https://ncert.nic.in/', label: 'NCERT', note: 'Source textbooks the chapter notes and formula sheets are aligned to.' },
    { href: 'https://www.cbse.gov.in/', label: 'CBSE', note: 'Board syllabus, sample papers and marking scheme for Classes 10 and 12.' },
    {
      href: 'https://doi.org/10.1111/j.1467-9280.2006.01693.x',
      label: 'Roediger & Karpicke (2006) — test-enhanced learning',
      note: 'Psychological Science 17(3), 249–255: the testing effect behind drill-first revision.',
    },
    {
      href: 'https://doi.org/10.1037/0033-2909.132.3.354',
      label: 'Cepeda et al. (2006) — distributed practice',
      note: 'Psychological Bulletin 132(3), 354–380: why spaced review beats massed study.',
    },
  ],
  dateModified: CONTENT_REVIEWED_ON,
  ogImage: `${SITE}/og/og-revise.png`,
  ogImageAlt:
    'School-Connect Revise — chapter formula sheets, short notes, mistake notebook and 5-minute PYQ drills for JEE, NEET and CBSE.',
};

/* ---------------------------------------------------------------- dashboard */

const DASHBOARD: PublicLandingContent = {
  url: `${SITE}/?view=dashboard`,
  title: 'Student Prep Dashboard for JEE & NEET | School-Connect',
  description:
    'See syllabus coverage, mock accuracy, pace and your weakest chapters in one view — with one clear next action. For JEE, NEET, CUET and CBSE preparation.',
  keywords: [
    'student dashboard',
    'JEE preparation tracker',
    'NEET progress dashboard',
    'syllabus tracker',
    'mock test analysis',
    'exam readiness',
    'weak chapter analysis',
  ],
  eyebrow: 'Dashboard',
  h1: 'Student Dashboard: Syllabus Coverage, Mock Accuracy and Weak Chapters in One View',
  summary:
    'Bottom line: the dashboard answers “what should I study today?” from your own attempts, not from a rank predictor. It shows how much of your exam’s question bank you have covered, your accuracy on the latest answer to each question, your pace in seconds per question, and the chapters sitting below 60% — then hands you one next action.',
  definition:
    'A preparation dashboard is the screen that turns practice data into a decision. School-Connect computes it only from attempts you have actually made: coverage is measured against the question bank available for your exam, accuracy is the latest verdict per question, and no predicted percentile, rank or “readiness score” is ever manufactured.',
  audience:
    'Who it is for: Class 10–12 students and dropper-batch aspirants preparing for JEE Main, JEE Advanced, NEET UG, CUET UG, WBJEE and CBSE Boards; parents who read the same numbers in a read-only Parent Mirror; and teachers tracking a whole batch from the teacher portal.',
  useCases: [
    'The two-minute morning check: today’s goals, the streak, and what is due for revision.',
    'The weekly review: coverage and accuracy over the last 7, 30 or 90 days.',
    'Right after a mock: which chapters dropped, and what to attempt next.',
    'Deciding between more PYQs and another timed paper.',
    'A parent check-in that shows progress without hovering over the student.',
  ],
  sections: [
    {
      heading: 'What does the student dashboard show?',
      paragraphs: [
        'One screen, five things: how much of your exam’s question bank you have attempted (coverage), how many of those you got right on the latest attempt (accuracy), how long you take per question (pace), how far your syllabus tracker has progressed, and which chapters are currently weakest.',
      ],
      bullets: [
        'Coverage and accuracy for the last 7, 30 or 90 days — the window is yours to change.',
        'Your weakest chapters, ordered by accuracy, with the five worst surfaced first.',
        'Pace in seconds per question, measured inside timed tests only.',
        'Syllabus progress chapter by chapter, and today’s preparation goals.',
        'A single next action, derived from the weakest chapter rather than from a generic plan.',
      ],
    },
    {
      heading: 'How do I know what to study today?',
      paragraphs: [
        'Start from the weakest chapter, not from page one. The dashboard ranks your chapters by accuracy and names the one below 60% first; the next action it suggests points at that chapter’s practice set or a timed paper, whichever the data supports.',
        'If you have not attempted anything yet, the honest answer is a baseline: take one timed test so coverage, accuracy and pace have something to measure. Every number on the screen comes from an attempt you made — an empty dashboard is empty on purpose rather than filled with guesses.',
      ],
    },
    {
      heading: 'What is exam readiness, and how is it measured?',
      paragraphs: [
        'Readiness here is a description of your own practice, not a prediction. Coverage is the share of questions in your exam’s available bank that you have attempted; accuracy counts your latest answer to each question, so a question you later solved again counts as solved.',
        'Both are computed over a window you choose — 7, 30 or 90 days — because a number that mixes this week with last year tells you nothing about what to do this evening.',
      ],
    },
    {
      heading: 'Why is there no predicted rank or percentile?',
      paragraphs: [
        'Because a rank you cannot verify is worse than no rank at all. Coaching portals and exam calculators will happily project a JEE percentile or a NEET score from a handful of mock scores; those projections are not measured, they are modelled, and a student who trusts one will plan around a number that was never real.',
        'School-Connect deliberately reports only what your attempts can prove — coverage, accuracy, pace and weak chapters — and shows a dash where a number does not exist yet. That is why the dashboard never invents a “readiness score”.',
      ],
    },
    {
      heading: 'How is this different from a marksheet or a coaching report?',
      paragraphs: [
        'A marksheet tells you what happened once. A coaching report tells you where you stood in a batch last month. The dashboard tells you what to do tonight, and it updates itself every time you attempt something.',
      ],
    },
    {
      heading: 'Who else can see this data?',
      paragraphs: [
        'Parents and teachers get their own portals rather than your screen. A parent sees a read-only Parent Mirror with reports, weak topics and goals; a teacher sees batch-level performance and the doubt queue. Neither can post to your dashboard or edit your attempts.',
      ],
    },
  ],
  stepsHeading: 'How to run a 10-minute weekly review',
  steps: [
    {
      name: 'Set the window to the last 7 days',
      text: 'Weekly beats cumulative: you are looking for what moved this week, not an all-time average that hides it.',
    },
    {
      name: 'Read coverage first, accuracy second',
      text: 'Low coverage means you have not seen enough questions yet — attempt more before you worry about accuracy.',
    },
    {
      name: 'Open the weakest chapter on the list',
      text: 'Chapters below 60% accuracy come first. That is the chapter to revise, and it is the one the next action points at.',
    },
    {
      name: 'Check pace against the real exam',
      text: 'Seconds per question decides whether you finish the paper. If pace is slow, the fix is timed practice, not more reading.',
    },
    {
      name: 'Write tomorrow’s goal before you close the tab',
      text: 'One chapter and one drill. The dashboard tracks the streak, so a small daily target beats a plan you revisit next Sunday.',
    },
  ],
  comparison: {
    heading: 'Progress tracking compared',
    intro:
      'Four ways students track preparation. Only one of them updates itself and tells you what to do next.',
    columns: ['', 'School-Connect dashboard', 'Marksheet / score report', 'Coaching portal report', 'Your own spreadsheet'],
    rows: [
      {
        label: 'What it measures',
        cells: [
          'Coverage, accuracy, pace, weak chapters',
          'One exam, one score',
          'Batch rank on their test series',
          'Whatever you remembered to log',
        ],
      },
      {
        label: 'How current',
        cells: ['Updates on every attempt', 'Weeks to months later', 'Per test cycle', 'Manual — decays fast'],
      },
      {
        label: 'Next action',
        cells: ['Names the chapter and the drill', 'None', 'Usually a generic study plan', 'None'],
      },
      {
        label: 'Predicted rank',
        cells: ['Never — not measured, so not shown', 'Final rank only', 'Often projected', 'Whatever formula you typed'],
      },
      {
        label: 'Who can see it',
        cells: ['You, plus parent and teacher portals', 'You', 'The institute', 'You'],
      },
    ],
    note:
      'The useful question is not “how am I doing?” but “what do I attempt tonight?” — only the first column answers it.',
  },
  faqs: [
    {
      q: 'What should I check on the dashboard every day?',
      a: 'Three things: today’s preparation goals, the chapters due for spaced revision, and your current streak. The deeper review — coverage, accuracy and pace — is worth ten minutes once a week, not every morning.',
    },
    {
      q: 'How accurate is the readiness number?',
      a: 'It is as accurate as your attempts. Coverage is the share of your exam’s available question bank you have attempted, and accuracy counts your latest answer to each question. Neither is a prediction — nothing is estimated on your behalf.',
    },
    {
      q: 'Why did my accuracy change when I did not attempt anything new?',
      a: 'Two reasons: accuracy counts the latest answer to each question, so re-attempting an old question replaces its old verdict; and the 7/30/90-day window moves daily, so attempts fall out of range over time.',
    },
    {
      q: 'Can my parents see my dashboard?',
      a: 'They see their own read-only Parent Mirror — reports, weak topics and goals — not your screen, and they cannot edit your attempts or post to your dashboard.',
    },
    {
      q: 'Does it show a predicted JEE rank or NEET score?',
      a: 'No, deliberately. A projected rank is modelled rather than measured, so School-Connect reports only what your attempts prove: coverage, accuracy, pace and weak chapters.',
    },
    {
      q: 'Which exams does the dashboard cover?',
      a: 'Class 1 to Class 12, including dropper batches: CBSE/ICSE/State Boards, JEE Main, JEE Advanced, NEET UG, CUET UG, WBJEE and NDA/CDS. Coverage is always measured against the question bank for your selected exam.',
    },
  ],
  internalLinks: [
    { href: '/?view=revise', label: 'Revision Hub', note: 'Turn the weak chapters the dashboard names into a 15-minute revision loop.' },
    { href: '/?view=pyq', label: 'PYQ Explorer', note: 'Raise coverage chapter-wise with previous-year questions.' },
    { href: '/?view=test-series', label: 'CBT mock tests', note: 'Timed papers — the only way pace gets measured.' },
    { href: '/?view=analytics', label: 'Study analytics', note: 'Heatmaps and trends behind the same numbers.' },
    { href: '/?view=syllabus', label: 'Syllabus tracker', note: 'Mark chapters done and see what is left.' },
  ],
  externalLinks: [
    { href: 'https://www.nta.ac.in/', label: 'National Testing Agency', note: 'Official JEE Main, NEET UG and CUET UG pattern and marking scheme.' },
    { href: 'https://ncert.nic.in/', label: 'NCERT', note: 'The textbooks the syllabus tracker is aligned to.' },
    { href: 'https://www.cbse.gov.in/', label: 'CBSE', note: 'Board syllabus and sample papers for Classes 10 and 12.' },
    {
      href: 'https://doi.org/10.1111/j.1467-9280.2006.01693.x',
      label: 'Roediger & Karpicke (2006) — test-enhanced learning',
      note: 'Why accuracy measured by attempting beats self-assessed confidence.',
    },
  ],
  dateModified: CONTENT_REVIEWED_ON,
  ogImage: `${SITE}/og/og-dashboard.png`,
  ogImageAlt:
    'School-Connect student dashboard — syllabus coverage, mock accuracy, pace and weak chapters for JEE, NEET and CBSE.',
};

/* --------------------------------------------------------------------- pyq */

const PYQ: PublicLandingContent = {
  url: `${SITE}/?view=pyq`,
  title: 'JEE & NEET PYQ Bank | Previous Year Questions by Chapter',
  description:
    'Practise real previous-year questions for JEE Main, NEET and CBSE, filtered by chapter, year and difficulty, with every wrong answer saved to your mistake notebook.',
  keywords: ['JEE Main previous year questions', 'NEET PYQ', 'chapter-wise PYQ', 'NCERT question bank', 'CBSE previous papers'],
  eyebrow: 'PYQ Explorer',
  h1: 'Previous-Year Question Bank: Chapter-Wise PYQs for JEE Main, NEET and CBSE',
  summary:
    'Bottom line: the PYQ Explorer is a chapter-wise bank of real exam questions rather than a random quiz. Filter by chapter, year and difficulty, attempt against a timer, and every wrong answer is filed to the chapter it belongs to so Revise can bring it back.',
  definition:
    'A PYQ (previous-year question) is a question that appeared in an actual JEE Main, NEET UG or CBSE board paper. Practising them chapter-wise tells you the exact phrasing, weightage and trick patterns an examiner repeats.',
  audience:
    'Who it is for: Class 10–12 students and droppers who have finished a chapter and want to test it against real exam questions, and teachers building chapter-wise worksheets from a bank instead of typing them out.',
  useCases: [
    'Finish a chapter in the Study Hub → attempt its PYQs the same day.',
    'Check whether a chapter is genuinely exam-ready before moving on.',
    'Build a timed, chapter-wise worksheet for a batch.',
    'Find the repeated question patterns in a high-weightage chapter.',
  ],
  sections: [
    {
      heading: 'Why practise previous-year questions instead of mock questions?',
      paragraphs: [
        'PYQs are the closest thing to a preview of the paper. Coaching material is written to teach; an actual exam question is written to discriminate, and it repeats its own phrasing, traps and favourite sub-topics across years.',
        'Chapter-wise practice is what makes them useful. A mixed 90-question set tells you your score; the same 90 questions grouped by chapter tell you which three chapters to open tonight.',
      ],
    },
    {
      heading: 'How should I use a PYQ bank during preparation?',
      paragraphs: [
        'Attempt a chapter’s PYQs the day you finish it, then return to the wrong ones after three days. Do not use PYQs to learn a chapter — you will memorise the answers instead of the method, and the chapter will feel easier than it is.',
      ],
      bullets: [
        'First pass: chapter-wise, untimed, immediately after studying it.',
        'Second pass: the same set timed, three to seven days later.',
        'Third pass: only the questions you got wrong, from the mistake notebook.',
        'Final month: full papers, so the mix and the stamina are realistic.',
      ],
    },
    {
      heading: 'What happens to the questions I get wrong?',
      paragraphs: [
        'Each wrong answer is recorded against its chapter and appears in Revise › Mistake Notebook. From there it becomes a flashcard, a short drill or a booster test — so the bank is not a score you look at once, it is the input to your revision queue.',
      ],
    },
  ],
  comparison: {
    heading: 'PYQ practice vs coaching modules vs full mocks',
    intro: 'All three belong in a preparation week, but they do different jobs.',
    columns: ['', 'Chapter-wise PYQs', 'Coaching module questions', 'Full-length mocks'],
    rows: [
      { label: 'Best for', cells: ['Matching real exam phrasing', 'Drilling a method you just learned', 'Stamina, rank and time management'] },
      { label: 'Time cost', cells: ['20–40 minutes per chapter', '30–60 minutes', '3 hours plus analysis'] },
      { label: 'When to use it', cells: ['After finishing a chapter', 'While learning a chapter', 'Weekly, in the last two months'] },
      { label: 'What it fixes', cells: ['Exam-pattern familiarity', 'Method fluency', 'Endurance and strategy'] },
    ],
    note: 'A sustainable week: module questions while learning, chapter-wise PYQs after each chapter, one full mock on the weekend.',
  },
  faqs: [
    { q: 'Are these questions from actual exam papers?', a: 'Yes — the bank holds previous-year questions from JEE Main, NEET UG and CBSE papers, organised by subject, chapter and year.' },
    { q: 'Can I attempt PYQs without finishing the whole syllabus?', a: 'Yes, and you should. Filtering by chapter means you can attempt everything from the chapters you have studied while the rest of the syllabus is still open.' },
    { q: 'How many times should I redo a PYQ set?', a: 'Three passes: untimed after studying, timed a few days later, and then only the wrong ones from the mistake notebook.' },
    { q: 'Is there an explanation for every answer?', a: 'Every question carries an answer and an explanation, and you can ask Connect AI to explain a solution step by step in the same screen.' },
  ],
  internalLinks: [
    { href: '/?view=revise', label: 'Revision Hub', note: 'Where your wrong PYQs turn into a revision queue.' },
    { href: '/?view=test-series', label: 'CBT mock tests', note: 'Timed NTA-standard papers once you have the chapters covered.' },
    { href: '/?view=syllabus', label: 'Syllabus tracker', note: 'Mark chapters done and see what is left.' },
    { href: '/?view=study', label: 'Study Hub', note: 'Learn the chapter before you attempt its PYQs.' },
  ],
  externalLinks: [
    { href: 'https://www.nta.ac.in/', label: 'National Testing Agency', note: 'Official JEE Main, NEET UG and CUET UG notifications and syllabus.' },
    { href: 'https://ncert.nic.in/', label: 'NCERT', note: 'The textbooks that board and competitive questions are built on.' },
  ],
  dateModified: CONTENT_REVIEWED_ON,
};

/* -------------------------------------------------------------- test-series */

const TEST_SERIES: PublicLandingContent = {
  url: `${SITE}/?view=test-series`,
  title: 'NTA-Standard CBT Mock Tests | JEE Main & NEET Test Series',
  description:
    'Attempt NTA-standard CBT mock tests for JEE Main and NEET with a real exam interface, sectional timing and a chapter-level analysis that feeds your revision queue.',
  keywords: ['CBT mock test', 'JEE Main test series', 'NEET mock test', 'NTA exam interface', 'online test series'],
  eyebrow: 'Test Series',
  h1: 'CBT Mock Test Series: NTA-Standard Full Papers for JEE Main, NEET and Boards',
  summary:
    'Bottom line: these are full-length papers in an NTA-style computer-based-test interface — same navigation, same timer and marking scheme — and the analysis after the paper is chapter-level, so the three hours end with a revision list rather than just a rank.',
  definition:
    'A CBT (computer-based test) is the on-screen exam format used by JEE Main, NEET UG and CUET UG: questions on screen, an on-screen timer, and a palette for marking questions for review before you submit.',
  audience:
    'Who it is for: Class 11–12 students and droppers in the last three to six months before the exam, and coaching institutes that need to run timed papers for a batch and read the results per student.',
  useCases: [
    'One timed paper a week to build stamina and a submit strategy.',
    'Practise the actual interface before exam day so nothing is new.',
    'Identify the marking-scheme cost of your guesses.',
    'Run a batch-wide paper and compare chapter-level performance.',
  ],
  sections: [
    {
      heading: 'What does an NTA-standard mock test include?',
      paragraphs: [
        'A full paper on the same pattern as the real exam: section-wise questions, an on-screen countdown, a question palette that marks attempted, unattempted and marked-for-review items, and negative marking applied exactly as the exam applies it.',
        'The interface matters more than it sounds. Students lose marks in the first real CBT to navigation and time-checking habits, not to syllabus gaps — practising the interface makes exam day the fifth time you have done this, not the first.',
      ],
    },
    {
      heading: 'How many mock tests should I attempt?',
      paragraphs: [
        'One full paper a week is enough for most of the year, rising to two or three a week in the final six weeks. More than that and the analysis stops happening, and the analysis is the part that improves the score.',
      ],
      bullets: [
        'More than six months out: one paper a fortnight, chapter-wise practice in between.',
        'Three to six months out: one paper a week, with the analysis finished the next day.',
        'Final six weeks: two to three papers a week, at the same time of day as the real exam.',
      ],
    },
    {
      heading: 'What should I do after a mock test?',
      paragraphs: [
        'Do not stop at the score. Open the analysis, list the chapters where you lost marks, and convert them into revision tasks the same day — the result screen hands your weak chapters straight to the Revision Hub, which builds a deck, notes, a 7-day plan and a booster test from them.',
        'The most common mistake is attempting three papers a week and analysing none. Attempting builds stamina; analysing is what moves the score.',
      ],
    },
  ],
  comparison: {
    heading: 'Mock papers vs chapter tests vs revision drills',
    intro: 'Three lengths of test, three different jobs. Using one for the others is where most preparation time is wasted.',
    columns: ['', 'Full CBT mock', 'Chapter test', '5-minute revision drill'],
    rows: [
      { label: 'Length', cells: ['3 hours', '30–45 minutes', '5 minutes'] },
      { label: 'Best for', cells: ['Stamina, rank and strategy', 'Checking one chapter is ready', 'Daily recall repair'] },
      { label: 'How often', cells: ['Weekly, two or three in the last six weeks', 'After finishing each chapter', 'Every weekday'] },
      { label: 'What it tells you', cells: ['Where you stand against the paper', 'Whether one chapter is exam-ready', 'Whether yesterday’s fix held'] },
    ],
    note: 'Full papers measure you; chapter tests and drills improve you. You need both, and only one of them needs three hours.',
  },
  faqs: [
    { q: 'Is the interface the same as the real NTA exam?', a: 'It follows the NTA pattern — sections, on-screen timer, question palette with marked-for-review states, and the same negative-marking rule.' },
    { q: 'Can I pause and resume a mock test?', a: 'A full paper runs against a single countdown, the way the real exam does. Shorter chapter tests and drills can be attempted whenever you have a few minutes.' },
    { q: 'Do I get an analysis after every paper?', a: 'Yes: score, accuracy, time per section and a chapter-level breakdown of what you lost marks on, which you can hand straight to the Revision Hub.' },
    { q: 'Can institutes run these tests for a batch?', a: 'Yes. Institutions get their own portal to schedule papers for batches and read performance per student and per chapter.' },
  ],
  internalLinks: [
    { href: '/?view=revise', label: 'Revision Hub', note: 'Turn the chapters you lost marks in into a revision plan.' },
    { href: '/?view=pyq', label: 'PYQ Explorer', note: 'Practise the real questions from those chapters.' },
    { href: '/?view=history', label: 'Test history', note: 'Every attempt and its analysis, in one list.' },
    { href: '/?view=institutes', label: 'Institute directory', note: 'Find a coaching institute running batch test series near you.' },
  ],
  externalLinks: [
    { href: 'https://www.nta.ac.in/', label: 'National Testing Agency', note: 'Official exam pattern, marking scheme and notifications.' },
    { href: 'https://www.cbse.gov.in/', label: 'CBSE', note: 'Board sample papers and marking schemes.' },
  ],
  dateModified: CONTENT_REVIEWED_ON,
};

/* ----------------------------------------------------------------- default */

const DEFAULT: PublicLandingContent = {
  url: `${SITE}/`,
  title: 'School-Connect | CBT Mocks & PYQ Bank for JEE, NEET',
  description:
    'One workspace for JEE, NEET, CUET and CBSE prep: NTA-standard CBT mocks, a chapter-wise PYQ bank, AI revision decks and separate student, parent and teacher portals.',
  keywords: [
    'JEE preparation platform',
    'NEET preparation app',
    'CBT mock test',
    'previous year questions',
    'AI study planner',
    'syllabus tracker',
  ],
  eyebrow: 'School-Connect',
  h1: 'School-Connect: One CBT, PYQ and AI Revision Workspace for JEE, NEET and CBSE',
  summary:
    'Bottom line: School-Connect puts the four things that actually move an exam score in one place — a chapter-wise previous-year question bank, NTA-standard CBT mock papers, a revision engine driven by your own mistakes, and separate portals for students, parents, teachers and institutes.',
  definition:
    'School-Connect is an exam-preparation platform for Indian competitive and board exams. Students attempt questions and timed papers, the platform records every mistake by chapter, and the revision tools bring those chapters back on a spaced schedule until they are answered correctly.',
  audience:
    'Who it is for: Class 1–12 students and dropper-batch aspirants preparing for JEE Main, JEE Advanced, NEET UG, CUET UG, NDA/CDS and CBSE Boards; parents who want a read-only view of progress; teachers who need batch-level performance; and coaching institutes running their own batches.',
  useCases: [
    'Daily: fifteen minutes of revision on the chapters you got wrong yesterday.',
    'Weekly: one timed CBT paper, with the chapter-level analysis finished the next day.',
    'Per chapter: study the notes, attempt its PYQs, close the mistakes.',
    'Institute: schedule papers for batches and review performance per student.',
  ],
  sections: [
    {
      heading: 'What does School-Connect actually do?',
      paragraphs: [
        'It closes the loop between practice and revision. Most preparation tools stop at the score: you attempt a test, you get a rank, and the analysis that would tell you what to do next is a chart you never open again.',
        'Here, every wrong answer is stored against the chapter it came from. That single record drives the revision queue, the flashcard decks, the booster tests and the weak-topic view a parent or teacher sees — so the work you do after a paper is decided by the paper, not by guesswork.',
      ],
    },
    {
      heading: 'How is this different from a test-series app or a notes app?',
      paragraphs: [
        'A test-series app measures you and a notes app teaches you; the gap between them is where preparation is won or lost. School-Connect is built for that gap: it takes the output of the test (your mistakes) and turns it into the input of the next study session.',
        'It also covers the whole cast rather than only the student. Parents get a read-only mirror of progress, teachers get batch-level performance and a doubt queue, and institutes can run their own batches on the same engine.',
      ],
    },
    {
      heading: 'Which exams and boards are covered?',
      paragraphs: [
        'JEE Main, JEE Advanced, NEET UG, CUET UG, NDA/CDS and CBSE Boards from Class 1 to Class 12, including dropper batches. The bundled study library covers 39 NCERT-aligned chapter records across Physics, Chemistry, Mathematics and Biology, with 304 curated formulas.',
      ],
    },
    {
      heading: 'How do I start?',
      paragraphs: [
        'Create an account with Google, an email address or a mobile number, pick your role and target exam, and the workspace is scoped to that exam — chapters, syllabus, question banks and test series. There is no separate onboarding call and no institution required to get started.',
      ],
    },
  ],
  comparison: {
    heading: 'Who gets which portal',
    intro: 'Four roles share one platform, each with its own screen on the same data.',
    columns: ['', 'Student', 'Parent', 'Teacher / Institute'],
    rows: [
      { label: 'Sees', cells: ['Their own attempts, revision queue and planner', 'A read-only mirror of their child’s progress', 'Batch-level performance and the doubt queue'] },
      { label: 'Can do', cells: ['Attempt tests, revise, track syllabus, ask AI', 'Track reports, weak topics and goals', 'Create questions and tests, run batches, answer doubts'] },
      { label: 'Best for', cells: ['Daily preparation', 'Support without micromanaging', 'Teaching and batch management'] },
    ],
    note: 'Roles are separate portals on the same account system — signing in as a parent never exposes a teacher screen.',
  },
  faqs: [
    { q: 'Is School-Connect only for JEE and NEET?', a: 'No. It also covers CUET UG, NDA/CDS and CBSE Boards from Class 1 to Class 12, plus dropper batches.' },
    { q: 'Do I need to join a coaching institute to use it?', a: 'No. Independent learners get the full student workspace — question bank, test series, revision engine and syllabus tracker — on their own account.' },
    { q: 'Is there an AI tutor?', a: 'Yes. Connect AI explains solutions step by step, generates formula sheets, notes, flashcards and practice sets, and answers doubts inside the chapter you are reading. It runs on our own servers, so a slow phone gets the same answer as a laptop.' },
    { q: 'Can parents see what their child is doing?', a: 'Parents get a read-only Parent Mirror with reports, weak topics and goals — progress, not a live feed of every click.' },
    { q: 'Does it work on a phone?', a: 'Yes. It is a responsive web app that installs as a PWA from the browser, so it works on a phone without an app store.' },
  ],
  internalLinks: [
    { href: '/?view=revise', label: 'Revision Hub', note: 'Formula sheets, short notes, mistake notebook and rapid drills.' },
    { href: '/?view=pyq', label: 'PYQ Explorer', note: 'Chapter-wise previous-year questions for JEE Main, NEET and CBSE.' },
    { href: '/?view=test-series', label: 'CBT mock tests', note: 'NTA-standard full papers with chapter-level analysis.' },
    { href: '/?view=institutes', label: 'Institute directory', note: 'Browse verified coaching institutes and schools.' },
    { href: '/?view=privacy', label: 'Privacy Policy', note: 'What data is stored and how it is used.' },
    { href: '/?view=tos', label: 'Terms and Conditions', note: 'The rules for using School-Connect, in plain language.' },
    { href: '/?view=contact', label: 'Contact and Support', note: 'One support email, and what to write for each kind of issue.' },
    { href: '/?view=refund', label: 'Refund and Cancellation Policy', note: 'When a Book Store purchase can and cannot be refunded.' },
  ],
  externalLinks: [
    { href: 'https://www.nta.ac.in/', label: 'National Testing Agency', note: 'Official JEE Main, NEET UG and CUET UG information.' },
    { href: 'https://ncert.nic.in/', label: 'NCERT', note: 'Source textbooks for the bundled chapter library.' },
    { href: 'https://www.cbse.gov.in/', label: 'CBSE', note: 'Board syllabus, sample papers and marking schemes.' },
  ],
  dateModified: CONTENT_REVIEWED_ON,
};

/* ------------------------------------------------------------------- lookup */

const BY_VIEW: Record<string, PublicLandingContent> = {
  dashboard: DASHBOARD,
  revise: REVISE,
  pyq: PYQ,
  'test-series': TEST_SERIES,
};

/**
 * The landing copy for a `?view=` deep link.
 *
 * Views with their own public screen (`institutes`, `tos`, `privacy`, …) are
 * not listed here — they render their own content and must not get a second,
 * competing block appended under the sign-in card.
 */
export function landingForView(view: string | undefined | null): PublicLandingContent {
  if (!view) return DEFAULT;
  return BY_VIEW[view] || DEFAULT;
}

export const PUBLIC_LANDINGS = { DASHBOARD, REVISE, PYQ, TEST_SERIES, DEFAULT };
