// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { ExamTrackPicker } from './ExamTrackPicker';
import './institutionOnboardingSkin.css';
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { UserRole, ExamType, SubjectName, Institution, InstituteDesignation } from '../../types';
import {
  DEFAULT_INSTITUTE_DESIGNATION,
  DESIGNATION_OPTIONS,
  DESIGNATION_HINTS,
  DESIGNATION_LABELS,
  designationTeaches,
  designationTitle,
} from '../../lib/designations';
import { validateLinkedId } from '../../lib/validate';
import { canSelectExam } from '../../lib/trackRules';
import {
  GraduationCap,
  Users,
  Building2,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Sparkles,
  User as UserIcon,
  Hash,
} from 'lucide-react';

/**
 * Onboarding page shown right after a Google sign-in.
 *
 * Google OAuth returns name/email but NOT the app role. This screen asks for the
 * role and a couple of important study fields before routing to the right portal,
 * so every new Google user lands on the correct dashboard.
 *
 * Presented as a 3-step wizard with a progress-dot indicator:
 *   Step 1 — Name + Role
 *   Step 2 — Role-specific details (exam/class, teacher creds, child link, institution)
 *   Step 3 — Review + finish
 */
export const OnboardingPage: React.FC = () => {
  const {
    completeOnboarding,
    currentUser,
    availableExams: exams,
    classes,
  } = useApp();

  const [role, setRole] = useState<UserRole>('student');
  // Prep track is OPTIONAL: '' = "only my school / class", which is what a
  // student who is not preparing for an entrance exam should be able to say
  // without being parked on the JEE Main default. See trackRules.enrolledExamsFor.
  //
  // It STARTS from the profile, because the wizard rewrites the track when it
  // finishes: a student who picked NEET UG on the sign-up form and then tapped
  // through the wizard used to have that choice silently replaced by whatever
  // this field defaulted to ("JEE Main" before, "no exam" in the first cut of
  // the prep-track change). Mirroring the profile means tapping through changes
  // nothing — an explicit "No exam" is a deliberate click.
  const [targetExam, setTargetExam] = useState<ExamType | ''>(() => {
    const list = currentUser.enrolledExams;
    if (Array.isArray(list)) return list[0] ?? '';
    return currentUser.targetExam ?? '';
  });
  const [standardClass, setStandardClass] = useState('Class 12');
  // Exam track is for Class 9-12 + Dropper only; younger students never see
  // the target-exam field (trackRules.canSelectExam).
  const examEligible = canSelectExam(standardClass);
  const [name, setName] = useState(currentUser.name || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Wizard step (1..3)
  const [step, setStep] = useState(1);
  const TOTAL_STEPS = 3;

  // Teacher-specific
  const [teacherSubject, setTeacherSubject] = useState<SubjectName>('Physics');
  const [teacherQual, setTeacherQual] = useState('');
  const [teacherExp, setTeacherExp] = useState('');

  // Parent-specific: add child by unique ID (creates a LINK REQUEST)
  const [parentChildId, setParentChildId] = useState('');

  // Institution-admin specific.
  const [instName, setInstName] = useState('');
  const [instType, setInstType] = useState<Institution['type']>('School');
  const [instCity, setInstCity] = useState('');
  const [instEmail, setInstEmail] = useState('');
  const [instPhone, setInstPhone] = useState('');
  const [instYear, setInstYear] = useState('');
  /**
   * Institute-side role: 'admin' runs the campus, 'teacher' is a founder who
   * teaches there AND runs it. Google sign-ups reach this wizard without the
   * sign-up form, so the question is asked here too.
   *
   * This ONE control answers "what are you in this institute"; the profile
   * title follows it (see `designationTitle()`).
   */
  const [instituteDesignation, setInstituteDesignation] = useState<InstituteDesignation>(DEFAULT_INSTITUTE_DESIGNATION);

  /**
   * Institution contact details. A contact email that is not an email (or a
   * phone that is not a phone) used to be accepted silently, and then every
   * student/parent who was told to "write to the office" got an address that
   * bounced.
   */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const validateInstitutionContact = (): string | null => {
    const email = instEmail.trim();
    if (!email) return 'Please enter a contact email for the institution.';
    if (!EMAIL_RE.test(email))
      return 'Please enter a valid contact email (e.g. office@institution.in).';
    const phone = instPhone.trim();
    if (phone && !/^[+]?[0-9][0-9\s-]{7,14}$/.test(phone)) {
      return 'Please enter a valid contact phone number (10-15 digits), or leave it empty.';
    }
    // the SAME field is range-checked when the
    // institution profile is edited (ProfileModal rejects anything outside
    // 1800…this year), but onboarding accepted `-5`/`9999999` straight through —
    // two write paths, two rules. One rule now, enforced at both doors.
    if (instYear.trim()) {
      const year = Number(instYear.trim());
      if (
        !Number.isInteger(year) ||
        year < 1800 ||
        year > new Date().getFullYear()
      ) {
        return `Established year must be between 1800 and ${new Date().getFullYear()}.`;
      }
    }
    return null;
  };

  const next = () => {
    setError('');
    if (step === 1) {
      if (!name.trim()) return setError('Please enter your name.');
      setStep(2);
    } else if (step === 2) {
      if (role === 'teacher') {
        if (!teacherQual.trim())
          return setError('Please enter your qualifications.');
        if (!teacherExp.trim())
          return setError('Please enter your experience.');
      }
      if (role === 'institution_admin') {
        if (!instName.trim())
          return setError('Please enter your institution name.');
        if (!instCity.trim())
          return setError('Please enter the institution city.');
        const problem = validateInstitutionContact();
        if (problem) return setError(problem);
      }
      setStep(3);
    }
  };
  const back = () => {
    setError('');
    setStep((s) => Math.max(1, s - 1));
  };

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Please enter your name.');

    if (role === 'teacher') {
      if (!teacherQual.trim())
        return setError('Please enter your qualifications.');
      if (!teacherExp.trim()) return setError('Please enter your experience.');
    }
    if (role === 'institution_admin') {
      if (!instName.trim())
        return setError('Please enter your institution name.');
      if (!instCity.trim())
        return setError('Please enter the institution city.');
      const problem = validateInstitutionContact();
      if (problem) return setError(problem);
    }
    if (role === 'parent' && parentChildId.trim()) {
      // Format-check only: the parent role lands on the profile a moment
      // later via completeOnboarding, so the real request is sent from the
      // Parent Dashboard, which pre-fills this stashed ID.
      const idCheck = validateLinkedId(parentChildId.trim().toUpperCase(), {
        expected: 'STU',
      });
      if (!idCheck.valid) {
        setError(idCheck.message);
        return;
      }
      try {
        localStorage.setItem(
          'sc_pending_child_link',
          parentChildId.trim().toUpperCase(),
        );
        // NH8: no setParentMsg here — finish jumps straight to the dashboard,
        // so the confirmation lives on the step-3 review below instead.
      } catch {
        /* private mode: parent can retype the ID */
      }
    }

    setLoading(true);
    setTimeout(() => {
      completeOnboarding({
        role,
        targetExam:
          role === 'student'
            ? examEligible && targetExam
              ? targetExam
              : 'Boards'
            : undefined,
        // Explicit prep list — an empty list is the school-only answer, and it
        // is what hides the PYQ Explorer for this student.
        enrolledExams:
          role === 'student'
            ? examEligible && targetExam
              ? [targetExam]
              : []
            : undefined,
        standardClass: role === 'student' ? standardClass : undefined,
        name: name.trim(),
        // The title follows the role — one question, one answer.
        designation:
          role === 'institution_admin' ? designationTitle(instituteDesignation) : undefined,
        // 'teacher' = a founder: this account runs the campus AND teaches in
        // it, so it gets the campus console and the teaching desk.
        instituteDesignation: role === 'institution_admin' ? instituteDesignation : undefined,
        // A founder's teaching fields are real — the teaching desk needs the
        // subject to scope the papers they prepare.
        subject:
          role === 'teacher' || (role === 'institution_admin' && instituteDesignation === 'teacher')
            ? teacherSubject
            : undefined,
        qualifications:
          role === 'teacher' || (role === 'institution_admin' && instituteDesignation === 'teacher')
            ? teacherQual.trim() || undefined
            : undefined,
        experience:
          role === 'teacher' || (role === 'institution_admin' && instituteDesignation === 'teacher')
            ? teacherExp.trim() || undefined
            : undefined,
        institution:
          role === 'institution_admin'
            ? {
                name: instName.trim(),
                type: instType,
                city: instCity.trim(),
                contactEmail: instEmail.trim(),
                contactPhone: instPhone.trim(),
                establishedYear: instYear ? Number(instYear) : undefined,
              }
            : undefined,
      });
      setLoading(false);
    }, 350);
  };

  const CLASS_1_TO_12 = [
    'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
    'Class 6',
    'Class 7',
    'Class 8',
    'Class 9',
    'Class 10',
    'Class 11',
    'Class 12',
  ];
  const classOptions = React.useMemo(() => {
    if (currentUser.accountType === 'institution') return classes;
    // Poori 1–12 list (main) + Dropper hamesha available, kyunki exam track
    // Class 9–12/Dropper ke liye khulta hai (trackRules.canSelectExam) aur
    // Dropper wale bachon ko apni class chunni padti hai.
    const extras = classes.filter((c) => !CLASS_1_TO_12.includes(c));
    const withDropper = extras.includes('Dropper') ? extras : [...extras, 'Dropper'];
    return [...CLASS_1_TO_12, ...withDropper];
  }, [classes, currentUser.accountType]);

  const inputCls =
    'w-full py-2.5 px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-blue-500';

  const roleCards: {
    id: UserRole;
    icon: React.ReactNode;
    title: string;
    desc: string;
    color: string;
  }[] = [
    {
      id: 'student',
      icon: <GraduationCap className="w-6 h-6" />,
      title: 'Student',
      desc: 'Prepare for exams, PYQs, tests',
      color: 'text-blue-400',
    },
    {
      id: 'parent',
      icon: <Users className="w-6 h-6" />,
      title: 'Parent',
      desc: 'Monitor child progress & reports',
      color: 'text-emerald-400',
    },
    {
      id: 'teacher',
      icon: <UserIcon className="w-6 h-6" />,
      title: 'Teacher',
      desc: 'Create tests, answer doubts',
      color: 'text-purple-400',
    },
    {
      id: 'institution_admin',
      icon: <Building2 className="w-6 h-6" />,
      title: 'Institution',
      desc: 'Manage batches & students',
      color: 'text-amber-400',
    },
  ];

  const roleTitle = roleCards.find((r) => r.id === role)?.title || 'Student';

  /*
   * A school that picks "Institute" sees the Registrar palette from that click
   * onwards: the wizard is the first screen its admin meets, and the dark shell
   * was the one piece of the old theme they still had to walk through before
   * the light console. Every other role keeps the original dark sheet.
   */
  const campusSkin = role === 'institution_admin' || currentUser.role === 'institution_admin';

  return (
    <div
      className={`min-h-dvh flex items-center justify-center p-4 font-sans${
        campusSkin ? ' inst-onboarding-skin' : ' bg-slate-950 text-slate-100'
      }`}
    >
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-cyan-500/30 mb-3">
            <Sparkles className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">
            Welcome to School-Connect!
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Let's set up your profile so we can show the right dashboard.
          </p>
          <p className="text-xs text-slate-500 mt-2">
            Signed in as{' '}
            <span className="text-cyan-300">{currentUser.email}</span>
          </p>
        </div>

        {/* Card */}
        <form
          onSubmit={handleFinish}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl"
        >
          {/* Progress dots */}
          <div
            className="flex items-center justify-center gap-2"
            aria-label={`Step ${step} of ${TOTAL_STEPS}`}
          >
            {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((s) => (
              <span
                key={s}
                className={`h-2.5 rounded-full transition-[width,background-color] duration-300 ${
                  step === s
                    ? 'w-7 bg-blue-500'
                    : step > s
                      ? 'w-2.5 bg-blue-400/60'
                      : 'w-2.5 bg-slate-700'
                }`}
              />
            ))}
          </div>
          <p className="text-center text-xs uppercase tracking-wide text-slate-500">
            Step {step} of {TOTAL_STEPS}
          </p>

          {/* STEP 1: Name + Role */}
          {step === 1 && (
            <>
              <div>
                <label
                  htmlFor="onboarding-field-1"
                  className="block text-slate-400 mb-1 text-xs font-semibold"
                >
                  Your Name
                </label>
                <input
                  id="onboarding-field-1"
                  type="text"
                  placeholder="e.g. Aarav Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputCls}
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-2 text-xs font-semibold">
                  Select your role
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {roleCards.map((r) => (
                    <Chip selected={role === r.id} className="w-full flex-col items-start justify-start gap-1 text-left" key={r.id} onClick={() => setRole(r.id)}>
                      <div className={`mb-1.5 ${r.color}`}>{r.icon}</div>
                      <span className="block font-bold text-white text-sm">
                        {r.title}
                      </span>
                      <span className="text-xs text-slate-400">
                        {r.desc}
                      </span>
                    </Chip>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* STEP 2: Role-specific details */}
          {step === 2 && (
            <>
              {role === 'student' && (
                <div className={examEligible ? 'grid grid-cols-2 gap-2.5' : ''}>
                  {examEligible && (
                  <div>
                    <label
                      htmlFor="onboarding-field-2"
                      className="block text-slate-400 mb-1 text-xs font-semibold"
                    >
                      Target Exam
                    </label>
                    <ExamTrackPicker
                      id="onboarding-field-2"
                      value={targetExam}
                      onChange={setTargetExam}
                      allowNone
                      className={inputCls}
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      Exam prep (PYQ) isi exam ke liye khulega. Sirf class padhte ho? &quot;No exam&quot; chuno.
                    </p>
                  </div>
                  )}
                  <div>
                    <label
                      htmlFor="onboarding-field-3"
                      className="block text-slate-400 mb-1 text-xs font-semibold"
                    >
                      Class / Standard
                    </label>
                    <select
                      id="onboarding-field-3"
                      value={standardClass}
                      onChange={(e) => setStandardClass(e.target.value)}
                      className={inputCls}
                    >
                      {classOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {role === 'teacher' && (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="onboarding-field-4"
                      className="block text-slate-400 mb-1 text-xs font-semibold"
                    >
                      Subject
                    </label>
                    <select
                      id="onboarding-field-4"
                      value={teacherSubject}
                      onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                        setTeacherSubject(e.target.value as import('../../types').SubjectName)
                      }
                      className={inputCls}
                    >
                      {(
                        [
                          'Physics',
                          'Chemistry',
                          'Mathematics',
                          'Biology',
                        ] as SubjectName[]
                      ).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="onboarding-field-5"
                      className="block text-slate-400 mb-1 text-xs font-semibold"
                    >
                      Qualifications
                    </label>
                    <input
                      id="onboarding-field-5"
                      type="text"
                      placeholder="e.g. M.Sc Physics, B.Ed"
                      value={teacherQual}
                      onChange={(e) => setTeacherQual(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="onboarding-field-6"
                      className="block text-slate-400 mb-1 text-xs font-semibold"
                    >
                      Experience
                    </label>
                    <input
                      id="onboarding-field-6"
                      type="text"
                      placeholder="e.g. 6 years teaching JEE Physics"
                      value={teacherExp}
                      onChange={(e) => setTeacherExp(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
              )}

              {role === 'parent' && (
                <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30">
                  <label className="block text-emerald-300 mb-1.5 text-xs font-semibold flex items-center gap-1.5">
                    <Hash className="w-3.5 h-3.5" /> Add your child (by
                    School-Connect ID)
                  </label>
                  <input
                    aria-label="Child School-Connect ID"
                    type="text"
                    placeholder="e.g. SC-STU-4821"
                    value={parentChildId}
                    onChange={(e) => setParentChildId(e.target.value)}
                    className={inputCls}
                  />
                  <p className="text-xs text-emerald-200/70 mt-1.5">
                    Saved for now — press Link ID on your Parent Mirror
                    dashboard to send the request. Your child appears once they
                    accept it. (Optional)
                  </p>
                </div>
              )}

              {role === 'institution_admin' && (
                <div className="space-y-3">
                  {/* Which role is this account for inside the institute? The
                      tuition owner who teaches their own batch picks
                      "Teacher / Founder" and gets the campus console AND the
                      teaching desk. */}
                  <div>
                    <label className="block text-slate-400 mb-1 text-xs font-semibold">
                      Your role in this institute
                    </label>
                    <select
                      id="onboarding-field-designation"
                      aria-label="Your role in this institute"
                      value={instituteDesignation}
                      onChange={(e) => setInstituteDesignation(e.target.value as InstituteDesignation)}
                      className={inputCls}
                    >
                      {DESIGNATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs leading-relaxed text-slate-400 mt-1.5">
                      {DESIGNATION_HINTS[instituteDesignation]}
                    </p>
                    {/* One question, one answer: the title on the profile
                        follows the role picked above. */}
                    <p className="text-xs leading-relaxed text-slate-400 mt-1.5">
                      You are signing up as the{' '}
                      <span
                        className="font-semibold text-slate-300"
                        data-designation-title=""
                      >
                        {designationTitle(instituteDesignation)}
                      </span>
                      . This decides which screens you get — change it above any
                      time.
                    </p>
                  </div>
                  {/* A founder teaches — the teaching desk needs the subject to
                      scope the papers they prepare. */}
                  {designationTeaches(instituteDesignation) && (
                    <div>
                      <label
                        htmlFor="onboarding-field-founder-subject"
                        className="block text-slate-400 mb-1 text-xs font-semibold"
                      >
                        Subject you teach
                      </label>
                      <select
                        id="onboarding-field-founder-subject"
                        value={teacherSubject}
                        onChange={(e) =>
                          setTeacherSubject(e.target.value as SubjectName)
                        }
                        className={inputCls}
                      >
                        {(
                          ['Physics', 'Chemistry', 'Mathematics', 'Biology'] as SubjectName[]
                        ).map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label
                      htmlFor="onboarding-field-7"
                      className="block text-slate-400 mb-1 text-xs font-semibold"
                    >
                      Institution Name
                    </label>
                    <input
                      id="onboarding-field-7"
                      type="text"
                      placeholder="e.g. Apex Science Academy"
                      value={instName}
                      onChange={(e) => setInstName(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="onboarding-field-8"
                        className="block text-slate-400 mb-1 text-xs font-semibold"
                      >
                        Institute type
                      </label>
                      <select
                        id="onboarding-field-8"
                        value={instType}
                        onChange={(e) =>
                          setInstType(e.target.value as Institution['type'])
                        }
                        className={inputCls}
                      >
                        <option value="School">School</option>
                        <option value="Coaching Institute">
                          Coaching Institute
                        </option>
                        <option value="Tuition Center">Tuition Center</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="onboarding-field-9"
                        className="block text-slate-400 mb-1 text-xs font-semibold"
                      >
                        City
                      </label>
                      <input
                        id="onboarding-field-9"
                        type="text"
                        placeholder="e.g. Kota"
                        value={instCity}
                        onChange={(e) => setInstCity(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="onboarding-field-10"
                        className="block text-slate-400 mb-1 text-xs font-semibold"
                      >
                        Contact Email
                      </label>
                      <input
                        id="onboarding-field-10"
                        type="email"
                        placeholder="office@institution.in"
                        value={instEmail}
                        onChange={(e) => setInstEmail(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="onboarding-field-11"
                        className="block text-slate-400 mb-1 text-xs font-semibold"
                      >
                        Contact Phone
                      </label>
                      <input
                        id="onboarding-field-11"
                        type="tel"
                        placeholder="e.g. 9876543210"
                        value={instPhone}
                        onChange={(e) => setInstPhone(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="onboarding-field-12"
                        className="block text-slate-400 mb-1 text-xs font-semibold"
                      >
                        Established Year
                      </label>
                      <input
                        id="onboarding-field-12"
                        type="number"
                        placeholder="e.g. 2005"
                        value={instYear}
                        onChange={(e) => setInstYear(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* STEP 3: Review */}
          {step === 3 && (
            <div className="space-y-2 rounded-xl bg-slate-800/60 border border-slate-700 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Name</span>
                <span className="text-white font-semibold">{name || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Role</span>
                <span className="text-white font-semibold">{roleTitle}</span>
              </div>
              {role === 'student' && (
                <>
                  {examEligible && (
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400 shrink-0">Target Exam</span>
                    {/* `''` is a real answer ("no exam"), so the review step has
                        to SAY so instead of printing an empty cell. */}
                    <span className="text-white text-right">
                      {targetExam || 'No exam — school / class only'}
                    </span>
                  </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-400">Class</span>
                    <span className="text-white">{standardClass}</span>
                  </div>
                </>
              )}
              {role === 'teacher' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Subject</span>
                    <span className="text-white">{teacherSubject}</span>
                  </div>
                  {/* FIX(T-001): Qualifications and Experience are both REQUIRED on
                      step 2 (see the guards in goToStep/handleFinish) and both get
                      saved to the profile, but the review step echoed neither — so
                      the one screen whose whole job is "check this before you
                      finish" hid two of the three teacher fields. */}
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400 shrink-0">
                      Qualifications
                    </span>
                    <span className="text-white text-right break-words">
                      {teacherQual.trim() || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400 shrink-0">Experience</span>
                    <span className="text-white text-right break-words">
                      {teacherExp.trim() || '—'}
                    </span>
                  </div>
                </>
              )}
              {role === 'institution_admin' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Institution</span>
                    <span className="text-white">{instName || '—'}</span>
                  </div>
                  {/* The role they picked decides which portal opens — so the
                      review screen has to show it. */}
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-400">Your role</span>
                    <span className="text-white text-right">
                      {designationTeaches(instituteDesignation)
                        ? `${DESIGNATION_LABELS[instituteDesignation]} — you teach here and run it`
                        : `${DESIGNATION_LABELS[instituteDesignation]} — you run the campus`}
                    </span>
                  </div>
                </>
              )}
              {/* NH8 (+NM4 bonus): the typed child ID is reviewable here before
                  finish — previously it never appeared on this screen, so a
                  typo flowed silently into the dashboard stash. */}
              {role === 'parent' && (
                <div className="flex justify-between gap-3">
                  <span className="text-slate-400">Child ID</span>
                  <span className="text-white font-mono text-[13px] text-right">
                    {parentChildId.trim()
                      ? parentChildId.trim().toUpperCase()
                      : '— skipped (link later)'}
                  </span>
                </div>
              )}
              {role === 'parent' && parentChildId.trim() && (
                <p className="text-xs text-emerald-300/90 pt-1">
                  Child ID saved — press Link ID on your dashboard to send the
                  request.
                </p>
              )}
              <p className="text-xs text-slate-500 pt-1">
                Review your details, then finish to open your dashboard.
              </p>
            </div>
          )}

          {error && (
            <div className="py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs">
              {error}
            </div>
          )}

          {step < 3 ? (
            <div className="flex gap-2">
              {step > 1 && (
                <Button variant="secondary" onClick={back}>
                  <ArrowLeft className="w-4 h-4" /> Back
                </Button>
              )}
              <Button variant="primary" className="flex-1" onClick={next}>
                <span>Next</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={back}>
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <Button variant="primary" className="flex-1" type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Setting up…
                  </>
                ) : (
                  <>
                    <span>
                      Continue to{' '}
                      {role === 'parent'
                        ? 'Parent Mirror'
                        : role === 'teacher'
                          ? 'Teacher Portal'
                          : role === 'institution_admin'
                            ? 'Institution Portal'
                            : 'Dashboard'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
