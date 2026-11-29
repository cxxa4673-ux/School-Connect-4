/**
 * The Institute Directory, in DEMO mode.
 *
 * `?view=institutes` is a server-backed screen: the approved directory is read
 * with the service-role key because `institution_profile` is owner-only under
 * RLS (see `services/discoveryService.ts`). A demo session has no server
 * session, so the screen could only answer "Directory abhi available nahi hai"
 * — an empty feature in the one mode whose job is to show every feature.
 *
 * The demo school already carries a full institution profile (name, city,
 * batches, faculty counts). This module projects that into the public listing
 * shape and adds three clearly-labelled demo coaching centres, so a visitor can
 * exercise search, exam filters, the verified badge (both states), the profile
 * page, a Join Request and a review.
 *
 * Nothing here is ever shown outside a demo session: `demoInstituteListings()`
 * returns `null` when no demo school is loaded, and the caller falls back to
 * the real API.
 */

import type { InstitutionReview, PublicInstitutionListing } from '../types';
import { currentDemoSchool } from './demoLocalStore';

const DEMO_BATCH = (
  id: string,
  name: string,
  targetExam: string,
  standardClass: string,
  schedule: string,
  fees: string,
  studentCount: number,
) => ({ id, name, targetExam, standardClass, schedule, fees, studentCount });

/** Three coaching centres a Kolkata family would actually compare. */
const SAMPLE_INSTITUTES: PublicInstitutionListing[] = [
  {
    id: 'demo_ins_bengal_science',
    name: 'Bengal Science Academy (Demo)',
    type: 'Coaching',
    schoolConnectId: 'SC-INS-1001',
    logo: '',
    city: 'Kolkata',
    district: 'Kolkata',
    state: 'West Bengal',
    fullAddress: 'Salt Lake Sector V, Kolkata 700091',
    contactPhone: '+91 33 4000 1001',
    establishedYear: 2009,
    totalStudents: 640,
    totalTeachers: 28,
    about:
      'JEE Main + Advanced and WBJEE coaching with 40-student batches, weekly full-length CBTs and a doubt desk that stays open till 8 pm. Demo listing.',
    facilities: ['Smart classrooms', 'CBT lab', 'Doubt desk', 'Library'],
    results: ['JEE Main 2025: 41 selections', 'WBJEE 2025: 63 selections'],
    verified: true,
    listingStatus: 'approved',
    listingReviewedAt: '2025-08-14T10:00:00.000Z',
    batches: [
      DEMO_BATCH('demo_b1', 'JEE Main 2027 — Two Year', 'JEE Main', 'Class 11', 'Mon–Sat · 4:00–7:30 pm', '₹1,10,000/yr', 38),
      DEMO_BATCH('demo_b2', 'JEE Advanced Crash', 'JEE Advanced', 'Class 12', 'Mon–Sat · 8:00–11:00 am', '₹48,000', 30),
      DEMO_BATCH('demo_b3', 'WBJEE Foundation', 'WBJEE', 'Class 11', 'Mon–Sat · 5:00–8:00 pm', '₹65,000/yr', 34),
    ],
  },
  {
    id: 'demo_ins_medico',
    name: 'Medico NEET Gurukul (Demo)',
    type: 'Coaching',
    schoolConnectId: 'SC-INS-1002',
    logo: '',
    city: 'Kolkata',
    district: 'Kolkata',
    state: 'West Bengal',
    fullAddress: 'Ballygunge Place, Kolkata 700019',
    contactPhone: '+91 33 4000 1002',
    establishedYear: 2013,
    totalStudents: 410,
    totalTeachers: 22,
    about:
      'NEET UG-only coaching with Biology-heavy faculty, 120 full-length tests a year and a parent report every fortnight. Demo listing.',
    facilities: ['Biology lab', 'Test lab', 'Hostel tie-up'],
    results: ['NEET 2025: 38 students above 600'],
    verified: true,
    listingStatus: 'approved',
    listingReviewedAt: '2025-09-02T10:00:00.000Z',
    batches: [
      DEMO_BATCH('demo_b4', 'NEET UG 2027 — Two Year', 'NEET UG', 'Class 11', 'Mon–Sat · 3:30–7:00 pm', '₹1,25,000/yr', 42),
      DEMO_BATCH('demo_b5', 'NEET UG Repeater', 'NEET UG', 'Class 12', 'Mon–Sat · 9:00 am–1:00 pm', '₹95,000', 36),
    ],
  },
  {
    id: 'demo_ins_boards',
    name: 'Sunrise Boards & Foundation Centre (Demo)',
    type: 'Tuition centre',
    schoolConnectId: 'SC-INS-1003',
    logo: '',
    city: 'Kolkata',
    district: 'Howrah',
    state: 'West Bengal',
    fullAddress: 'Shivpur, Howrah 711102',
    contactPhone: '+91 33 4000 1003',
    establishedYear: 2018,
    totalStudents: 180,
    totalTeachers: 11,
    about:
      'Class 8–12 board tuition with small groups of 15, evening batches for school students and a Saturday doubt clinic. Demo listing, not yet platform-verified — the difference is visible in the badge.',
    facilities: ['Small batches', 'Saturday doubt clinic'],
    verified: false,
    listingStatus: 'listed',
    batches: [
      DEMO_BATCH('demo_b6', 'Class 10 CBSE Board', 'CBSE Class 10', 'Class 10', 'Mon/Wed/Fri · 5:30–7:30 pm', '₹28,000/yr', 15),
      DEMO_BATCH('demo_b7', 'Class 12 CBSE Board', 'CBSE Class 12', 'Class 12', 'Tue/Thu/Sat · 5:30–8:00 pm', '₹34,000/yr', 14),
    ],
  },
];

const SAMPLE_REVIEWS: InstitutionReview[] = [
  {
    id: 'demo_rev_1',
    institutionId: 'demo_ins_bengal_science',
    authorId: 'demo_reviewer_1',
    authorName: 'Mother of a Class 12 student',
    authorRole: 'parent',
    authorClass: 'Class 12',
    rating: 5,
    text:
      'Weekly test report ghar aa jata hai, isliye pata rehta hai kahan kamzori hai. Doubt desk shaam tak khula rehta hai — demo review.',
    createdAt: '2025-10-02T11:00:00.000Z',
  },
  {
    id: 'demo_rev_2',
    institutionId: 'demo_ins_bengal_science',
    authorId: 'demo_reviewer_2',
    authorName: 'Rohit (Class 12)',
    authorRole: 'student',
    authorClass: 'Class 12',
    rating: 4,
    text: 'Physics numericals ka practice set achha hai. Batch 38 ka hai, isliye doubt poochhne ka wait karna padta hai. Demo review.',
    createdAt: '2025-09-18T07:30:00.000Z',
  },
];

/**
 * The demo directory, or `null` when no demo school is loaded in this tab.
 *
 * The demo school's own row is projected from its real profile — so the name,
 * city, student/teacher counts and batch names a visitor sees here are the same
 * numbers the Principal lens shows, not a second invented set.
 */
export function demoInstituteListings(): PublicInstitutionListing[] | null {
  const school = currentDemoSchool();
  if (!school) return null;
  const inst = school.appInstitution;
  const own: PublicInstitutionListing = {
    id: `demo_ins_${school.institutionCode}`,
    name: inst.name,
    type: inst.type || 'School',
    schoolConnectId: school.institutionCode,
    logo: '',
    city: inst.city || 'Kolkata',
    district: inst.city || 'Kolkata',
    state: 'West Bengal',
    fullAddress: `${inst.name}, ${inst.city || 'Kolkata'}`,
    contactPhone: inst.contactPhone || '+91 33 0000 0000',
    establishedYear: inst.establishedYear || 1998,
    totalStudents: inst.totalStudents || 0,
    totalTeachers: inst.totalTeachers || 0,
    about:
      'The demo school itself: Classes 6–12, CBSE syllabus, 13 sections, a full faculty roster and the same CBT engine this app ships. Demo listing.',
    facilities: ['Smart classrooms', 'Science labs', 'CBT lab', 'Library', 'Sports ground'],
    results: ['Class 12 CBSE 2025: school average 82%'],
    verified: true,
    listingStatus: 'approved',
    listingReviewedAt: '2025-07-21T10:00:00.000Z',
    featured: true,
    batches: (inst.batches || []).slice(0, 6).map((batch) => ({
      id: batch.id,
      name: batch.name,
      targetExam: batch.targetExam,
      standardClass: batch.standardClass,
      schedule: 'Mon–Sat · school timetable',
      studentCount: school.counts?.students ? Math.round(school.counts.students / 13) : 15,
      fees: 'School fee — see office',
    })),
  };
  return [own, ...SAMPLE_INSTITUTES];
}

/** Reviews for one demo listing (the demo school has none of its own). */
export function demoInstituteReviews(institutionId: string): InstitutionReview[] | null {
  if (!demoInstituteListings()) return null;
  return SAMPLE_REVIEWS.filter((review) => review.institutionId === institutionId);
}

/** Example showcase people belong only to this demo listing; they are not chat accounts. */
export function demoInstituteFaculty(institutionId: string): Array<{ id: string; name: string; subject: string; experience: string }> | null {
  if (!demoInstituteListings()) return null;
  if (institutionId !== 'demo_ins_bengal_science') return [];
  return [
    { id: 'demo_fac_1', name: 'Dr. Arvind Sharma', subject: 'Physics', experience: '15 years of experience' },
    { id: 'demo_fac_2', name: 'Prof. Meera Nair', subject: 'Chemistry', experience: '12 years of experience' },
    { id: 'demo_fac_3', name: 'Rohan Verma', subject: 'Mathematics', experience: '10 years of experience' },
    { id: 'demo_fac_4', name: 'Dr. Kavita Rao', subject: 'Biology', experience: '11 years of experience' },
    { id: 'demo_fac_5', name: 'Sandeep Joshi', subject: 'Physics', experience: '9 years of experience' },
    { id: 'demo_fac_6', name: 'Neha Kulkarni', subject: 'Chemistry', experience: '8 years of experience' },
  ];
}
