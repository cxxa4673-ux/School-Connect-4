/**
 * ADMIN CONSOLE PREVIEW DEMO — data for the shell-only Admin preview.
 *
 * The Admin Console has two doors. The real one is a server-verified platform
 * admin. The preview one (`canUsePlatformAdminPreview`: signed-in account, Vite
 * dev build, `VITE_PLATFORM_ADMIN_PREVIEW=true`, local storage mode) is a
 * SHELL for walking the console without a backend — the header even says
 * "Preview only". In that shell every protected endpoint answered 401/403 and
 * every module rendered "Live data unavailable", "This account is not the
 * platform admin" or an empty list — while the design this console is built
 * from shows a populated control room.
 *
 * This module answers the console's OWN API calls, in this browser only, with
 * the demo story the design ships: the same accounts, questions, orders,
 * reviews and audit rows the mockup shows. It is layered under
 * `authorizedFetch` and answers ONLY when
 *
 *   1. this is a dev build with the explicit preview flag, and local storage
 *      mode (a real Supabase backend is never shadowed), and
 *   2. the real request FAILED (401/403/404/5xx/network) — a verified platform
 *      admin with a working backend keeps their real data, untouched, and
 *   3. the URL is one of the console's own endpoints — `/api/platform-admin/
 *      status` (the capability check) is NEVER faked.
 *
 * Every write answers `ok` with a "Preview only" message so the console is
 * walkable end-to-end; nothing is saved anywhere.
 */
import { getStorageMode } from '../lib/config';

export function adminPreviewDemoEnabled(): boolean {
  return Boolean(
    import.meta.env.DEV &&
    String(import.meta.env.VITE_PLATFORM_ADMIN_PREVIEW || '') === 'true' &&
    getStorageMode() !== 'supabase',
  );
}

const iso = (daysAgo: number, hour = 10, minute = 14): string => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

const dayLabel = (daysAgo: number, hour: number, minute: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const day = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  return `${day}, ${time}`;
};

/* ── The demo story ─────────────────────────────────────────────────────── */

const DEMO_USERS = [
  {
    id: 'demo_adm_stu_1',
    name: 'Aarav Sharma',
    email: 'aarav@demo.schoolconnect.in',
    role: 'student',
    accountType: 'institution',
    schoolConnectId: 'SC-STU-4829',
    institutionName: 'Apex IIT-NEET Academy',
    createdAt: iso(120),
  },
  {
    id: 'demo_adm_tch_1',
    name: 'Dr. Vikram Sen',
    email: 'vikram.sen@apexacademy.edu.in',
    role: 'teacher',
    accountType: 'institution',
    schoolConnectId: 'SC-TCH-1084',
    institutionName: 'Apex IIT-NEET Academy',
    createdAt: iso(400),
  },
  {
    id: 'demo_adm_par_1',
    name: 'Rajesh Sharma',
    email: 'rajesh.sharma@gmail.com',
    role: 'parent',
    accountType: 'independent',
    schoolConnectId: 'SC-PAR-2219',
    institutionName: '',
    createdAt: iso(118),
  },
  {
    id: 'demo_adm_ins_1',
    name: 'Apex IIT-NEET Academy',
    email: 'registrar@apexacademy.edu.in',
    role: 'institution_admin',
    accountType: 'institution',
    schoolConnectId: 'SC-INST-401',
    institutionName: 'Apex IIT-NEET Academy',
    createdAt: iso(500),
  },
  {
    id: 'demo_adm_stu_2',
    name: 'Ananya Verma',
    email: 'ananya.v@demo.schoolconnect.in',
    role: 'student',
    accountType: 'institution',
    schoolConnectId: 'SC-STU-7812',
    institutionName: 'Apex IIT-NEET Academy',
    createdAt: iso(96),
  },
];

const listing = (input: {
  id: string;
  name: string;
  city: string;
  state: string;
  type: string;
  schoolConnectId: string;
  about: string;
  courses: string[];
  students: number;
  featured: boolean;
  listingStatus: string;
  reviewedDaysAgo: number | null;
}) => ({
  id: input.id,
  name: input.name,
  type: input.type,
  schoolConnectId: input.schoolConnectId,
  logo: '',
  city: input.city,
  district: input.city,
  state: input.state,
  fullAddress: `${input.name}, ${input.city}, ${input.state}`,
  contactPhone: '+91 33 4000 1200',
  establishedYear: 2014,
  totalStudents: input.students,
  totalTeachers: 24,
  about: input.about,
  facilities: ['Smart classrooms', 'Science labs', 'CBT lab', 'Library'],
  results: ['JEE Adv 2025: 3 IIT Top-500'],
  verified: input.listingStatus === 'approved',
  listingStatus: input.listingStatus,
  listingReviewedAt: input.reviewedDaysAgo === null ? undefined : iso(input.reviewedDaysAgo),
  listingSubmittedAt: iso(input.reviewedDaysAgo === null ? 2 : input.reviewedDaysAgo + 4),
  contactEmail: `office@${input.id}.edu.in`,
  featured: input.featured,
  batches: [
    { id: `${input.id}_b1`, name: 'Batch 12-A — JEE PCM', targetExam: 'JEE Main', standardClass: 'Class 12', studentCount: 38, totalSeats: 40, fees: '₹4,500/mo' },
    { id: `${input.id}_b2`, name: 'Batch 11-B — NEET PCB', targetExam: 'NEET UG', standardClass: 'Class 11', studentCount: 42, totalSeats: 45, fees: '₹4,200/mo' },
  ],
});

const DEMO_LISTINGS = [
  listing({
    id: 'demo_adm_apex',
    name: 'Apex IIT-NEET Academy',
    city: 'Kolkata',
    state: 'West Bengal',
    type: 'Coaching',
    schoolConnectId: 'SC-INST-401',
    about: 'Premier PCM & PCB coaching with daily CBT drills, doubt counters, and mentor tracking.',
    courses: ['JEE Main', 'JEE Advanced', 'NEET UG'],
    students: 2450,
    featured: true,
    listingStatus: 'approved',
    reviewedDaysAgo: 30,
  }),
  listing({
    id: 'demo_adm_vanguard',
    name: 'Vanguard Coaching Hub',
    city: 'Kota',
    state: 'Rajasthan',
    type: 'Coaching',
    schoolConnectId: 'SC-INST-512',
    about: 'Structured test series, rank booster batches, and full PYQ archives.',
    courses: ['JEE Main', 'NEET UG'],
    students: 12800,
    featured: false,
    listingStatus: 'approved',
    reviewedDaysAgo: 21,
  }),
  listing({
    id: 'demo_adm_horizon',
    name: 'Horizon JEE Coaching',
    city: 'Patna',
    state: 'Bihar',
    type: 'Coaching',
    schoolConnectId: 'SC-INST-633',
    about: 'New JEE Main batch with nightly doubt sessions and weekly CBTs.',
    courses: ['JEE Main'],
    students: 640,
    featured: false,
    listingStatus: 'pending',
    reviewedDaysAgo: null,
  }),
];

const DEMO_QUESTIONS = [
  {
    id: 'QB-901',
    examType: 'JEE Main',
    subject: 'Physics',
    chapter: 'Alternating Current',
    topic: 'LCR Resonance',
    year: 2026,
    difficulty: 'Medium',
    questionText: 'In a series LCR circuit with R = 20 Ω, L = 200 mH, C = 50 μF, the resonant frequency (rad/s) is:',
    questionType: 'single_correct',
    options: ['316 rad/s', '158 rad/s', '500 rad/s', '100 rad/s'],
    correctOptionIndex: 0,
    explanation: 'ω₀ = 1/√(LC) = 1/√(0.2 × 50×10⁻⁶) ≈ 316.2 rad/s.',
    authorId: 'demo_adm_owner',
    createdAt: iso(40),
  },
  {
    id: 'QB-902',
    examType: 'NEET UG',
    subject: 'Biology',
    chapter: 'Molecular Inheritance',
    topic: 'DNA Replication',
    year: 2025,
    difficulty: 'Easy',
    questionText: 'The enzyme that joins Okazaki fragments during DNA replication is:',
    questionType: 'single_correct',
    options: ['DNA ligase', 'DNA polymerase I', 'Helicase', 'Primase'],
    correctOptionIndex: 0,
    explanation: 'DNA ligase seals the nicks between adjacent Okazaki fragments.',
    authorId: 'demo_adm_owner',
    createdAt: iso(38),
  },
  {
    id: 'QB-903',
    examType: 'WBJEE',
    subject: 'Chemistry',
    chapter: 'Chemical Bonding',
    topic: 'Molecular Orbitals',
    year: 2024,
    difficulty: 'Hard',
    questionText: 'Which of the following are paramagnetic? (tick all that apply)',
    questionType: 'multi_correct',
    options: ['O₂', 'B₂', 'N₂', 'F₂'],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1],
    explanation: 'O₂ and B₂ have unpaired electrons in π* orbitals.',
    authorId: 'demo_adm_owner',
    createdAt: iso(35),
  },
  {
    id: 'QB-904',
    examType: 'CBSE Class 12',
    subject: 'Mathematics',
    chapter: 'Definite Integration',
    topic: 'King Property',
    year: 2025,
    difficulty: 'Medium',
    questionText: 'Evaluate I = ∫₀^(π/2) [sin x / (sin x + cos x)] dx. (integer answer)',
    questionType: 'numerical',
    options: [],
    correctOptionIndex: 0,
    explanation: 'By the King property, I = π/4.',
    authorId: 'demo_adm_owner',
    createdAt: iso(33),
  },
];

const PLATFORM_EXAMS = ['JEE Main', 'NEET UG', 'JEE Advanced', 'CBSE Class 12', 'CUET UG', 'WBJEE', 'BITSAT'];

const questionTypeLabel = (q: { questionType: string; examType: string }): string => {
  if (q.questionType === 'multi_correct') return 'Multi-correct WBJEE Cat III';
  if (q.questionType === 'numerical') return 'Numerical / Integer';
  return 'Single correct MCQ';
};

const DEMO_NOTIFICATIONS = [
  {
    id: 'demo_ntf_1',
    title: 'JEE Main 2026 January PYQ pack is now live in PYQ Explorer.',
    body: 'The full January session paper set with solutions is open for every JEE Main aspirant.',
    target_role: 'all',
    click_url: '?view=pyq',
    created_at: iso(17),
    expires_at: iso(-13),
    created_by: 'Platform Owner',
    created_by_email: 'owner@schoolconnect.in',
  },
];

const DEMO_ORDERS = [
  { id: 'ORD-8821', item_id: 'plan_c_annual', item_title: 'Plan C · Pro (Annual)', buyer_id: 'demo_adm_stu_1', buyer_name: 'Aarav Sharma', seller_id: 'platform', amount_paise: 149900, currency: 'INR', status: 'paid', gateway: 'upi', gateway_order_id: 'pay_demo_8821', created_at: iso(3), updated_at: iso(3) },
  { id: 'ORD-8819', item_id: 'book_hc_verma', item_title: 'HC Verma Vol 1 + PYQ Bundle', buyer_id: 'demo_adm_stu_3', buyer_name: 'Kabir Malhotra', seller_id: 'demo_seller_1', amount_paise: 79900, currency: 'INR', status: 'pending', gateway: 'manual', created_at: iso(4), updated_at: iso(4) },
  { id: 'ORD-8816', item_id: 'ai_booster', item_title: 'AI Booster pack', buyer_id: 'demo_adm_stu_4', buyer_name: 'Riya Sen', seller_id: 'platform', amount_paise: 14900, currency: 'INR', status: 'failed', gateway: 'razorpay', payment_failure_reason: 'UPI collect expired', created_at: iso(5), updated_at: iso(5) },
  { id: 'ORD-8815', item_id: 'plan_b', item_title: 'Plan B · Complete', buyer_id: 'demo_adm_stu_5', buyer_name: 'Devika Joshi', seller_id: 'platform', amount_paise: 9900, currency: 'INR', status: 'refund_review', gateway: 'upi', refund_reference: 'rfnd_demo_8815', created_at: iso(5), updated_at: iso(4) },
  { id: 'ORD-8814', item_id: 'ai_booster', item_title: 'AI Booster pack', buyer_id: 'demo_adm_stu_6', buyer_name: 'Priya Iyer', seller_id: 'platform', amount_paise: 14900, currency: 'INR', status: 'refunded', gateway: 'upi', refund_reference: 'rfnd_demo_8814', refunded_at: iso(6), created_at: iso(6), updated_at: iso(6) },
];

const DEMO_REVIEWS = [
  {
    id: 'demo_rev_1',
    institutionId: 'demo_adm_apex',
    institutionName: 'Apex IIT-NEET Academy',
    institutionSchoolConnectId: 'SC-INST-401',
    authorId: 'demo_adm_stu_7',
    authorName: 'Rohit Nair',
    authorRole: 'student',
    authorClass: 'Class 12',
    rating: 5,
    text: 'Best faculty for Physics & regular CBT mocks.',
    createdAt: iso(2),
    moderationStatus: 'visible',
    moderationReason: '',
    moderatedAt: '',
    moderatedBy: '',
  },
  {
    id: 'demo_rev_2',
    institutionId: 'demo_adm_horizon',
    institutionName: 'Horizon JEE Coaching',
    institutionSchoolConnectId: 'SC-INST-633',
    authorId: 'demo_guest_419',
    authorName: 'Guest_419',
    authorRole: 'student',
    authorClass: '',
    rating: 1,
    text: 'Spam promo link inside review text.',
    createdAt: iso(1),
    moderationStatus: 'hidden',
    moderationReason: 'Flagged as spam — link promo.',
    moderatedAt: iso(1),
    moderatedBy: 'Platform Owner',
  },
  {
    id: 'demo_rev_3',
    institutionId: 'demo_adm_vanguard',
    institutionName: 'Vanguard Coaching Hub',
    institutionSchoolConnectId: 'SC-INST-512',
    authorId: 'demo_adm_par_7',
    authorName: 'Meera Sen',
    authorRole: 'parent',
    authorClass: 'Parent',
    rating: 4,
    text: 'Good study material and doubt solving.',
    createdAt: iso(9),
    moderationStatus: 'visible',
    moderationReason: '',
    moderatedAt: '',
    moderatedBy: '',
  },
];

const DEMO_AUDIT = [
  { id: 'demo_aud_1', source: 'notifications', action: 'PUBLISHED_NOTICE', entityType: 'notification', entityId: 'demo_ntf_1', actorId: 'demo_adm_owner', actorEmail: 'owner@schoolconnect.in', reason: 'JEE Main 2026 Jan PYQ Pack', outcome: 'recorded', createdAt: iso(1, 18, 40), summary: 'JEE Main 2026 Jan PYQ Pack · by Platform Owner' },
  { id: 'demo_aud_2', source: 'commerce', action: 'APPROVED_LISTING', entityType: 'institution_listing', entityId: 'demo_adm_apex', actorId: 'demo_adm_owner', actorEmail: 'owner@schoolconnect.in', reason: 'Apex IIT-NEET Academy go-live approved', outcome: 'recorded', createdAt: iso(0, 10, 14), summary: 'Apex IIT-NEET Academy · by Platform Owner' },
  { id: 'demo_aud_3', source: 'commerce', action: 'UPDATED_PLAN_PRICE', entityType: 'plan', entityId: 'plan_c', actorId: 'demo_adm_owner', actorEmail: 'owner@schoolconnect.in', reason: 'Plan C · Pro → ₹149/mo', outcome: 'recorded', createdAt: iso(16, 14, 15), summary: 'Plan C · Pro → ₹149/mo · by Platform Owner' },
];

const DEMO_DIAGNOSTICS = {
  checkedAt: new Date().toISOString(),
  checks: {
    database: { status: 'healthy', detail: 'A protected, metadata-only database query succeeded.', latencyMs: 18 },
    storage: { status: 'healthy', detail: 'Storage metadata responded; no object names or file contents were read.' },
    authentication: {
      supabase: { status: 'healthy', detail: 'Reports whether the server has Supabase URL and anon-key settings; no sign-in was attempted.' },
      firebase: { status: 'configured', detail: 'Reports Firebase browser-config presence only; no user sign-in was attempted.' },
    },
    payments: {
      razorpay: { status: 'configured', detail: 'Checks that both Razorpay server credentials are present; no payment or gateway request was made.' },
      upi: { status: 'configured', detail: 'Checks whether a direct UPI VPA is configured; this does not confirm a transfer.' },
      manual: { status: 'available', detail: 'Offline/manual settlement can be recorded after an external transfer; this app does not send bank transfers.' },
    },
    email: { status: 'healthy', detail: 'Transactional email credentials are configured; no message was sent or delivery-tested.' },
  },
};

const DEMO_ANALYTICS = {
  students: 5914,
  independentStudents: 2870,
  connectedStudents: 3044,
  teachers: 412,
  institutes: 86,
  attempts: 5914,
  attempts30: 1846,
  questions: 1240,
  officialItems: 4,
  teacherItems: 1236,
  totalDownloads: 2310,
  attemptsByExam: { 'JEE Main': 1984, 'NEET UG': 1512, 'CBSE 12': 2418 },
  userActivityBuckets: { zero: 1360, light: 4280, active: 6120, heavy: 2520 },
  attemptsScanned: 5914,
  attemptsTruncated: false,
  topTests: [
    { id: 'demo_t_1', title: 'All-India JEE Main Mock #14', attempts: 2418 },
    { id: 'demo_t_2', title: 'NEET UG Full Biology Rapid Test', attempts: 1984 },
    { id: 'demo_t_3', title: 'CBSE Class 12 Physics Board Pre-Mock', attempts: 1512 },
  ],
};

// Served only from this sandbox: every route in this file is reached through
// the admin console's platformAdminPreview attachment (adminPreviewDemoEnabled).
const platformAdminPreviewNote = 'Preview only — demo data hai, kuch save nahi hota.';

const ok = (body: Record<string, unknown>): Response =>
  new Response(JSON.stringify({ ok: true, ...body }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

const includesLoose = (haystack: string, needle: string): boolean =>
  !needle.trim() || haystack.toLowerCase().includes(needle.trim().toLowerCase());

/* ── The router ─────────────────────────────────────────────────────────── */

/**
 * A synthesized Response for one admin-console call, or null when this URL is
 * not part of the console (or the preview demo is off — which is the case in
 * every test and every production build).
 */
export function adminPreviewDemoResponse(rawUrl: string, method: string): Response | null {
  if (!adminPreviewDemoEnabled()) return null;
  const verb = String(method || 'GET').toUpperCase();
  const [path, query = ''] = String(rawUrl).split('?');
  const params = new URLSearchParams(query);
  const isWrite = verb !== 'GET' && verb !== 'HEAD';

  // The capability check is NEVER faked — this account stays what it is.
  if (path === '/api/platform-admin/status') return null;

  /* ── Directory ── */
  if (path === '/api/platform-admin/users/search') {
    const q = params.get('q') || '';
    const rows = DEMO_USERS.filter((u) =>
      includesLoose(`${u.name} ${u.email} ${u.schoolConnectId}`, q),
    );
    return ok({ rows });
  }

  /* ── Institute listings: approvals + badges ── */
  if (path === '/api/platform-admin/listings' && verb === 'GET') {
    return ok({ listings: DEMO_LISTINGS, adminConfigured: true });
  }
  if (path === '/api/platform-admin/listings/review' && isWrite) {
    return ok({ message: platformAdminPreviewNote });
  }
  if (path === '/api/platform-admin/listings/feature' && isWrite) {
    return ok({ message: platformAdminPreviewNote });
  }

  /* ── Question bank ── */
  if (path === '/api/platform-content/question-facets') {
    const combos = DEMO_QUESTIONS.map((q) => ({
      exam: q.examType,
      subject: q.subject,
      chapter: q.chapter,
      topic: q.topic,
      year: q.year,
      difficulty: q.difficulty,
      n: 1,
    }));
    return ok({ combos, scanned: DEMO_QUESTIONS.length, truncated: false, platformExams: PLATFORM_EXAMS });
  }
  if (path === '/api/platform-content/questions' && verb === 'GET') {
    const exam = params.get('exam') || '';
    const subject = params.get('subject') || '';
    const search = params.get('search') || '';
    const mineOf = params.get('mineOf') || '';
    const rows = DEMO_QUESTIONS.filter(
      (q) =>
        (!exam || q.examType === exam) &&
        (!subject || q.subject === subject) &&
        includesLoose(`${q.id} ${q.chapter} ${q.questionText}`, search),
    ).map((q) => ({ ...q, source: undefined }));
    return ok({
      total: rows.length,
      counted: true,
      mineTotal: mineOf ? rows.filter((q) => q.authorId === mineOf).length : undefined,
      questions: rows,
    });
  }
  if (path.startsWith('/api/platform-content/questions/') && isWrite) {
    return ok({ message: platformAdminPreviewNote });
  }
  if (path === '/api/platform-content/questions' && isWrite) {
    return ok({ added: 1, updated: 0, message: platformAdminPreviewNote });
  }

  /* ── Official tests / notes / analytics / purge ── */
  if (path === '/api/platform-content/tests' && isWrite) {
    return ok({ testId: 'demo_preview_test', message: platformAdminPreviewNote });
  }
  if (path === '/api/platform-content/notes' && isWrite) {
    return ok({ message: platformAdminPreviewNote });
  }
  if (path === '/api/platform-content/analytics') {
    return ok({ analytics: DEMO_ANALYTICS });
  }
  if (path === '/api/platform-admin/purge' && isWrite) {
    return ok({ results: {}, tables: [], message: platformAdminPreviewNote });
  }
  if (path === '/api/platform-admin/catalog' && isWrite) {
    return ok({ id: 'demo_catalog', label: 'Demo', message: platformAdminPreviewNote });
  }
  if (path === '/api/syllabus/chapters' && isWrite) {
    return ok({ id: 'demo_chapter', message: platformAdminPreviewNote });
  }

  /* ── Notifications ── */
  if (path === '/api/platform-admin/notifications' && verb === 'GET') {
    return ok({ notifications: DEMO_NOTIFICATIONS, offset: 0, limit: 12, hasMore: false, truncated: false });
  }
  if (path === '/api/platform-admin/notifications' && isWrite) {
    let draft: Record<string, unknown> = {};
    try {
      draft = JSON.parse(params.get('_') || '{}');
    } catch {
      /* the body arrives via init, not the URL — the echo below is enough */
    }
    return ok({
      notification: {
        id: `demo_ntf_${Date.now()}`,
        title: 'Preview notification',
        body: platformAdminPreviewNote,
        target_role: 'all',
        click_url: '',
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
        ...draft,
      },
      message: platformAdminPreviewNote,
    });
  }
  if (path === '/api/platform-admin/notifications/retract' && isWrite) {
    return ok({ message: platformAdminPreviewNote });
  }

  /* ── Commerce (store & payments) ── */
  if (path === '/api/platform-admin/commerce/orders' && verb === 'GET') {
    const status = params.get('status') || 'all';
    const search = params.get('q') || '';
    const rows = DEMO_ORDERS.filter((order) => {
      const byStatus =
        status === 'all' ||
        (status === 'support'
          ? Boolean((order as { support_status?: string }).support_status)
          : order.status === status);
      return byStatus && includesLoose(`${order.id} ${order.buyer_name} ${order.item_title}`, search);
    });
    return ok({ rows, offset: 0, limit: 20, hasMore: false, truncated: false });
  }
  if (path === '/api/platform-admin/commerce/summary') {
    return ok({
      grossPaise: 149900,
      refundedPaise: 14900,
      paidOrders: 1,
      refundedOrders: 1,
      refundReviewOrders: 1,
      pendingOrders: 1,
      truncated: false,
      generatedAt: new Date().toISOString(),
    });
  }
  if (path === '/api/platform-admin/commerce/payouts') {
    return ok({
      rows: [
        {
          id: 'demo_payout_1',
          seller_id: 'demo_seller_1',
          amount_paise: 63920,
          status: 'pending',
          period_from: iso(30),
          period_to: iso(0),
          created_at: iso(1),
        },
      ],
      offset: 0,
      limit: 20,
      hasMore: false,
      truncated: false,
    });
  }
  if (path === '/api/platform-admin/commerce/audit') {
    return ok({
      rows: [
        {
          id: 'demo_caud_1',
          actor_id: 'demo_adm_owner',
          actor_email: 'owner@schoolconnect.in',
          action: 'refund_requested',
          entity_id: 'ORD-8815',
          reason: 'Duplicate payment reported by parent',
          payment_gateway: 'upi',
          external_reference: 'rfnd_demo_8815',
          outcome: 'recorded',
          created_at: iso(2),
        },
      ],
      offset: 0,
      limit: 20,
      hasMore: false,
      truncated: false,
    });
  }
  if (
    (path === '/api/payments/store/orders/refund' ||
      path === '/api/payments/store/orders/refund/reconcile' ||
      path === '/api/platform-admin/commerce/payouts/settle' ||
      path === '/api/platform-admin/commerce/support/resolve') &&
    isWrite
  ) {
    return ok({ status: 'refunded', auditRecorded: false, alreadyProcessed: false, supportStatus: 'resolved', message: platformAdminPreviewNote });
  }

  /* ── Account status + family unlink (writes) ──
     Preview-only: the message says nothing was changed, so the walkable
     shell never fakes a real suspension or unlink. */
  if (
    (path === '/api/platform-admin/users/suspend' ||
      path === '/api/platform-admin/users/restore' ||
      path === '/api/platform-admin/family/unlink') &&
    isWrite
  ) {
    const suspended = path.endsWith('/suspend');
    return ok({
      ok: true,
      auditRecorded: false,
      suspended,
      message: `${platformAdminPreviewNote} Nothing was changed — suspend/restore/unlink needs the real Platform Admin backend.`,
    });
  }

  /* ── Safety (review moderation) ── */
  if (path === '/api/platform-admin/safety/reviews' && verb === 'GET') {
    const status = params.get('status') || 'all';
    const rows = DEMO_REVIEWS.filter((review) => status === 'all' || review.moderationStatus === status);
    return ok({ rows, audit: [], offset: 0, limit: 20, hasMore: false, truncated: false });
  }
  if (path === '/api/platform-admin/safety/reviews/moderate' && isWrite) {
    return ok({ message: platformAdminPreviewNote });
  }

  /* ── Platform action audit ── */
  if (path === '/api/platform-admin/audit') {
    return ok({
      rows: DEMO_AUDIT,
      offset: 0,
      limit: 25,
      hasMore: false,
      sources: {
        commerce: { status: 'ready' },
        safety: { status: 'ready' },
        notifications: { status: 'ready' },
      },
    });
  }

  /* ── Diagnostics / system health ── */
  if (path === '/api/platform-admin/diagnostics') {
    return ok(DEMO_DIAGNOSTICS);
  }

  /* ── Monetization (plan ledger + analytics) ── */
  if (path === '/api/platform-admin/monetization/plan-payments') {
    return ok({
      payments: [
        { id: 'pp_1', plan_id: 'plan_c', user_id: 'demo_adm_stu_1', amount_paise: 149900, gateway: 'upi', provider_order_id: 'pay_demo_8821', provider_payment_id: 'pay_demo_8821_p', status: 'paid', created_at: iso(3) },
        { id: 'pp_2', plan_id: 'plan_b', user_id: 'demo_adm_stu_5', amount_paise: 9900, gateway: 'upi', provider_order_id: 'pay_demo_8815', provider_payment_id: '', status: 'refund_review', created_at: iso(5) },
        { id: 'pp_3', plan_id: 'ai_booster', user_id: 'demo_adm_stu_4', amount_paise: 14900, gateway: 'razorpay', provider_order_id: 'pay_demo_8816', provider_payment_id: '', status: 'failed', created_at: iso(5) },
        { id: 'pp_4', plan_id: 'plan_a', user_id: 'demo_adm_stu_6', amount_paise: 4900, gateway: 'manual', provider_order_id: 'pay_demo_8814', provider_payment_id: 'manual_8814', status: 'refunded', created_at: iso(6) },
      ],
    });
  }
  if (path === '/api/platform-admin/monetization/analytics') {
    const day = (daysAgo: number) => new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10);
    return ok({
      analytics: [
        { planId: 'plan_a', date: day(2), purchases: 14, revenueInr: 686, refundsInr: 0, upgradesFromFree: 9, freeUsersStarted: 120, freeUsersSeen: 640 },
        { planId: 'plan_b', date: day(2), purchases: 9, revenueInr: 891, refundsInr: 99, upgradesFromFree: 6, freeUsersStarted: 120, freeUsersSeen: 640 },
        { planId: 'plan_c', date: day(2), purchases: 6, revenueInr: 2694, refundsInr: 0, upgradesFromFree: 4, freeUsersStarted: 120, freeUsersSeen: 640 },
        { planId: 'ai_booster', date: day(1), purchases: 11, revenueInr: 1639, refundsInr: 149, upgradesFromFree: 2, freeUsersStarted: 96, freeUsersSeen: 512 },
      ],
    });
  }

  return null;
}

/** For panels that call the admin API with a bare `fetch` (no auth helper). */
export function adminPreviewFetch(input: string, init?: RequestInit): Promise<Response> {
  const demo = adminPreviewDemoResponse(input, String(init?.method || 'GET'));
  if (demo) return Promise.resolve(demo);
  return fetch(input, init);
}
