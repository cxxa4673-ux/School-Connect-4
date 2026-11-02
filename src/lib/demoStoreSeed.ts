/**
 * THE DEMO'S STORE + TEACHER-DESK RECORDS — the slices that live outside the
 * table map.
 *
 * Everything in `demoSchool.ts` is a pure value. The Book Store, however, keeps
 * its orders, reviews and payouts in the device log (`storeService`), and the
 * teacher desk keeps its register, assignment list and lesson planner in an
 * account-scoped bucket (`teacherRecords`). Neither is a Supabase table, so the
 * pure generator cannot fill them — and both screens opened empty in the demo
 * even though the school had a full roster.
 *
 * This module is the bridge. It is still deterministic (same ids, same dates for
 * the same school) and it writes ONLY through the public writers, so it can
 * never invent a key that the readers do not know about.
 *
 * Why the numbers below: the Seller panel needs four things to be believable —
 * paid orders (revenue), an unsettled order (the "mark paid / cancel" controls),
 * a support ticket (the issue flow) and a completed refund. One payout closes the
 * loop. Four ratings give the average a real spread instead of a lone 5★.
 */

import type { DemoBuiltSchool } from './demoSchool';
import type { StoreOrder, StorePayout, StoreReview } from '../types.store';
import { saveDeviceOrders, saveDeviceReviews, savePayouts, splitAmount } from '../services/storeService';
import { writeTeacherRecords, type LessonPlan, type TeacherRecords } from './teacherRecords';
import { clearDemoAiSeed, plantDemoAiSeed } from './demoAiSeed';

/** The key `storeService` uses for one seller's payouts. Mirrored for cleanup. */
const PAYOUT_KEY = (uid: string) => `sc_store_payouts_v1_${uid}`;

const DAY = 86_400_000;
const dayShift = (day: string, offset: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + offset * DAY).toISOString().slice(0, 10);
const at = (day: string, hour: number): string =>
  new Date(Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00Z`)).toISOString();

/** Paid / pending / refunded — the three shapes the Seller panel branches on. */
interface OrderSpec {
  itemIndex: number;
  buyer: 'student' | 'mate1' | 'mate2';
  status: StoreOrder['status'];
  daysAgo: number;
  support?: 'open' | 'resolved';
  supportNote?: string;
  refund?: boolean;
}

export function buildDemoStoreSeed(school: DemoBuiltSchool): {
  orders: StoreOrder[];
  reviews: StoreReview[];
  payouts: StorePayout[];
} {
  const teacher = school.personas.teacher;
  const student = school.personas.student;
  const mates = school.study.friends.slice(0, 2).map((friend) => ({
    id: friend.friendId,
    name: friend.friendName,
    schoolConnectId: friend.friendSchoolConnectId,
  }));
  const buyers = {
    student: { id: student.id, name: student.name },
    mate1: { id: mates[0]?.id || student.id, name: mates[0]?.name || student.name },
    mate2: { id: mates[1]?.id || student.id, name: mates[1]?.name || student.name },
  };

  const items = school.study.marketplaceItems.filter(
    (item) => item.storeVisible && (item.authorId === teacher.id || item.sellerId === teacher.id),
  );
  if (items.length === 0) return { orders: [], reviews: [], payouts: [] };

  const currency = 'INR';
  const pricePaise = (index: number): number => {
    const raw = String(items[index % items.length]?.price || 'Free');
    const digits = Number(raw.replace(/[^\d]/g, ''));
    return Number.isFinite(digits) ? digits * 100 : 0;
  };

  const specs: OrderSpec[] = [
    { itemIndex: 0, buyer: 'student', status: 'paid', daysAgo: 21 },
    { itemIndex: 1, buyer: 'mate1', status: 'paid', daysAgo: 16 },
    { itemIndex: 2, buyer: 'mate2', status: 'paid', daysAgo: 11, support: 'resolved', supportNote: 'Two pages were blank in the PDF.', },
    { itemIndex: 3, buyer: 'student', status: 'paid', daysAgo: 6 },
    { itemIndex: 0, buyer: 'mate2', status: 'pending', daysAgo: 1 },
    { itemIndex: 2, buyer: 'mate1', status: 'refunded', daysAgo: 9, refund: true, support: 'open', supportNote: 'Bought the wrong class — please refund.' },
  ];

  const orders: StoreOrder[] = specs.map((spec, index) => {
    const item = items[spec.itemIndex % items.length];
    const buyer = buyers[spec.buyer];
    const amountPaise = pricePaise(spec.itemIndex);
    const { platformFeePaise, sellerEarningPaise } = splitAmount(amountPaise);
    const createdDay = dayShift(school.today, -spec.daysAgo);
    const updatedDay = spec.status === 'pending' ? createdDay : dayShift(createdDay, 0);
    const base: StoreOrder = {
      id: `demo_${school.prefix}_ord_${index + 1}`,
      itemId: String(item.id),
      itemTitle: String(item.title),
      buyerId: buyer.id,
      buyerName: buyer.name,
      sellerId: teacher.id,
      amountPaise,
      currency,
      status: spec.status,
      gateway: 'manual',
      gatewayOrderId: `demo_gw_${index + 1}`,
      gatewayPaymentId: spec.status === 'pending' ? undefined : `demo_pay_${index + 1}`,
      platformFeePaise,
      sellerEarningPaise,
      createdAt: at(createdDay, 11 + index),
      updatedAt: at(updatedDay, 12 + index),
      supportStatus: spec.support || 'none',
      supportNote: spec.supportNote,
      supportResolution: spec.support === 'resolved' ? 'Replacement PDF uploaded — buyer confirmed it opens.' : undefined,
      refundReference: spec.refund ? `demo_rf_${index + 1}` : undefined,
      refundedAt: spec.refund ? at(dayShift(createdDay, 1), 10) : undefined,
    };
    return base;
  });

  const paid = orders.filter((order) => order.status === 'paid');
  const reviewTexts = [
    'Har chapter ke questions sorted hain. Mera Optics score 42 se 68 pahunch gaya.',
    'Solutions step-by-step hain, sirf answer nahi. Revision me bahut help hui.',
    'Print quality acchi hai aur formula sheet alag se di hai — worth it.',
    'Numericals thode tough hain but explanations clear hain.',
  ];
  const reviews: StoreReview[] = paid.slice(0, 4).map((order, index) => ({
    id: `demo_${school.prefix}_rev_${index + 1}`,
    itemId: order.itemId,
    orderId: order.id,
    userId: order.buyerId,
    userName: order.buyerName,
    rating: [5, 4, 5, 4][index],
    text: reviewTexts[index],
    createdAt: at(dayShift(school.today, -(4 + index)), 19),
  }));

  const netPaise = paid.reduce((sum, order) => sum + order.sellerEarningPaise, 0);
  const payouts: StorePayout[] = netPaise > 0
    ? [
        {
          id: `demo_${school.prefix}_payout_1`,
          sellerId: teacher.id,
          amountPaise: netPaise,
          status: 'paid',
          periodFrom: at(dayShift(school.today, -30), 0).slice(0, 10),
          periodTo: at(dayShift(school.today, -1), 0).slice(0, 10),
          createdAt: at(dayShift(school.today, -2), 15),
        },
      ]
    : [];

  return { orders, reviews, payouts };
}

/**
 * Lesson plans for the next four weeks, plus last week's register.
 *
 * The planner is a week board: a plan with no date never appears, so the demo
 * needs real dates — Monday-based, one week behind and three ahead. Batch ids
 * come from the institution row so the board's batch picker finds them.
 */
export function buildDemoTeacherRecords(school: DemoBuiltSchool): TeacherRecords | null {
  const teacher = school.personas.teacher;
  const teacherSc = teacher.schoolConnectId;
  const batches = ((school.institution.batches as Array<Record<string, unknown>>) || []).filter(
    (batch) => String(batch.teacherId || '') === teacherSc,
  );
  if (batches.length === 0) return null;

  const today = school.today;
  const weekday = new Date(Date.parse(`${today}T00:00:00Z`)).getUTCDay(); // 0 = Sunday
  const mondayOffset = -(weekday === 0 ? 6 : weekday - 1);
  const monday = dayShift(today, mondayOffset);

  const topics: Record<string, string[]> = {
    Physics: ['Ray Optics — mirror formula', 'Ray Optics — lens maker', 'Current Electricity — Kirchhoff', 'Wave Optics — interference', 'Dual Nature — photoelectric effect'],
    Chemistry: ['Electrochemistry — Nernst', 'Chemical Kinetics — order', 'Solutions — colligative', 'Coordination Compounds — nomenclature'],
    Mathematics: ['Integrals — substitution', 'Integrals — by parts', 'Application of Derivatives — maxima', 'Matrices — inverse'],
    'Computer Science': ['Database — SQL queries', 'Python — file handling', 'Networks — protocols'],
  };
  /**
   * Status is decided by the DATE, not by the week counter: the current week's
   * Monday is already in the past when the demo is opened on a Wednesday, and
   * keying off `offset` left every plan "draft" with an empty "taught" column.
   */
  const statusFor = (date: string): LessonPlan['status'] =>
    date < today ? 'taught' : date === today ? 'ready' : 'draft';

  const plans: LessonPlan[] = [];
  batches.forEach((batch, batchIndex) => {
    const subject = String(batch.subject || '') ||
      (String(batch.name).startsWith('11-C') ? 'Business Studies' : 'Physics');
    const list = topics[subject] || topics.Physics;
    let sequence = 0;
    for (let week = 0; week < 4; week += 1) {
      for (const dayOffset of [0, 2, 4]) {
        const offset = week * 7 + dayOffset;
        const date = dayShift(monday, offset);
        const title = list[(sequence + batchIndex) % list.length];
        sequence += 1;
        plans.push({
          id: `demo_${school.prefix}_plan_${batchIndex + 1}_${week + 1}_${dayOffset}`,
          batchId: String(batch.id || ''),
          date,
          title,
          slot: `P${1 + ((sequence + batchIndex) % 6)} · ${['08:50', '09:40', '10:30', '11:20', '12:10', '13:00'][(sequence + batchIndex) % 6]}`,
          objectives: [
            `${title.split(' — ')[1] || title} ka board derivation`,
            'Do solved examples (one PYQ)',
            'Exit ticket: 3 questions, 5 minutes',
          ],
          resources: ['NCERT chapter', 'Chapter mind map (Library)', 'PYQ set 2019–2026'],
          status: statusFor(date),
          createdAt: at(dayShift(date, -3), 18),
        });
      }
    }
  });

  // A week of register for each batch, so "attendance" is not an empty grid.
  const attendance: TeacherRecords['attendance'] = {};
  const enrolled = ((school.institution.enrolled_students as Array<Record<string, unknown>>) || []);
  batches.forEach((batch, batchIndex) => {
    const batchId = String(batch.id || '');
    const roster = enrolled.filter((row) => String(row.batchId || '') === batchId);
    attendance[batchId] = {};
    for (let back = 1; back <= 5; back += 1) {
      const day = dayShift(today, -back);
      const dayMap: Record<string, 'present' | 'absent' | 'late'> = {};
      roster.forEach((row, index) => {
        const seed = index + back * 7 + batchIndex * 3;
        dayMap[String(row.studentId || '')] = seed % 17 === 0 ? 'absent' : seed % 11 === 0 ? 'late' : 'present';
      });
      attendance[batchId][day] = dayMap;
    }
  });

  return {
    attendance,
    assignments: [],
    plans,
    settings: { classTarget: 70 },
  };
}

/**
 * Write the seed into the device. Returns true when something was written.
 *
 * `saveDeviceOrders` / `saveDeviceReviews` touch ONLY the shared device log
 * (never the cloud), and `savePayouts(..., { cloud: false })` does the same for
 * payouts — the demo never talks to Supabase.
 */
export function plantDemoExtras(school: DemoBuiltSchool): void {
  try {
    const seed = buildDemoStoreSeed(school);
    if (seed.orders.length > 0) saveDeviceOrders(seed.orders);
    if (seed.reviews.length > 0) saveDeviceReviews(seed.reviews);
    if (seed.payouts.length > 0) savePayouts(school.personas.teacher.id, seed.payouts, { cloud: false });

    const records = buildDemoTeacherRecords(school);
    if (records) writeTeacherRecords(school.personas.teacher.id, records);

    // AI archives and study-tool results are localStorage-backed UI features,
    // not Supabase tables. Seed safe offline examples so their history panels
    // are populated immediately in the corresponding demo personas.
    plantDemoAiSeed(school);
  } catch {
    /* private mode / quota — the rest of the demo still works */
  }
}

/**
 * Remove what `plantDemoExtras` wrote.
 *
 * It filters by id instead of deleting the key: those device logs are shared
 * with the real app on this browser, and "Remove demo" must never take a real
 * buyer's order history with it. Only rows this module created start with
 * `demo_`, so only those go.
 */
export function clearDemoExtras(sellerId?: string, school?: DemoBuiltSchool): void {
  const prune = (key: string) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const kept = parsed.filter((row) => !String((row as { id?: string })?.id || '').startsWith('demo_'));
      if (kept.length === 0) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(kept));
    } catch {
      /* unreadable — leave it alone rather than destroy somebody's rows */
    }
  };
  prune('sc_store_orders_v1_all');
  prune('sc_store_reviews_v1_all');
  if (sellerId) prune(PAYOUT_KEY(sellerId));
  clearDemoAiSeed(school);
}
