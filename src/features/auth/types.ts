import type { Institution, SubjectName, UserRole } from '../../types';

export type AuthIdentifierKind = 'email' | 'phone' | null;

export type SupportTicketCategory =
  | 'account'
  | 'billing'
  | 'academic'
  | 'institution'
  | 'other';

export type AuthSubmissionState =
  | { readonly phase: 'idle' }
  | { readonly phase: 'submitting'; readonly method: 'password' | 'otp' | 'oauth' }
  | { readonly phase: 'error'; readonly message: string }
  | { readonly phase: 'authenticated'; readonly userId: string };

export const AUTH_ROLES = [
  { value: 'student', label: 'Student' },
  { value: 'parent', label: 'Parent' },
  { value: 'teacher', label: 'Teacher' },
] satisfies ReadonlyArray<{ value: UserRole; label: string }>;

export const AUTH_TEACHER_SUBJECTS: SubjectName[] = [
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
];

export const AUTH_INSTITUTION_TYPES: Institution['type'][] = [
  'School',
  'Coaching Institute',
  'Tuition Center',
];
