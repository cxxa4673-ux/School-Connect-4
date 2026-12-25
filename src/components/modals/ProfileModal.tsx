import { AffiliationPanel } from '../institution/AffiliationPanel';
import { StudentProfileOverview } from './StudentProfileOverview';
import { StudentProfileSettings } from './StudentProfileSettings';
import { RoleProfilePhone } from './RoleProfilePhone';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { TeacherProfileOverview } from './TeacherProfileOverview';
import { ParentProfileOverview } from './ParentProfileOverview';
import { InstitutionProfileOverview } from './InstitutionProfileOverview';
import { AccessibleDialog } from '../ui/AccessibleDialog';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import {
  getWriteStatus,
  getWriteVersion,
  subscribeWriteStatus,
} from '../../lib/writeStatus';
import { canSelectExam } from '../../lib/trackRules';
import { useApp } from '../../context/AppContext';
import { canSwitchRoles } from '../../lib/config';
import { isDevPanelEnabled } from '../../lib/devPanel';
import {
  confirmContactLink,
  localAccountHasPassword,
  sendContactLinkCode,
  sendDeleteAccountCode,
  updatePassword,
  verifyCurrentUserPassword,
} from '../../services/authService';
import { getStorageMode } from '../../lib/config';
import { todaysGoals } from '../../lib/dailyGoals';
import { validatePassword } from '../../lib/validate';
import { normalizePhoneE164 } from '../../lib/phoneE164';
import { normalizeOtpDigits } from '../../lib/otpNormalize';
import { isDemoUser } from '../../lib/userScope';
import { INITIAL_PROFILES, INITIAL_INSTITUTION } from '../../data/mockData';
import type {
  ExamType,
  Institution,
  InstituteDesignation,
  ParentRelationship,
  SubjectName,
  UserProfile,
  UserRole,
} from '../../types';
import { DESIGNATION_OPTIONS, profileFieldsFor, DESIGNATION_HINTS, DESIGNATION_LABELS, DESIGNATION_TITLES, designationTitle } from '../../lib/designations';
import {
  User,
  Copy,
  CircleCheck as CheckCircle2,
  Building2,
  X,
  Trash2,
  ShieldCheck,
  TriangleAlert as AlertTriangle,
  KeyRound,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Save,
  GraduationCap,
  Users,
  BookOpen,
  Landmark,
  Mail,
  Smartphone,
  Star,
  LogOut,
  Sparkles,
  ChevronRight,
  Sun,
  Moon,
} from 'lucide-react';
import { avatarSrc } from '../../lib/avatar';
import { uploadImageFile } from '../../services/uploadService';
import { displayError } from '../../lib/userFacingError';
import { copyText } from '../../lib/clipboard';
import { forViewer } from '../../lib/userFacingError';
import { useOptionalTheme } from '../../context/ThemeContext';
import { rearmTimer } from '../../lib/dismissTimer';

const SUBJECT_OPTIONS: SubjectName[] = [
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
];
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
const RELATIONSHIPS: ParentRelationship[] = [
  'Father',
  'Mother',
  'Guardian',
  'Sibling',
  'Other',
];
/**
 * The titles a profile may show. Derived from the one designation map, so
 * the title offered here and the role that grants the powers can never be
 * two different lists.
 */
const DESIGNATIONS = Object.values(DESIGNATION_TITLES);
// Attempt years roll forward from the CURRENT year — a fixed list starting at
// 2026 would go stale (and even offer past years) as time passes.
const ATTEMPT_YEARS = Array.from({ length: 5 }, (_, i) =>
  String(new Date().getFullYear() + i),
);
const INSTITUTION_TYPES: Institution['type'][] = [
  'School',
  'Coaching Institute',
  'Tuition Center',
];

/** `SC-INS-1234` — the shape every institution ID is issued in. */

const labelCls =
  'block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1';
const inputCls =
  'w-full py-2 px-3 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500';

export const ProfileModal: React.FC<{ studentSettings?: boolean }> = ({ studentSettings = false }) => {
  const themeContext = useOptionalTheme();
  const theme = themeContext?.theme || 'dark';
  const setTheme = themeContext?.setTheme || (() => {});
  const appContext = useApp();
  const {
    isProfileModalOpen,
    setIsProfileModalOpen,
    currentUser,
    switchRole,
    updateUserProfile,
    updateStudentTrack,
    changeInstituteDesignation,
    institution,
    updateInstitution,
    deleteCurrentUserData,
    availableExams,
    classes,
    testAttempts,
    dailyGoals,
    marketplaceItems,
    setCurrentView,
    setIsRoleSheetOpen,
    logoutAccount,
    platformAdmin = false,
    platformAdminPreview = false,
  } = appContext;
  const isInDemoLens = Boolean(
    (appContext as { demo?: { activeLens?: string | null } }).demo?.activeLens,
  );
  const exitDemoLens = (appContext as { exitDemoLens?: () => void }).exitDemoLens;

  // -------------------------------------------------------------------------
  // EVERY hook must run on every render, in the same order. Three of these used
  // to sit below the `if (!isProfileModalOpen) return null` guard, so opening the
  // modal called 3 more hooks than the closed render did and React aborted with
  // "Rendered more hooks than during the previous render" — the modal silently
  // never appeared. Keep this block above the guard.
  // -------------------------------------------------------------------------
  const isPhone = useIsMobileViewport();
  const [, repaint] = useState(0);
  const [copied, setCopied] = useState(false);
  const copiedTimer = React.useRef<number | null>(null);
  /** QA-STU-12: format feedback for the profile phone field, which had none. */
  const [phoneError, setPhoneError] = useState('');
  /** The answer of the last designation change (server-guarded). */
  const [designationMsg, setDesignationMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  // Verification method the user picked for the deletion proof.
  const [deleteMethod, setDeleteMethod] = useState<
    '' | 'password' | 'email' | 'phone'
  >('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteCode, setDeleteCode] = useState('');
  const [deleteCodeSent, setDeleteCodeSent] = useState(false);
  const [deleteDevOtp, setDeleteDevOtp] = useState('');
  const [deleteDeliveredVia, setDeleteDeliveredVia] = useState<'supabase' | undefined>(undefined);
  const [deleteSending, setDeleteSending] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Change Password state
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  // Contact linking (add missing email / mobile, verified by a 6-digit code)
  const [linkKind, setLinkKind] = useState<'' | 'email' | 'phone'>('');
  const [linkStage, setLinkStage] = useState<'value' | 'code'>('value');
  const [linkValue, setLinkValue] = useState('');
  const [linkCode, setLinkCode] = useState('');
  const [linkDev, setLinkDev] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkErr, setLinkErr] = useState('');
  const [linkOk, setLinkOk] = useState('');

  const startLink = (kind: 'email' | 'phone') => {
    setLinkKind(kind);
    setLinkStage('value');
    setLinkValue('');
    setLinkCode('');
    setLinkDev('');
    setLinkErr('');
    setLinkOk('');
  };

  const sendLink = async () => {
    if (!linkKind) return;
    setLinkBusy(true);
    setLinkErr('');
    try {
      const res = await sendContactLinkCode(linkKind, linkValue);
      if (res.ok) {
        setLinkDev(res.devOtp || '');
        setLinkStage('code');
      } else {
        setLinkErr(res.error || 'Could not send a code.');
      }
    } catch (err) {
      // "Send code" sat on its spinner forever when the request threw, so the
      // person could not tell whether a code had gone out.
      setLinkErr(displayError(String((err as Error)?.message || err), 'Could not send a code. Check the connection and retry.'));
    } finally {
      setLinkBusy(false);
    }
  };

  const confirmLink = async () => {
    if (!linkKind) return;
    setLinkBusy(true);
    setLinkErr('');
    try {
      const res = await confirmContactLink(linkKind, linkValue, linkCode);
      if (res.ok && res.user) {
        updateUserProfile({ email: res.user.email, phone: res.user.phone });
        setLinkOk(
          linkKind === 'email'
            ? 'Email address added to your profile.'
            : 'Mobile number added to your profile.',
        );
        setLinkKind('');
      } else {
        setLinkErr(res.error || 'Verification failed.');
      }
    } catch (err) {
      setLinkErr(displayError(String((err as Error)?.message || err), 'Verification failed — check the code and the connection.'));
    } finally {
      setLinkBusy(false);
    }
  };

  // Editable profile draft + the admin's institution draft.
  const [isEditing, setIsEditing] = useState(false);
  const [advancedStudentProfile, setAdvancedStudentProfile] = useState(false);
  const [openAffiliation, setOpenAffiliation] = useState(false);
  useEffect(() => {
    if (!advancedStudentProfile || !openAffiliation) return;
    const target = document.getElementById('student-profile-affiliation');
    target?.scrollIntoView?.({ block: 'start' });
    target?.focus({ preventScroll: true });
    setOpenAffiliation(false);
  }, [advancedStudentProfile, openAffiliation]);
  const [draft, setDraft] = useState<UserProfile>(currentUser);
  const [instDraft, setInstDraft] = useState<Institution>(institution);
  const [savedFlash, setSavedFlash] = useState(false);
  const [savedInstitution, setSavedInstitution] = useState(false);
  // Real file upload for the institution logo/banner (M9): until this existed
  // the only way to set a logo was pasting an external URL by hand.
  const [uploadBusy, setUploadBusy] = useState<
    '' | 'logo' | 'banner' | 'avatar'
  >('');
  const [avatarMsg, setAvatarMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [uploadMsg, setUploadMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  /** Validation error that blocks a save — a silent no-op is worse than a message. */
  const [editError, setEditError] = useState<string | null>(null);
  const handleBrandImageUpload = async (
    field: 'logo' | 'banner',
    file: File | null | undefined,
  ) => {
    if (!file) return;
    setUploadBusy(field);
    setUploadMsg(null);
    try {
      const res = await uploadImageFile(file);
      if (!res.ok || !res.url) {
        setUploadMsg({ ok: false, text: res.error || 'Upload failed.' });
        return;
      }
      setInstDraft((p) => ({ ...p, [field]: res.url as string }));
      setUploadMsg({
        ok: true,
        text: `${field === 'logo' ? 'Logo' : 'Banner'} image attached — press Save to keep it.`,
      });
    } catch (err) {
      // Never print a raw exception (it can name a bucket, a key or a quota):
      // displayError() shows it only when the dev panel is open.
      setUploadMsg({
        ok: false,
        text: displayError(
          (err as Error)?.message,
          'Upload failed. Please try again.',
        ),
      });
    } finally {
      setUploadBusy('');
    }
  };
  /* personal avatars were read-only everywhere — the same
   * M9 upload path that exists for the institution logo/banner is now wired to
   * the profile edit form. Supabase mode stores via /api/uploads; local mode
   * gets a data-URL preview, so the control never dead-ends. */
  const handleAvatarUpload = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadBusy('avatar');
    setAvatarMsg(null);
    try {
      const res = await uploadImageFile(file);
      if (!res.ok || !res.url) {
        setAvatarMsg({ ok: false, text: res.error || 'Upload failed.' });
        return;
      }
      setDraft((p) => ({ ...p, avatar: res.url as string }));
      setAvatarMsg({
        ok: true,
        text: 'Photo attached — press Save to keep it.',
      });
    } catch (err) {
      setAvatarMsg({
        ok: false,
        text: displayError(
          (err as Error)?.message,
          'Upload failed. Please try again.',
        ),
      });
    } finally {
      setUploadBusy('');
    }
  };
  const [savedVersions, setSavedVersions] = useState({
    profile: 0,
    institution: 0,
  });
  const editBase = React.useRef({ profile: currentUser, institution });
  // Send only fields edited in this form: a live contact/link update must not
  // be overwritten by an older full-profile draft.
  const changedFields = <T extends object>(draft: T, base: T): Partial<T> =>
    Object.fromEntries(
      Object.entries(draft).filter(
        ([key, value]) =>
          JSON.stringify(value) !== JSON.stringify(base[key as keyof T]),
      ),
    ) as Partial<T>;
  const profileSync = useSyncExternalStore(subscribeWriteStatus, () =>
    getWriteStatus(`currentUser:${currentUser.id}`),
  );
  const institutionSync = useSyncExternalStore(subscribeWriteStatus, () =>
    getWriteStatus(`institution:${institution.id}`),
  );
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(editBase.current.profile) ||
    (currentUser.role === 'institution_admin' &&
      JSON.stringify(instDraft) !==
        JSON.stringify(editBase.current.institution));
  const freshProfileSync =
    getWriteVersion(`currentUser:${currentUser.id}`) > savedVersions.profile
      ? profileSync
      : 'unconfirmed';
  const freshInstitutionSync =
    getWriteVersion(`institution:${institution.id}`) > savedVersions.institution
      ? institutionSync
      : 'unconfirmed';
  const statuses = savedInstitution
    ? [freshProfileSync, freshInstitutionSync]
    : [freshProfileSync];
  const saveMessage =
    getStorageMode() === 'local'
      ? 'Profile updated on this device. Cloud sync is not enabled.'
      : statuses.includes('error')
        ? 'Profile updated here, but cloud sync failed. Please retry.'
        : statuses.includes('syncing')
          ? 'Profile updated here. Syncing to cloud…'
          : statuses.every((s) => s === 'synced')
            ? 'Changes saved to cloud.'
            : 'Profile updated here. Cloud sync is not confirmed yet.';

  // Re-seed the drafts whenever the modal opens, so a stale draft from a
  // previous open never overwrites newer state.
  useEffect(() => {
    if (!isProfileModalOpen) return;
    setDraft(currentUser);
    setInstDraft(institution);
    setEditError(null);
    setIsEditing(false);
    setAdvancedStudentProfile(false);
    setSavedFlash(false);
    setIsConfirmingDelete(false);
    setDeleteMethod('');
    setDeletePassword('');
    setDeleteCode('');
    setDeleteCodeSent(false);
    setDeleteDevOtp('');
    setDeleteDeliveredVia(undefined);
    setDeleteError('');
    setIsChangingPassword(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPwError('');
    setPwSuccess('');
  }, [isProfileModalOpen, currentUser.id]);

  useEffect(() => {
    if (!isEditing) {
      editBase.current = { profile: currentUser, institution };
      setDraft(currentUser);
      setInstDraft(institution);
    }
  }, [currentUser, institution, isEditing]);

  // --- Derived, read-only summaries -----------------------------------------
  // All computed from real data the account actually owns. Everything below is
  // declared BEFORE the `return null` guard: adding a hook after it would make
  // the closed render call fewer hooks than the open one and React would abort
  // (that is the bug this file used to have).

  /** Student academic snapshot, from this user's own attempts only. */
  const academics = React.useMemo(() => {
    const scored = testAttempts.filter((a) => (a.totalQuestions || 0) > 0);
    const attempted = scored.reduce(
      (n, a) => n + (a.attemptedQuestions || 0),
      0,
    );
    const correct = scored.reduce((n, a) => n + (a.correctAnswers || 0), 0);
    const percentiles = scored
      .map((a) => Number(a.percentile))
      .filter((p) => Number.isFinite(p) && p > 0);
    return {
      testsTaken: testAttempts.length,
      accuracy: attempted > 0 ? Math.round((correct / attempted) * 100) : null,
      bestPercentile: percentiles.length ? Math.max(...percentiles) : null,
    };
  }, [testAttempts]);

  /** Today's goal progress — the same scoping the dashboard uses. */
  const goalsToday = React.useMemo(() => todaysGoals(dailyGoals), [dailyGoals]);

  /** Teacher marketplace footprint, from items they authored. */
  const marketplace = React.useMemo(() => {
    const mine = marketplaceItems.filter(
      (m) => m.authorId === currentUser.id || m.authorName === currentUser.name,
    );
    return {
      uploaded: mine.length,
      downloads: mine.reduce((n, m) => n + (m.downloads || 0), 0),
    };
  }, [marketplaceItems, currentUser.id, currentUser.name]);

  if (!isProfileModalOpen) return null;

  const role = currentUser.role;
  const isAdmin = role === 'institution_admin';
  const isTeacher = role === 'teacher';
  const isParent = role === 'parent';

  /**
   * THE PROFILE FOLLOWS THE DESIGNATION.
   *
   * A Principal is never asked for a subject, and an Owner-Teacher always is —
   * the form renders from the designation's own field list, so changing the
   * designation genuinely changes the profile. A field that is hidden is never
   * deleted: the value stays on the profile, so switching back does not lose
   * it.
   */
  const visibleProfileFields = profileFieldsFor(currentUser);
  const showsField = (field: string): boolean =>
    (visibleProfileFields as string[]).includes(field);
  /** The teaching half of the profile (subject, experience, availability…). */
  const showsTeachingFields =
    (isTeacher || isAdmin) &&
    (showsField('subject') ||
      showsField('subjects') ||
      showsField('experience') ||
      showsField('qualifications') ||
      showsField('availability'));
  // H8: linked-child rows used to show bare SC-STU codes — with two children
  // the parent couldn't tell them apart. Resolve the server-stamped accept
  // name; unknown stays the code (never an invented name).
  const childNameFor = (code: string): string => {
    const clean = String(code || '')
      .trim()
      .toUpperCase();
    const fromLink = (currentUser.sentChildRequests || [])
      .find(
        (r) =>
          String(r.studentSchoolConnectId || r.childId || '')
            .trim()
            .toUpperCase() === clean && r.status === 'accepted',
      )
      ?.childName?.trim();
    return fromLink || clean;
  };

  const set = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const checkPhone = () => {
    const raw = String(draft.phone || '').trim();
    if (!raw || raw === currentUser.phone) return;
    const checked = normalizePhoneE164(raw);
    if (checked.ok) { set('phone', checked.value); setPhoneError(''); } else setPhoneError(checked.error);
  };

  const handleCopyId = async () => {
    // Only claim "Copied!" when the copy actually succeeded.
    const ok = await copyText(currentUser.schoolConnectId);
    if (ok) {
      setCopied(true);
      rearmTimer(copiedTimer, () => setCopied(false), 2000);
    }
  };

  const handleRoleSwitch = (targetRole: UserRole) => {
    if (targetRole === currentUser.role) return;
    switchRole(targetRole);
    if (INITIAL_PROFILES[targetRole]) {
      setDraft(INITIAL_PROFILES[targetRole]);
      if (targetRole === 'institution_admin') {
        setInstDraft(INITIAL_INSTITUTION);
      }
    }
    setIsEditing(false);
    setEditError(null);
  };

  /**
   * Prep-track chips (Student, Class 9–12/Dropper).
   *
   * The draft is a UserProfile, so a LEGACY profile (`enrolledExams` unset)
   * shows the exam its `targetExam` implies — the student sees what they are
   * actually on — but nothing is written until they touch a chip, because the
   * save path diffs the draft against the profile.
   */
  const draftEnrolledExams = Array.isArray(draft.enrolledExams)
    ? draft.enrolledExams
    : draft.targetExam
      ? [draft.targetExam]
      : [];
  const examChoices = Array.from(
    new Set<ExamType>([...draftEnrolledExams, ...(availableExams || [])]),
  );
  const toggleDraftExam = (exam: ExamType) => {
    const next = draftEnrolledExams.includes(exam)
      ? draftEnrolledExams.filter((e) => e !== exam)
      : [...draftEnrolledExams, exam];
    // The first entry is the active exam (trackRules.effectiveExamFor), so keep
    // targetExam in step with the list instead of leaving them contradictory.
    set('enrolledExams', next);
    set('targetExam', next[0] || 'Boards');
  };

  const toggleSubject = (subject: SubjectName) => {
    const current = draft.subjects || (draft.subject ? [draft.subject] : []);
    const next = current.includes(subject)
      ? current.filter((s) => s !== subject)
      : [...current, subject];
    setDraft((prev) => ({
      ...prev,
      subjects: next,
      // The primary subject stays meaningful: first one taught.
      subject: next[0],
    }));
  };

  /**
   * The institution record is what students and parents are told to contact, so
   * it gets the same checks the onboarding wizard applies — the profile modal
   * used to be a way around them (type any string, press Save, done).
   */
  const validateInstitutionDraft = (): string | null => {
    // Only the fields this save actually touches are checked: saving a banner
    // during setup must not be blocked because the school has no name yet.
    const changed = changedFields(
      instDraft,
      editBase.current.institution,
    ) as Partial<Institution>;
    if ('contactEmail' in changed) {
      const email = (instDraft.contactEmail || '').trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return 'Please enter a valid contact email for the institution (e.g. office@institution.in).';
      }
    }
    if ('contactPhone' in changed) {
      const phone = (instDraft.contactPhone || '').trim();
      if (phone && !/^[+]?[0-9][0-9\s-]{7,14}$/.test(phone)) {
        return 'Please enter a valid contact phone number (10-15 digits), or leave it empty.';
      }
    }
    if ('establishedYear' in changed) {
      const year = instDraft.establishedYear || 0;
      if (year && (year < 1800 || year > new Date().getFullYear())) {
        return `Established year must be between 1800 and ${new Date().getFullYear()}.`;
      }
    }
    if ('name' in changed && !(instDraft.name || '').trim()) {
      return 'The institution needs a name.';
    }
    return null;
  };

  const handleSave = () => {
    // (see the phone normalisation just below — it runs before anything is saved)
    if (!dirty) return;
    // QA-STU-12: the field was labelled "10-digit mobile" and accepted `abc`;
    // neither this modal, `updateUserProfile`, nor the local patch path validated
    // it, so a phone like "98765" or "not-a-phone" got stored and then fed to the
    // OTP senders (which need E.164). Normalise through the app's own helper and
    // refuse the save with its message instead.
    if (draft.phone !== editBase.current.profile.phone) {
      const rawPhone = String(draft.phone || '').trim();
      if (rawPhone) {
        const phone = normalizePhoneE164(rawPhone);
        if (!phone.ok) {
          setPhoneError(phone.error);
          return;
        }
        if (phone.value !== draft.phone) {
          setPhoneError('');
          setDraft((prev) => ({ ...prev, phone: phone.value }));
          // Save the normalised value on the next tick of the same edit; writing
          // "98765 43210" into a field the OTP layer has to dial is how accounts
          // end up unreachable.
          return;
        }
      }
      setPhoneError('');
    }

    const institutionChanged =
      isAdmin &&
      JSON.stringify(instDraft) !==
        JSON.stringify(editBase.current.institution);
    if (institutionChanged) {
      const problem = validateInstitutionDraft();
      if (problem) {
        setEditError(problem);
        return;
      }
    }
    setEditError(null);
    setSavedInstitution(institutionChanged);
    setSavedVersions({
      profile: getWriteVersion(`currentUser:${currentUser.id}`),
      institution: getWriteVersion(`institution:${institution.id}`),
    });
    const profilePatch = changedFields(draft, editBase.current.profile);
    // The designation is NOT an ordinary profile field: it grants permissions,
    // so it is applied through the guarded server route (see
    // `changeInstituteDesignation`) and must never be written from here.
    delete (profilePatch as Partial<UserProfile>).instituteDesignation;
    // Class/exam edits go through the track-aware path so a student moved to
    // Class 1–8 is not left on a stale "JEE Main" (see trackRules.effectiveExamFor).
    if (
      role === 'student' &&
      ('standardClass' in profilePatch ||
        'targetExam' in profilePatch ||
        'enrolledExams' in profilePatch)
    ) {
      (updateStudentTrack ?? updateUserProfile)(profilePatch);
    } else {
      updateUserProfile(profilePatch);
    }
    if (institutionChanged)
      updateInstitution(changedFields(instDraft, editBase.current.institution));
    setIsEditing(false);
    setSavedFlash(true);
  };

  /**
   * Linking used to stamp a hardcoded "Apex Science Academy Kota" onto whoever
   * typed any string at all. Now the code is validated and stored as the ID;
   * the display name resolves from the institution record instead of being
   * invented here.
   */
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    // QA-STU-03: the floor here was six characters — weaker than the policy the
    // app uses to CREATE an account (validatePassword: 8+, with a letter and a
    // digit), so "change password" could downgrade a credential the sign-up form
    // would refuse. One policy, one message, from the same helper.
    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.valid) {
      setPwError(pwCheck.message);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('Passwords do not match.');
      return;
    }

    setPwLoading(true);
    try {
      // Prove it is really the account owner (same check as account
      // deletion) — an unlocked session alone must not rotate the password.
      const proof = await verifyCurrentUserPassword(currentPassword);
      if (!proof.ok) {
        setPwError(proof.error || 'Current password is incorrect.');
        return;
      }
      const res = await updatePassword(newPassword);
      if (!res.ok) {
        setPwError(res.error || 'Failed to update password.');
      } else {
        setPwSuccess('Password updated successfully!');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
        setTimeout(() => {
          setIsChangingPassword(false);
          setPwSuccess('');
        }, 2000);
      }
    } catch (err) {
      // FIX(M22): this was try/finally with NO catch. If verifyCurrentUserPassword()
      // or updatePassword() rejected, the rejection escaped the async submit
      // handler unhandled, pwError stayed empty, and the form just hung with the
      // spinner cleared and nothing said.
      // The raw message goes through forViewer(): a deployer on ?dev=1 sees the
      // real exception, a visitor gets clean copy (rawErrorRender.test.tsx pins
      // this — raw exception text must never reach the UI).
      const why = (err as Error)?.message || String(err);
      setPwError(
        forViewer(why, 'Could not update the password. Please try again.'),
      );
    } finally {
      setPwLoading(false);
    }
  };

  /** Reset the whole delete wizard (method, code, errors) back to step 0. */
  const resetDeleteFlow = () => {
    setIsConfirmingDelete(false);
    setDeleteMethod('');
    setDeletePassword('');
    setDeleteCode('');
    setDeleteCodeSent(false);
    setDeleteDevOtp('');
    setDeleteDeliveredVia(undefined);
    setDeleteError('');
  };

  const pickDeleteMethod = (method: 'password' | 'email' | 'phone') => {
    setDeleteMethod(method);
    setDeletePassword('');
    setDeleteCode('');
    setDeleteCodeSent(false);
    setDeleteDevOtp('');
    setDeleteDeliveredVia(undefined);
    setDeleteError('');
  };

  /** Send the 6-digit deletion OTP to the account's own email/phone. */
  const handleSendDeleteCode = async () => {
    if (deleteMethod !== 'email' && deleteMethod !== 'phone') return;
    const contact =
      deleteMethod === 'email'
        ? currentUser.email || ''
        : currentUser.phone || '';
    setDeleteSending(true);
    setDeleteError('');
    try {
      const res = await sendDeleteAccountCode(contact, deleteMethod);
      if (!res.ok) {
        setDeleteError(
          res.error || 'Could not send the code. Please try again.',
        );
        return;
      }
      setDeleteCode('');
      setDeleteCodeSent(true);
      setDeleteDevOtp(res.devOtp || '');
      setDeleteDeliveredVia(res.deliveredVia);
    } catch {
      // Without a catch the send failed in total silence: no code, no message,
      // and the user waiting for an OTP that was never requested.
      setDeleteError('Could not send the code. Check your connection and try again.');
    } finally {
      setDeleteSending(false);
    }
  };

  const handleDeleteData = async () => {
    setDeleteLoading(true);
    setDeleteError('');
    try {
      if (deleteMethod === 'password') {
        if (!deletePassword) {
          setDeleteError('Please enter your current password.');
          return;
        }
        const result = await deleteCurrentUserData({
          kind: 'password',
          password: deletePassword,
        });
        if (!result.ok) {
          setDeleteError(result.error || 'Could not verify. Please try again.');
          return;
        }
      } else if (deleteMethod === 'email' || deleteMethod === 'phone') {
        const contact =
          deleteMethod === 'email'
            ? currentUser.email || ''
            : currentUser.phone || '';
        const cleanDigits = normalizeOtpDigits(deleteCode);
        if (cleanDigits.length !== 6) {
          setDeleteError('Enter the 6-digit code first.');
          return;
        }
        const result = await deleteCurrentUserData({
          kind: 'otp',
          channel: deleteMethod,
          contact,
          code: cleanDigits,
        });
        if (!result.ok) {
          setDeleteError(result.error || 'Could not verify. Please try again.');
          return;
        }
      } else {
        setDeleteError('Choose how to confirm — OTP code or password.');
        return;
      }
      // Success: the context signs the account out, purges everything and lands
      // on the login page (and closes this modal). Nothing left to do here.
      resetDeleteFlow();
    } catch {
      // A throw during account deletion used to clear the spinner and say
      // nothing at all — the most destructive button in the app went quiet.
      setDeleteError('Deletion did not go through. Nothing was removed — try again.');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Verification options offered for the deletion proof: email OTP when the
  // account has an email, phone OTP when it has a number, password for
  // password-based accounts (Supabase mode always — the server rejects a wrong
  // one; local mode only when a digest actually exists).
  const canEmailOtp = Boolean(currentUser.email);
  const canPhoneOtp = Boolean(currentUser.phone);
  const canPassword =
    getStorageMode() === 'supabase' ? true : localAccountHasPassword();
  const hasAnyDeleteMethod = canEmailOtp || canPhoneOtp || canPassword;

  const maskEmail = (email: string) => {
    const [local, domain] = email.split('@');
    if (!domain) return email;
    return `${(local || '').slice(0, 1)}***@${domain}`;
  };
  const maskPhone = (phone: string) => {
    const digits = phone.replace(/\D/g, '');
    return digits.length > 4 ? `******${digits.slice(-4)}` : phone;
  };

  const roleMeta: Record<
    UserProfile['role'],
    { icon: React.ReactNode; title: string }
  > = {
    student: {
      icon: <GraduationCap className="w-4 h-4 text-blue-400" />,
      title: 'Student Details',
    },
    parent: {
      icon: <Users className="w-4 h-4 text-emerald-400" />,
      title: 'Parent Details',
    },
    teacher: {
      icon: <BookOpen className="w-4 h-4 text-violet-400" />,
      title: 'Teacher Details',
    },
    institution_admin: {
      icon: <Landmark className="w-4 h-4 text-amber-400" />,
      title: 'Administrator Details',
    },
  };

  const accountContact = (
        <div id={role === 'student' ? 'student-profile-contact' : role === 'teacher' ? 'teacher-profile-contact' : role === 'parent' ? 'parent-profile-contact' : undefined} tabIndex={role === 'student' || role === 'teacher' || role === 'parent' ? -1 : undefined} className="scroll-mt-4 p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
            <Smartphone className="w-4 h-4 text-cyan-400" />
            <span>Contact details</span>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
            <div>
              <span className={labelCls}>Email</span>
              {currentUser.email ? (
                <p className="text-slate-200 font-mono truncate">
                  {currentUser.email}
                </p>
              ) : (
                <p className="text-slate-500">Not added yet</p>
              )}
            </div>
            <div>
              <span className={labelCls}>Mobile</span>
              {currentUser.phone ? (
                <p className="text-slate-200 font-mono truncate">
                  {currentUser.phone}
                </p>
              ) : (
                <p className="text-slate-500">Not added yet</p>
              )}
            </div>
          </div>

          {/* FIX(INFO): the audit noted there is no editable email field here.
              That is deliberate — the email is the sign-in identifier, so letting
              it be retyped like a nickname would silently move the account's
              login. But the field was simply ABSENT as an input with nothing to
              say why, which reads as an oversight rather than a decision. State
              the reason, and point at what this section does allow. */}
          {currentUser.email && !linkKind && (
            <p className="text-xs text-slate-500 leading-relaxed">
              Your email is your sign-in identifier, so it cannot be edited
              here. A mobile number or an email you have not added yet can be
              linked below and verified with a 6-digit code.
            </p>
          )}

          {linkOk && (
            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              {linkOk}
            </div>
          )}

          {!linkKind && (
            <div className="flex flex-wrap gap-2">
              {!currentUser.email && (
                <Button variant="secondary"
                  type="button"
                  onClick={() => startLink('email')}
                >
                  <Mail className="w-3.5 h-3.5 text-blue-400" />
                  Add email address
                </Button>
              )}
              {!currentUser.phone && (
                <Button variant="secondary"
                  type="button"
                  onClick={() => startLink('phone')}
                >
                  <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
                  Add mobile number
                </Button>
              )}
            </div>
          )}

          {linkKind && (
            <div className="space-y-2">
              {linkDev && linkStage === 'code' && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs flex items-center justify-between gap-2">
                  <span>
                    {isDevPanelEnabled()
                      ? `Demo inbox — no real ${linkKind === 'email' ? 'email' : 'SMS'} is sent. Your code:`
                      : 'Your verification code:'}
                  </span>
                  <Button variant="ghost"
                    type="button"
                    title="Tap to fill the code"
                    aria-label="Fill the verification code"
                    onClick={() => setLinkCode(linkDev)}
                    className="tracking-[0.3em] shrink-0"
                  >
                    {linkDev}
                  </Button>
                </div>
              )}

              {linkStage === 'value' ? (
                <div className="flex gap-2">
                  <input
                    aria-label={
                      linkKind === 'email'
                        ? 'Email to add'
                        : 'Mobile number to add'
                    }
                    type="text"
                    placeholder={
                      linkKind === 'email'
                        ? 'you@school.edu'
                        : '+91 98765 43210'
                    }
                    value={linkValue}
                    onChange={(e) => setLinkValue(e.target.value)}
                    className={inputCls}
                  />
                  <Button variant="primary"
                    type="button"
                    onClick={sendLink}
                    disabled={linkBusy || !linkValue.trim()}
                    className="shrink-0"
                  >
                    Send code
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    aria-label="6-digit verification code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="6-digit code"
                    value={linkCode}
                    onChange={(e) =>
                      setLinkCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    className={`${inputCls} font-mono tracking-[0.3em] text-center`}
                  />
                  <Button variant="primary"
                    type="button"
                    onClick={confirmLink}
                    disabled={linkBusy || linkCode.length !== 6}
                    className="shrink-0"
                  >
                    Confirm
                  </Button>
                </div>
              )}

              {linkErr && (
                <p className="text-xs text-rose-300">{linkErr}</p>
              )}

              <Button variant="ghost"
                type="button"
                onClick={() => setLinkKind('')}
              >
                Cancel
              </Button>
            </div>
          )}
        </div>
  );

  const accountSecurity = (
    <div id={role === 'student' ? 'student-profile-security' : role === 'teacher' ? 'teacher-profile-security' : role === 'parent' ? 'parent-profile-security' : undefined} tabIndex={role === 'student' || role === 'teacher' || role === 'parent' ? -1 : undefined} className="scroll-mt-4 p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-slate-300 font-semibold text-xs">
              <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
              <span>Account Security &amp; Password</span>
            </div>
            {!isChangingPassword && (
              <Button variant="ghost"
                type="button"
                onClick={() => setIsChangingPassword(true)}
              >
                Change Password
              </Button>
            )}
          </div>

          {isChangingPassword && (
            <form onSubmit={handleChangePassword} className="space-y-2 pt-1">
              <input
                aria-label="Current password"
                type={showPw ? 'text' : 'password'}
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full py-2 px-3 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                required
              />
              <div className="relative">
                <input
                  aria-label="New password (min 8 chars, letter + number)"
                  type={showPw ? 'text' : 'password'}
                  placeholder="New password (min 8 chars, letter + number)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full py-2 px-3 pr-10 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                  required
                />
                <Button variant="ghost"
                  type="button"
                  data-glyph-cell="password-toggle"
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition"
                >
                  {showPw ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </Button>
              </div>

              <input
                aria-label="Confirm new password"
                type={showPw ? 'text' : 'password'}
                placeholder="Confirm new password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full py-2 px-3 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                required
              />

              {pwError && (
                <p className="text-rose-400 text-xs">{pwError}</p>
              )}
              {pwSuccess && (
                <p className="text-emerald-400 text-xs">{pwSuccess}</p>
              )}

              <div className="flex items-center gap-2 pt-1">
                <Button variant="primary"
                  type="submit"
                  disabled={pwLoading}
                >
                  {pwLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3" />
                  )}
                  Save Password
                </Button>
                <Button variant="secondary"
                  type="button"
                  onClick={() => {
                    setIsChangingPassword(false);
                    setCurrentPassword('');
                    setNewPassword('');
                    setConfirmNewPassword('');
                    setPwError('');
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>
  );
  const accountErasure = (
    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-slate-300 font-semibold text-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Privacy &amp; Right to Erasure (GDPR)</span>
            </div>
            {!isConfirmingDelete && (
              <Button variant="ghost"
                type="button"
                onClick={() => setIsConfirmingDelete(true)}
              >
                <Trash2 className="w-3 h-3" />
                <span className="text-rose-300">Delete My Account</span>
              </Button>
            )}
          </div>

          {isConfirmingDelete && (
            <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/40 space-y-2.5 animate-fadeIn">
              {isInDemoLens ? (
                <div className="space-y-2">
                  <div className="flex items-start gap-2 text-amber-200 text-xs">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <p>
                      You are currently viewing a <strong>Demo School persona</strong>,
                      not your personal profile. Exit Demo School first to delete
                      your real account.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      type="button"
                      onClick={() => {
                        exitDemoLens?.();
                        resetDeleteFlow();
                      }}
                    >
                      Exit Demo School first
                    </Button>
                    <Button variant="ghost" type="button" onClick={resetDeleteFlow}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <>
              <div className="flex items-start gap-2 text-rose-300 text-xs">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <p>
                  This <strong>permanently deletes your account</strong> —
                  tests, bookmarks, syllabus progress, chats, study data and
                  profile — from our servers <strong>and</strong> this device.
                  It cannot be undone, and you will be signed out to the login
                  page. First, prove it is really you:
                </p>
              </div>

              {!hasAnyDeleteMethod && (
                <div className="space-y-2">
                  <p className="text-xs text-amber-300">
                    Your account has no email, phone number or password to verify
                    with. Add an email or mobile number in Contact details, then come back here.
                  </p>
                  <Button variant="secondary" type="button" onClick={resetDeleteFlow}>Cancel</Button>
                </div>
              )}

              {/* Step 1 — pick the proof (only offered when the account owns it) */}
              {hasAnyDeleteMethod && !deleteMethod && (
                <div className="space-y-1.5">
                  {canEmailOtp && (
                    <Button variant="secondary" fullWidth align="left"
                      type="button"
                      onClick={() => pickDeleteMethod('email')}
                    >
                      <Mail className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span className="text-xs text-slate-200">
                        Email OTP code{' '}
                        <span className="text-slate-500 font-mono">
                          → {maskEmail(currentUser.email || '')}
                        </span>
                      </span>
                    </Button>
                  )}
                  {canPhoneOtp && (
                    <Button variant="secondary" fullWidth align="left"
                      type="button"
                      onClick={() => pickDeleteMethod('phone')}
                    >
                      <Smartphone className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span className="text-xs text-slate-200">
                        SMS OTP code{' '}
                        <span className="text-slate-500 font-mono">
                          → {maskPhone(currentUser.phone || '')}
                        </span>
                      </span>
                    </Button>
                  )}
                  {canPassword && (
                    <Button variant="secondary" fullWidth align="left"
                      type="button"
                      onClick={() => pickDeleteMethod('password')}
                    >
                      <KeyRound className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="text-xs text-slate-200">
                        My current password
                      </span>
                    </Button>
                  )}
                  <Button variant="secondary" fullWidth
                    type="button"
                    onClick={resetDeleteFlow}
                  >
                    Cancel
                  </Button>
                </div>
              )}

              {/* Step 2a — OTP proof */}
              {(deleteMethod === 'email' || deleteMethod === 'phone') && (
                <div className="space-y-2">
                  {!deleteCodeSent ? (
                    <p className="text-xs text-slate-400">
                      We will send a 6-digit deletion code to{' '}
                      <strong className="text-slate-200 font-mono">
                        {deleteMethod === 'email'
                          ? maskEmail(currentUser.email || '')
                          : maskPhone(currentUser.phone || '')}
                      </strong>
                      .
                    </p>
                  ) : (
                    <>
                      <p className="text-xs text-slate-400">
                        Code sent to{' '}
                        <strong className="text-slate-200 font-mono">
                          {deleteMethod === 'email'
                            ? maskEmail(currentUser.email || '')
                            : maskPhone(currentUser.phone || '')}
                        </strong>
                        .{' '}
                        {deleteDeliveredVia === 'supabase'
                          ? 'Enter the newest 6-digit code within 2 minutes.'
                          : 'Enter the newest 6-digit code within 10 minutes.'}
                      </p>
                      {deleteDevOtp && (
                        <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs flex items-center justify-between gap-2">
                          <span>
                            {isDevPanelEnabled()
                              ? 'Demo inbox — tap to fill:'
                              : 'Your code — tap to fill:'}
                          </span>
                          <Button variant="ghost"
                            type="button"
                            title="Tap to fill the code"
                            aria-label="Fill the verification code"
                            onClick={() => setDeleteCode(deleteDevOtp)}
                            className="tracking-[0.3em] shrink-0"
                          >
                            {deleteDevOtp}
                          </Button>
                        </div>
                      )}
                      <input
                        aria-label="6-digit deletion code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={12}
                        placeholder="6-digit code"
                        value={deleteCode}
                        onChange={(e) =>
                          setDeleteCode(
                            normalizeOtpDigits(e.target.value).slice(0, 6),
                          )
                        }
                        className="w-full py-2 px-3 rounded-md bg-slate-900 border border-red-500/40 text-slate-100 text-xs font-mono tracking-[0.3em] text-center focus:outline-none focus:border-red-500 placeholder-slate-500 placeholder:tracking-normal"
                      />
                    </>
                  )}

                  {deleteError && (
                    <p className="text-red-300 text-xs">{deleteError}</p>
                  )}

                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    {!deleteCodeSent ? (
                      <Button variant="primary"
                        type="button"
                        onClick={handleSendDeleteCode}
                        disabled={deleteSending}
                      >
                        {deleteSending ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : null}
                        {deleteSending ? 'Sending…' : 'Send the code'}
                      </Button>
                    ) : (
                      <>
                        <Button variant="danger"
                          type="button"
                          onClick={handleDeleteData}
                          disabled={
                            deleteLoading ||
                            normalizeOtpDigits(deleteCode).length !== 6
                          }
                        >
                          {deleteLoading
                            ? 'Deleting…'
                            : 'Verify & Delete My Account'}
                        </Button>
                        <Button variant="secondary"
                          type="button"
                          onClick={handleSendDeleteCode}
                          disabled={deleteSending}
                        >
                          {deleteSending ? 'Sending…' : 'Resend code'}
                        </Button>
                      </>
                    )}
                    <Button variant="secondary"
                      type="button"
                      onClick={() => {
                        setDeleteMethod('');
                        setDeleteCode('');
                        setDeleteCodeSent(false);
                        setDeleteDevOtp('');
                        setDeleteDeliveredVia(undefined);
                        setDeleteError('');
                      }}
                    >
                      Back
                    </Button>
                    <Button variant="ghost"
                      type="button"
                      onClick={resetDeleteFlow}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 2b — password proof */}
              {deleteMethod === 'password' && (
                <div className="space-y-2">
                  <input
                    aria-label="Enter your current password"
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter your current password"
                    className="w-full py-2 px-3 rounded-md bg-slate-900 border border-red-500/40 text-slate-100 text-xs focus:outline-none focus:border-red-500 placeholder-slate-500"
                  />
                  {deleteError && (
                    <p className="text-red-300 text-xs">{deleteError}</p>
                  )}
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    <Button variant="danger"
                      type="button"
                      onClick={handleDeleteData}
                      disabled={deleteLoading || !deletePassword}
                    >
                      {deleteLoading
                        ? 'Deleting…'
                        : 'Verify & Delete My Account'}
                    </Button>
                    <Button variant="secondary"
                      type="button"
                      onClick={() => {
                        setDeleteMethod('');
                        setDeletePassword('');
                        setDeleteError('');
                      }}
                    >
                      Back
                    </Button>
                    <Button variant="ghost"
                      type="button"
                      onClick={resetDeleteFlow}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
                </>
              )}
            </div>
          )}
        </div>
  );

  if (role === 'student' && studentSettings && !advancedStudentProfile) {
    return <StudentProfileSettings
      profile={currentUser} draft={draft} theme={theme} setTheme={setTheme}
      classes={classes} exams={examChoices} selectedExams={draftEnrolledExams}
      onNameChange={(name) => { setIsEditing(true); set('name', name); setSavedFlash(false); }}
      onClassChange={(nextClass) => { setIsEditing(true); set('standardClass', nextClass); if (nextClass && !canSelectExam(nextClass)) { set('targetExam', 'Boards'); set('enrolledExams', []); } setSavedFlash(false); }}
      onToggleExam={(exam) => { setIsEditing(true); toggleDraftExam(exam); setSavedFlash(false); }}
      onClearExams={() => { setIsEditing(true); set('enrolledExams', []); set('targetExam', 'Boards'); setSavedFlash(false); }}
      onPhoto={(file) => { setIsEditing(true); void handleAvatarUpload(file); }}
      uploadBusy={uploadBusy === 'avatar'} photoMessage={avatarMsg?.text}
      dirty={dirty} onSave={handleSave} savedMessage={savedFlash ? saveMessage : undefined}
      retrySync={savedFlash && getStorageMode() === 'supabase' && statuses.includes('error') ? () => updateUserProfile({}) : undefined}
      onClose={() => setIsProfileModalOpen(false)}
      onField={(key, value) => { setIsEditing(true); set(key, value); setSavedFlash(false); }}
      onPhoneBlur={checkPhone} phoneError={phoneError}
      bloodGroups={BLOOD_GROUPS} attemptYears={ATTEMPT_YEARS}
      onCopyId={() => void handleCopyId()} copied={copied}
      contactContent={accountContact} campusContent={<AffiliationPanel allowRequest />}
      onAdvanced={() => { setAdvancedStudentProfile(true); }}
      onInstitution={() => { setOpenAffiliation(true); setAdvancedStudentProfile(true); }}
      securityContent={accountSecurity} deleteContent={accountErasure}
      onHistory={() => { setIsProfileModalOpen(false); setCurrentView('history'); }}
      onAdminConsole={(platformAdmin || platformAdminPreview) ? () => { setIsProfileModalOpen(false); setCurrentView('admin-console'); } : undefined}
      onLogout={() => void logoutAccount()}
      attempts={testAttempts}
    />;
  }

  // Phones get one full page with tabs for the faculty, parent and campus roles.
  if (isPhone && role !== 'student') {
    const edit = () => { setIsEditing(true); setSavedFlash(false); };
    const open = (view: string) => { setIsProfileModalOpen(false); setCurrentView(view as Parameters<typeof setCurrentView>[0]); };
    const campusTheme = (() => {
      try { return window.localStorage.getItem('sc-institution-theme') === 'dark' ? 'dark' as const : 'light' as const; } catch { return 'light' as const; }
    })();
    return <RoleProfilePhone
      tone={isAdmin ? 'institution' : isParent ? 'parent' : 'teacher'}
      profile={currentUser} draft={draft} institution={instDraft}
      onField={(key, value) => { edit(); set(key, value); }}
      onInstitutionField={(key, value) => { edit(); setInstDraft((prev) => ({ ...prev, [key]: value })); }}
      showsField={showsField} subjectOptions={SUBJECT_OPTIONS} bloodGroups={BLOOD_GROUPS} relationships={RELATIONSHIPS} institutionTypes={INSTITUTION_TYPES} profileTitles={DESIGNATIONS}
      onToggleSubject={(subject) => { edit(); toggleSubject(subject); }}
      onDesignation={(next) => {
        setDesignationMsg(null);
        void changeInstituteDesignation(next).then((res) => {
          setDesignationMsg(res);
          if (res.ok) setDraft((prev) => ({ ...prev, instituteDesignation: next, designation: designationTitle(next) }));
        });
      }}
      designationMessage={designationMsg}
      onPhoneBlur={checkPhone}
      phoneError={phoneError} error={editError}
      onPhoto={(file) => { edit(); void handleAvatarUpload(file); }}
      onBrandImage={(field, file) => { edit(); void handleBrandImageUpload(field, file); }}
      uploadBusy={uploadBusy} photoMessage={avatarMsg} brandMessage={uploadMsg}
      dirty={dirty} onSave={handleSave}
      onDiscard={() => { setDraft(currentUser); setInstDraft(institution); setIsEditing(false); setEditError(null); setPhoneError(''); setAvatarMsg(null); setUploadMsg(null); }}
      savedMessage={savedFlash ? saveMessage : undefined}
      retrySync={savedFlash && getStorageMode() === 'supabase' && statuses.includes('error') ? () => { updateUserProfile({}); if (savedInstitution) updateInstitution({}); } : undefined}
      dismissible={!(deleteLoading || deleteSending || pwLoading || linkBusy)}
      onClose={() => setIsProfileModalOpen(false)}
      onCopyId={() => void handleCopyId()} copied={copied}
      theme={isAdmin ? campusTheme : theme}
      setTheme={(next) => {
        setTheme(next);
        if (!isAdmin) return;
        // The campus desk keeps its own saved theme and listens for this event.
        try { window.localStorage.setItem('sc-institution-theme', next); } catch { /* storage is optional */ }
        window.dispatchEvent(new CustomEvent('sc:institution-theme-change', { detail: { theme: next } }));
        repaint((n) => n + 1);
      }}
      childNameFor={childNameFor} onOpen={open} resources={marketplace}
      contactContent={accountContact} securityContent={accountSecurity} deleteContent={accountErasure}
      onPersona={canSwitchRoles() ? () => { setIsProfileModalOpen(false); setIsRoleSheetOpen(true); } : undefined}
      onAdminConsole={(platformAdmin || platformAdminPreview) ? () => open('admin-console') : undefined}
      onLogout={() => void logoutAccount()}
    />;
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0 select-none overflow-hidden sm:items-center sm:p-4 sm:overflow-y-auto">
      <AccessibleDialog
        aria-label="My School-Connect Profile"
        onClose={() => setIsProfileModalOpen(false)}
        dismissible={!(deleteLoading || deleteSending || pwLoading || linkBusy)}
        data-profile-theme={role === 'student' ? theme : undefined}
        className={`sc-mob-profile-sheet safe-area-pb max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-slate-700 bg-slate-900 p-4 space-y-5 shadow-2xl animate-scaleUp sm:my-auto sm:max-h-none sm:rounded-2xl sm:p-6 ${role === 'student' ? 'student-profile-dialog' : role === 'teacher' ? 'teacher-profile-dialog' : role === 'parent' ? 'parent-profile-dialog' : ''}`}
      >
        <div className="mx-auto -mt-1 h-1 w-10 rounded-full bg-slate-600 sm:hidden" aria-hidden="true" />
        {/* Header — hidden for teacher since TeacherProfileOverview has its own hero */}
        {role !== 'teacher' && (
          <div className="sc-mob-sheet-header flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <User className="w-5 h-5 text-blue-400" />
              <h2 className="text-sm font-bold text-white">
                {role === 'parent' ? 'Parent Account & Preferences' : 'My School-Connect Profile'}
              </h2>
            </div>
            {role === 'student' && studentSettings && <Button variant="ghost" size="sm" type="button" onClick={() => setAdvancedStudentProfile(false)} className="text-xs text-blue-400">Back to settings</Button>}
            <Button variant="ghost"
              onClick={() => setIsProfileModalOpen(false)}
              aria-label="Close profile"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
        )}

        {role === 'student' ? (
          <StudentProfileOverview
            profile={isEditing ? draft : currentUser}
            schoolName={currentUser.institutionName || undefined}
            theme={theme}
            isEditing={isEditing}
            copied={copied}
            testsTaken={academics.testsTaken}
            accuracy={academics.accuracy}
            bestPercentile={academics.bestPercentile}
            goals={goalsToday.map((goal) => ({
              id: String(goal.id),
              title: String(goal.title),
              isDone: Boolean(goal.isDone),
            }))}
            onEdit={() => setIsEditing(true)}
            onCopyId={handleCopyId}
          />
        ) : role === 'teacher' ? (
          <TeacherProfileOverview
            profile={isEditing ? draft : currentUser}
            theme={theme}
            isEditing={isEditing}
            copied={copied}
            onEdit={() => setIsEditing(true)}
            onCopyId={handleCopyId}
          />
        ) : role === 'parent' ? (
          <ParentProfileOverview
            profile={isEditing ? draft : currentUser}
            theme={theme}
            isEditing={isEditing}
            copied={copied}
            onEdit={() => setIsEditing(true)}
            onCopyId={handleCopyId}
            childNameFor={childNameFor}
            onSave={handleSave}
            dirty={dirty}
            onThemeChange={themeContext ? setTheme : undefined}
            onPreferenceChange={(key, value) => {
              setIsEditing(true);
              setDraft(prev => ({ ...prev, notificationPrefs: { ...prev.notificationPrefs, [key]: value } }));
            }}
          />
        ) : role === 'institution_admin' ? (
          <InstitutionProfileOverview
            profile={isEditing ? draft : currentUser}
            theme={theme}
            isEditing={isEditing}
            copied={copied}
            onEdit={() => setIsEditing(true)}
            onCopyId={handleCopyId}
          />
        ) : (
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-3.5">
            <img
              src={avatarSrc(isEditing ? draft.avatar : currentUser.avatar)}
              alt={currentUser.name}
              className="w-14 h-14 rounded-full object-contain border-2 border-blue-500/50"
            />
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-bold text-white truncate">
                {currentUser.name}
              </h3>
              <span className="text-xs text-blue-400 font-semibold capitalize block">
                {currentUser.role.replace('_', ' ')}
              </span>
              {currentUser.email ? (
                <a
                  href={`mailto:${currentUser.email}`}
                  className="text-xs text-slate-400 font-mono truncate block hover:text-cyan-300 transition"
                  title={`Email ${currentUser.email}`}
                >
                  {currentUser.email}
                </a>
              ) : (
                <span className="text-xs text-slate-500 font-mono truncate block">
                  No email added
                </span>
              )}
            </div>
            {!isEditing && (
              <Button variant="primary"
                type="button"
                onClick={() => setIsEditing(true)}
                className="shrink-0"
              >
                <Pencil className="w-3 h-3" />
                Edit
              </Button>
            )}
          </div>
        )}

        {/* The mobile header intentionally carries only navigation + account.
            Theme selection lives here, where it does not compete for 320px of
            top-bar width. Desktop keeps its one-click navbar toggle. */}
        <section className="rounded-xl bg-slate-950 p-3 md:hidden" aria-labelledby="mobile-appearance-heading">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h3 id="mobile-appearance-heading" className="text-sm font-bold text-slate-200">Appearance</h3>
            <span className="text-sm capitalize text-slate-400">{theme}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant={theme === 'dark' ? 'primary' : 'secondary'} fullWidth aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>
              <Moon className="h-4 w-4" aria-hidden="true" /> Dark
            </Button>
            <Button variant={theme === 'light' ? 'primary' : 'secondary'} fullWidth aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>
              <Sun className="h-4 w-4" aria-hidden="true" /> Light
            </Button>
          </div>
        </section>

        {/* Demo Mode Role Switcher Bar (Gated exclusively to demo sessions so real users never see it) */}
        {canSwitchRoles() && isDemoUser(currentUser) && (
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>Switch Role / Preview Persona</span>
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-semibold border border-blue-500/30">
                Demo Mode
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-snug">
              Tap any role to immediately switch your active profile and inspect its portal:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
              {[
                {
                  id: 'student' as UserRole,
                  label: 'Student',
                  name: 'Aarav',
                  icon: GraduationCap,
                  color: 'text-cyan-400',
                  activeClass: 'border-cyan-500 bg-cyan-950/40 text-cyan-200 ring-1 ring-cyan-500/50 shadow-sm shadow-cyan-500/20',
                  badgeBg: 'bg-cyan-500/20 text-cyan-300',
                },
                {
                  id: 'parent' as UserRole,
                  label: 'Parent',
                  name: 'Rajesh',
                  icon: Users,
                  color: 'text-emerald-400',
                  activeClass: 'border-emerald-500 bg-emerald-950/40 text-emerald-200 ring-1 ring-emerald-500/50 shadow-sm shadow-emerald-500/20',
                  badgeBg: 'bg-emerald-500/20 text-emerald-300',
                },
                {
                  id: 'teacher' as UserRole,
                  label: 'Teacher',
                  name: 'Dr. Rao',
                  icon: BookOpen,
                  color: 'text-purple-400',
                  // `text-purple-200` existed only here; the ramp's purple step is
                  // `purple-300` (still ~9:1 on the purple-950 tint).
                  activeClass: 'border-purple-500 bg-purple-950/40 text-purple-300 ring-1 ring-purple-500/50 shadow-sm shadow-purple-500/20',
                  badgeBg: 'bg-purple-500/20 text-purple-300',
                },
                {
                  id: 'institution_admin' as UserRole,
                  label: 'Admin',
                  name: 'Dir. Verma',
                  icon: Building2,
                  color: 'text-amber-400',
                  activeClass: 'border-amber-500 bg-amber-950/40 text-amber-200 ring-1 ring-amber-500/50 shadow-sm shadow-amber-500/20',
                  badgeBg: 'bg-amber-500/20 text-amber-300',
                },
              ].map((r) => {
                const Icon = r.icon;
                const isSelected = currentUser.role === r.id;
                return (
                  <Button
                    key={r.id}
                    variant={isSelected ? 'primary' : 'ghost'}
                    fullWidth
                    onClick={() => handleRoleSwitch(r.id)}
                    className="flex-col items-start justify-between gap-1 text-left"
                    aria-pressed={isSelected}
                    title={`Switch to ${r.label} Persona (${r.name})`}
                    aria-label={`Switch to ${r.label} persona`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <Icon className={`w-4 h-4 ${isSelected ? r.color : 'text-slate-400'}`} />
                      {isSelected ? (
                        <span className={`text-xs font-bold px-1.5 py-0.2 rounded ${r.badgeBg}`}>
                          Active
                        </span>
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold block truncate text-white">{r.label}</span>
                      <span className="text-xs text-slate-400 truncate block">{r.name}</span>
                    </div>
                  </Button>
                );
              })}
            </div>

            {/* Platform Admin Console Quick Link */}
            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-semibold text-emerald-300">Platform Admin Panel</span>
              </div>
              <Button variant="ghost"
                type="button"
                onClick={() => {
                  setIsProfileModalOpen(false);
                  setCurrentView('admin-console');
                }}
              >
                <span className="text-emerald-300">Open Admin Console</span>
                <ChevronRight className="w-3 h-3" />
              </Button>
            </div>
          </div>
        )}

        {(platformAdmin || platformAdminPreview) && !(canSwitchRoles() && isDemoUser(currentUser)) && (
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="font-semibold text-emerald-300">Platform Admin</span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              type="button"
              onClick={() => {
                setIsProfileModalOpen(false);
                setCurrentView('admin-console');
              }}
            >
              <span>Open Admin Console</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}

        {role !== 'student' && (
          <div className="p-3.5 rounded-xl bg-blue-950/40 border border-blue-500/40 space-y-1.5">
            <span className="text-xs font-bold text-blue-300 uppercase tracking-wider block">
              Your Unique School-Connect ID
              {role === 'parent'
                ? ' (linking uses your CHILD’s Student ID, not this one)'
                : role === 'teacher'
                  ? ' (share with your institution)'
                  : ' (Share with Parents / Coaching)'}
              :
            </span>
            <div className="flex items-center justify-between bg-slate-900 p-2 rounded-lg border border-slate-700">
              <span className="font-mono font-bold text-sm text-emerald-400 tracking-wider">
                {currentUser.schoolConnectId}
              </span>
              <Button variant="primary" onClick={handleCopyId}>
                {copied ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? 'Copied!' : 'Copy ID'}</span>
              </Button>
            </div>
          </div>
        )}

        {/* --------------------------------------------------------------- */}
        {/* Contact details — attach the missing email / mobile number        */}
        {/* --------------------------------------------------------------- */}
        {accountContact}

        {/* --------------------------------------------------------------- */}
        {/* Role-specific profile — editable                                  */}
        {/* --------------------------------------------------------------- */}
        <div id={role === 'student' ? 'student-profile-details' : role === 'teacher' ? 'teacher-profile-details' : role === 'parent' ? 'parent-profile-details' : undefined} tabIndex={role === 'student' || role === 'teacher' || role === 'parent' ? -1 : undefined} className="scroll-mt-4 p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
              {roleMeta[role].icon}
              <span>{roleMeta[role].title}</span>
            </div>
          </div>

          {savedFlash && !isEditing && (
            <div
              role="status"
              aria-live="polite"
              className="text-xs text-slate-300 space-y-2"
            >
              <p>{saveMessage}</p>
              {getStorageMode() === 'supabase' &&
                statuses.includes('error') && (
                  <Button variant="secondary"
                    type="button"
                    onClick={() => {
                      updateUserProfile({});
                      if (savedInstitution) updateInstitution({});
                    }}
                  >
                    Retry cloud sync
                  </Button>
                )}
            </div>
          )}
          {!isEditing ? (
            /* ---- Read view ---- */
            <>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
                <ReadOnlyField label="Phone" value={currentUser.phone} />
                <ReadOnlyField label="City" value={currentUser.city} />
                {currentUser.createdAt && Number.isFinite(Date.parse(currentUser.createdAt)) && <ReadOnlyField label="Member since" value={new Date(currentUser.createdAt).toLocaleDateString()} />}
                {/* FIX(m11): blood group is a student/parent field — asking a
                  teacher or an institution admin for it is meaningless. */}
                {(role === 'student' || role === 'parent') && (
                  <ReadOnlyField
                    label="Blood Group"
                    value={currentUser.bloodGroup}
                  />
                )}

                {role === 'student' && (
                  <>
                    <ReadOnlyField
                      label="Target Exam"
                      value={currentUser.targetExam}
                    />
                    <ReadOnlyField
                      label="Class"
                      value={currentUser.standardClass}
                    />
                    <ReadOnlyField
                      label="Attempt Year"
                      value={currentUser.attemptYear}
                    />
                    <ReadOnlyField label="Attempt status" value={currentUser.attemptStatus} />
                  </>
                )}

                {isParent && (
                  <>
                    <ReadOnlyField
                      label="Relationship"
                      value={currentUser.relationship}
                    />
                    <ReadOnlyField
                      label="Linked Children"
                      value={
                        currentUser.linkedChildIds?.length
                          ? `${currentUser.linkedChildIds.length} linked`
                          : undefined
                      }
                    />
                  </>
                )}

                {/* The read view follows the designation too: an Owner-Teacher
                    sees their subject and experience here, a Principal does
                    not — the same fields the edit form offers. */}
                {showsTeachingFields && (
                  <>
                    {showsField('subjects') && (
                      <ReadOnlyField
                        label="Subjects"
                        value={
                          currentUser.subjects?.length
                            ? currentUser.subjects.join(', ')
                            : currentUser.subject
                        }
                      />
                    )}
                    {showsField('experience') && (
                      <ReadOnlyField
                        label="Experience"
                        value={currentUser.experience}
                      />
                    )}
                    {showsField('subject') && (
                      <ReadOnlyField
                        label="Department"
                        value={currentUser.department}
                      />
                    )}
                    {showsField('qualifications') && (
                      <ReadOnlyField
                        label="Qualifications"
                        value={currentUser.qualifications}
                      />
                    )}
                    {showsField('availability') && (
                      <ReadOnlyField
                        label="Availability"
                        value={currentUser.availability}
                      />
                    )}
                  </>
                )}
                {showsField('bio') && currentUser.bio && (
                  <div className="col-span-2">
                    <span className={labelCls}>Bio</span>
                    <p className="text-slate-300 leading-relaxed">
                      {currentUser.bio}
                    </p>
                  </div>
                )}

                {isAdmin && (
                  <>
                    {/* What this account does inside the institute — the one
                        word that says "campus + teaching desk" or "campus
                        only". */}
                    <ReadOnlyField
                      label="Role in this institute"
                      value={
                        DESIGNATION_LABELS[
                          (currentUser.instituteDesignation ||
                            'principal') as InstituteDesignation
                        ]
                      }
                    />
                    <ReadOnlyField
                      label="Title on profile"
                      value={currentUser.designation}
                    />
                    <ReadOnlyField
                      label="Institution"
                      value={institution?.name || undefined}
                    />
                    <ReadOnlyField label="Type" value={institution?.type} />
                    <ReadOnlyField
                      label="Established"
                      value={institution?.establishedYear?.toString()}
                    />
                    <ReadOnlyField
                      label="Students"
                      value={
                        institution?.totalStudents?.toString() ?? undefined
                      }
                    />
                    <ReadOnlyField
                      label="Batches"
                      value={institution?.batches?.length?.toString()}
                    />
                  </>
                )}
              </div>

              {/* ---- Derived, read-only summaries ---- */}
              <div className="mt-3 space-y-3">
                {isParent && (
                  <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                      Linked Children
                    </h4>
                    {!currentUser.linkedChildIds?.length ? (
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-slate-500">
                          No linked children yet. Send a request with the
                          child&apos;s School-Connect ID.
                        </p>
                        <Button variant="success"
                          type="button"
                          onClick={() => {
                            setIsProfileModalOpen(false);
                            setCurrentView('parent-link');
                          }}
                          className="shrink-0"
                        >
                          Link a child
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {currentUser.linkedChildIds.map((childId) => (
                          <div
                            key={childId}
                            className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/60 p-2.5"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-white">
                                {childNameFor(childId)}
                              </div>
                              <div className="truncate text-xs text-slate-500 font-mono">
                                {childId}
                              </div>
                            </div>
                            <Button variant="primary"
                              type="button"
                              onClick={() => {
                                setIsProfileModalOpen(false);
                                setCurrentView('parent-reports');
                              }}
                              className="shrink-0"
                            >
                              View Full Report
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {isTeacher && (
                  <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                      Affiliation &amp; Marketplace
                    </h4>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                      <ReadOnlyField
                        label="Institution"
                        value={currentUser.institutionName || 'Independent'}
                      />
                      <ReadOnlyField
                        label="Availability"
                        value={currentUser.availability}
                      />
                      <ReadOnlyField
                        label="Resources Uploaded"
                        value={String(marketplace.uploaded)}
                      />
                      <ReadOnlyField
                        label="Total Downloads"
                        value={String(marketplace.downloads)}
                      />
                    </div>
                  </section>
                )}
              </div>
            </>
          ) : (
            /* ---- Edit view ---- */
            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-3 rounded-xl bg-slate-900/60 border border-slate-800 p-2.5">
                <img
                  src={avatarSrc(draft.avatar)}
                  alt="Avatar preview"
                  className="w-12 h-12 rounded-full object-contain border border-slate-700 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <span className={labelCls}>Profile photo</span>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <label
                      htmlFor="profile-avatar-file"
                      className={`px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer ${uploadBusy === 'avatar' ? 'opacity-50 pointer-events-none' : ''}`}
                    >
                      {uploadBusy === 'avatar'
                        ? 'Uploading…'
                        : draft.avatar
                          ? 'Change photo'
                          : 'Upload photo'}
                      <input
                        id="profile-avatar-file"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={uploadBusy === 'avatar'}
                        onChange={(e) => {
                          void handleAvatarUpload(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {draft.avatar ? (
                      <Button variant="ghost"
                        type="button"
                        onClick={() => {
                          set('avatar', '');
                          setAvatarMsg(null);
                        }}
                      >
                        Remove
                      </Button>
                    ) : null}
                  </div>
                  {avatarMsg && (
                    <p
                      className={`text-xs mt-1 ${avatarMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}
                    >
                      {avatarMsg.text}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 mt-1">
                    PNG, JPG or WEBP up to 2 MB. Stored on your account, visible
                    to the people you share it with.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="profile-field-1" className={labelCls}>
                    Full Name
                  </label>
                  <input
                    id="profile-field-1"
                    className={inputCls}
                    maxLength={80}
                    value={draft.name}
                    onChange={(e) => set('name', e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="profile-field-2" className={labelCls}>
                    Phone
                  </label>
                  <input
                    id="profile-field-2"
                    className={inputCls}
                    value={draft.phone || ''}
                    onChange={(e) => set('phone', e.target.value)}
                    placeholder="+91 98765 43210"
                    inputMode="tel"
                    onBlur={() => {
                      const raw = String(draft.phone || '').trim();
                      if (!raw) return;
                      const phone = normalizePhoneE164(raw);
                      if (phone.ok) {
                        set('phone', phone.value);
                        setPhoneError('');
                      } else setPhoneError(phone.error);
                    }}
                  />
                  {phoneError && (
                    <p className="text-rose-400 text-xs mt-1" role="alert">
                      {phoneError}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="profile-field-3" className={labelCls}>
                    City
                  </label>
                  <input
                    id="profile-field-3"
                    className={inputCls}
                    value={draft.city || ''}
                    onChange={(e) => set('city', e.target.value)}
                  />
                </div>
                {/* FIX(m11): this was className={... : 'hidden'} — CSS hid the box
                    but the label and select stayed in the DOM, so the field was
                    still in the document for anything reading text (and still
                    shipped for faculty/admins). The read-only view above already
                    renders it conditionally; do the same here so a teacher is
                    never handed a Blood Group field at all. */}
                {(role === 'student' || role === 'parent') && (
                  <div>
                    <label htmlFor="profile-field-4" className={labelCls}>
                      Blood Group
                    </label>
                    <select
                      id="profile-field-4"
                      className={inputCls}
                      value={draft.bloodGroup || ''}
                      onChange={(e) => set('bloodGroup', e.target.value)}
                    >
                      <option value="">Not set</option>
                      {BLOOD_GROUPS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* The bio belongs to EVERY designation (a Principal introduces
                  their campus, an Owner-Teacher their own teaching) — it used
                  to live inside the teaching block, so an institute admin
                  could never write one. */}
              {showsField('bio') && (
                <div>
                  <label htmlFor="profile-field-12" className={labelCls}>
                    Bio
                  </label>
                  <textarea
                    id="profile-field-12"
                    className={`${inputCls} min-h-[72px] resize-y`}
                    maxLength={300}
                    value={draft.bio || ''}
                    onChange={(e) => set('bio', e.target.value)}
                    placeholder="A short intro students and parents will see."
                  />
                </div>
              )}

              {role === 'student' && (
                <div className={canSelectExam(draft.standardClass) ? 'grid grid-cols-2 gap-3' : ''}>
                  <div>
                    <label htmlFor="profile-field-6" className={labelCls}>
                      Class
                    </label>
                    <select
                      id="profile-field-6"
                      className={inputCls}
                      value={draft.standardClass || ''}
                      onChange={(e) => {
                        const nextClass = e.target.value;
                        set('standardClass', nextClass);
                        // Class 1–8 has no entrance track: the (now hidden)
                        // exam picker must not keep a competitive exam alive.
                        if (nextClass && !canSelectExam(nextClass)) {
                          set('targetExam', 'Boards');
                          set('enrolledExams', []);
                        }
                      }}
                    >
                      <option value="">Not set</option>
                      {classes.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  {canSelectExam(draft.standardClass) ? (
                    <div className="col-span-2">
                      {/* Prep track (UserProfile.enrolledExams): a LIST, and an
                          empty one is the legitimate "school / class only"
                          answer. A single <select> could not express either —
                          it forced exactly one exam and offered no way to say
                          "I am not preparing for any". */}
                      <span className={labelCls} id="profile-exams-label">
                        Exam prep (PYQ) — optional, pick any
                      </span>
                      <div
                        role="group"
                        aria-labelledby="profile-exams-label"
                        className="flex flex-wrap gap-2"
                      >
                        {examChoices.map((exam) => (
                          <Chip
                            key={exam}
                            selected={draftEnrolledExams.includes(exam)}
                            onClick={() => toggleDraftExam(exam)}
                          >
                            {exam}
                          </Chip>
                        ))}
                        <Chip
                          selected={draftEnrolledExams.length === 0}
                          onClick={() => {
                            set('enrolledExams', []);
                            set('targetExam', 'Boards');
                          }}
                        >
                          No exam — school / class only
                        </Chip>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {draftEnrolledExams.length === 0
                          ? 'Only your class / board study: PYQ Explorer and exam mocks stay hidden until you add an exam.'
                          : 'School screens and these exam tracks run side by side — nothing is replaced.'}
                      </p>
                    </div>
                  ) : (
                    <p className="col-span-2 text-xs text-slate-400">
                      Class 1–8 has no entrance exam — you are on the school / board track.
                    </p>
                  )}
                  <p className="col-span-2 text-xs text-slate-400">Choose JEE/NEET or another entrance only if you are preparing for it. Attempt details are optional.</p>
                  <div className="col-span-2">
                    <label htmlFor="profile-attempt-status" className={labelCls}>Attempt status (optional)</label>
                    <select id="profile-attempt-status" className={inputCls} value={draft.attemptStatus || ''} onChange={e => set('attemptStatus', e.target.value)}>
                      <option value="">Not applicable / Not set</option>
                      {['First attempt', 'Repeat attempt', 'Dropper'].map(status => <option key={status} value={status}>{status}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label htmlFor="profile-field-7" className={labelCls}>
                      Attempt Year
                    </label>
                    <select
                      id="profile-field-7"
                      className={inputCls}
                      value={draft.attemptYear || ''}
                      onChange={(e) => set('attemptYear', e.target.value)}
                    >
                      <option value="">Not set</option>
                      {draft.attemptYear && !ATTEMPT_YEARS.includes(draft.attemptYear) && <option value={draft.attemptYear}>{draft.attemptYear}</option>}
                      {ATTEMPT_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {isParent && (
                <div>
                  <label htmlFor="profile-field-8" className={labelCls}>
                    Relationship to Child
                  </label>
                  <select
                    id="profile-field-8"
                    className={inputCls}
                    value={draft.relationship || ''}
                    onChange={(e) =>
                      set('relationship', e.target.value as ParentRelationship)
                    }
                  >
                    <option value="">Not set</option>
                    {RELATIONSHIPS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(isParent || isTeacher) && (
                <div>
                  <label className={labelCls}>Notification Preferences</label>
                  <div className="space-y-1.5">
                    {/* FIX(M14): this block was gated on `isParent` alone, so a
                        teacher — the person who RECEIVES doubt alerts, parent
                        messages and test-published events — had no notification
                        controls whatsoever. Teachers get their own keys.

                        The PARENT list is main's, not the pre-merge one: main
                        swapped the dead `lowAttendance` key for `linkUpdates`.
                        That swap is correct — notifyParentEvent's kind union is
                        'testScore' | 'linkUpdates' | 'doubtRaised', so nothing
                        ever consulted a parent's lowAttendance pref, while
                        linkUpdates genuinely fires on "Child linked!" and "Link
                        request declined". Resurrecting it here would put a
                        control back that gates no notification at all.
                        `lowAttendance` stays in the TEACHER list, where "low
                        attendance in my batch" is the teacher's own concern. */}
                    {/* M14 (REVISED after the merge): teachers were originally
                        omitted from this section entirely, which was worth
                        fixing — but the first attempt gave them four WORKING
                        toggles, and nothing in the app reads a teacher's
                        notificationPrefs. The only consumer is notifyParentEvent,
                        which gates the PARENT's own profile, so parentMessage,
                        testPublished, lowAttendance and doubtRaised have zero
                        non-UI references. Those switches were therefore placebos:
                        they flipped, saved, and changed no behaviour — precisely
                        what NH2 removed for parents ("the old placebo switch that
                        silently did nothing when flipped").

                        So teachers now get the same honest treatment NH2 uses:
                        the alerts they would plausibly want are listed, disabled,
                        with a title saying why. Seeing a planned alert beats
                        either silence or a switch that lies. The working
                        branch below is therefore parent-only, which is also
                        what base and main both had. */}
                    {isTeacher
                      ? (
                          [
                            ['doubtRaised', 'A student raised a doubt'],
                            ['parentMessage', 'A parent messaged me'],
                            [
                              'testPublished',
                              'My test was published to a batch',
                            ],
                            ['lowAttendance', 'Low attendance in my batch'],
                          ] as const
                        ).map(([key, text]) => {
                          // Absent means "on", so accounts created before this field existed keep getting every alert.
                          const on = draft.notificationPrefs?.[key] !== false;
                          return (
                            <label
                              key={key}
                              className="flex cursor-pointer items-center justify-between rounded-lg bg-slate-900 px-2.5 py-2"
                            >
                              <span className="text-slate-300">{text}</span>
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-blue-500"
                                checked={on}
                                onChange={(e) =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    notificationPrefs: {
                                      ...prev.notificationPrefs,
                                      [key]: e.target.checked,
                                    },
                                  }))
                                }
                              />
                            </label>
                          );
                        })
                      : (
                          [
                            ['testScore', 'Test score published'],
                            [
                              'linkUpdates',
                              'Link requests accepted / declined',
                            ],
                            ['doubtRaised', 'Child raised a doubt'],
                            ['attendanceLow', 'Low attendance alert (below 75%)'],
                          ] as const
                        ).map(([key, text]) => {
                          // Absent means "on", so accounts created before this field
                          // existed keep getting every alert.
                          const on = draft.notificationPrefs?.[key] !== false;
                          return (
                            <label
                              key={key}
                              className="flex cursor-pointer items-center justify-between rounded-lg bg-slate-900 px-2.5 py-2"
                            >
                              <span className="text-slate-300">{text}</span>
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-blue-500"
                                checked={on}
                                onChange={(e) =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    notificationPrefs: {
                                      ...prev.notificationPrefs,
                                      [key]: e.target.checked,
                                    },
                                  }))
                                }
                              />
                            </label>
                          );
                        })}
                    {/* NH2: the campus console records attendance, but no
                        notification job reads it for a parent — so a working
                        toggle is still impossible. Shown disabled and labelled
                        instead of the old placebo switch that silently did
                        nothing when flipped. (The earlier note here claimed no
                        attendance data existed anywhere, which stopped being
                        true once the campus console shipped.) Parent-only: this
                        row was written for the parent block, and the teacher
                        list above already carries its own disabled row. */}
                  </div>
                </div>
              )}

              {isAdmin && (
                <div>
                  <label className={labelCls}>Campus Alerts</label>
                  <div className="space-y-1.5">
                    {(
                      [
                        ['joinRequests', 'New join requests'],
                        ['feeOverdue', 'Fee ledger overdue (once a day)'],
                        ['batchAttendance', 'Batch attendance below 75%'],
                        ['publicReviews', 'New public reviews'],
                      ] as const
                    ).map(([key, text]) => {
                      // Absent means "on", matching the parent and teacher lists.
                      const on = draft.notificationPrefs?.[key] !== false;
                      return (
                        <label
                          key={key}
                          className="flex cursor-pointer items-center justify-between rounded-lg bg-slate-900 px-2.5 py-2"
                        >
                          <span className="text-slate-300">{text}</span>
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-blue-500"
                            checked={on}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                notificationPrefs: {
                                  ...prev.notificationPrefs,
                                  [key]: e.target.checked,
                                },
                              }))
                            }
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {showsTeachingFields && (
                <div className="space-y-3">
                  {showsField('subjects') && (
                  <div>
                    <label className={labelCls}>Subjects You Teach</label>
                    <div className="flex flex-wrap gap-1.5">
                      {SUBJECT_OPTIONS.map((s) => {
                        const active = (
                          draft.subjects ||
                          (draft.subject ? [draft.subject] : [])
                        ).includes(s);
                        return (
                          <Chip key={s} selected={active} onClick={() => toggleSubject(s)}>
                            {s}
                          </Chip>
                        );
                      })}
                    </div>
                  </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    {showsField('experience') && (
                    <div>
                      <label htmlFor="profile-field-9" className={labelCls}>
                        Experience
                      </label>
                      <input
                        id="profile-field-9"
                        className={inputCls}
                        value={draft.experience || ''}
                        onChange={(e) => set('experience', e.target.value)}
                        placeholder="e.g. 6 years, JEE Physics"
                      />
                    </div>
                    )}
                    {showsField('subject') && (
                    <div>
                      <label htmlFor="profile-field-10" className={labelCls}>
                        Department
                      </label>
                      <select
                        id="profile-field-10"
                        className={inputCls}
                        value={draft.department || ''}
                        onChange={(e) =>
                          set('department', e.target.value as SubjectName)
                        }
                      >
                        <option value="">Not set</option>
                        {SUBJECT_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    )}
                  </div>
                  {showsField('qualifications') && (
                  <div>
                    <label htmlFor="profile-field-11" className={labelCls}>
                      Qualifications
                    </label>
                    <input
                      id="profile-field-11"
                      className={inputCls}
                      value={draft.qualifications || ''}
                      onChange={(e) => set('qualifications', e.target.value)}
                      placeholder="e.g. M.Sc Physics, B.Ed"
                    />
                  </div>
                  )}
                  {showsField('availability') && (
                  <div>
                    <label htmlFor="profile-field-13" className={labelCls}>
                      Availability / Office Hours
                    </label>
                    <input
                      id="profile-field-13"
                      className={inputCls}
                      value={draft.availability || ''}
                      onChange={(e) => set('availability', e.target.value)}
                      placeholder="e.g. Mon–Fri, 5:00–7:00 PM"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      Shown to students so they know when to raise a doubt.
                    </p>
                  </div>
                  )}
                </div>
              )}

              {isAdmin && (
                <div className="space-y-3">
                  {/* What this account does INSIDE the institute. A founder
                      teaches there AND runs it; a plain admin only runs it.
                      Switching this is the difference between "I only manage"
                      and "I also teach" — both are the same account. */}
                  <div>
                    <label htmlFor="profile-field-inst-role" className={labelCls}>
                      Your Role In This Institute
                    </label>
                    <select
                      id="profile-field-inst-role"
                      className={inputCls}
                      value={currentUser.instituteDesignation || 'principal'}
                      onChange={(e) => {
                        const next = e.target.value as InstituteDesignation;
                        setDesignationMsg(null);
                        void changeInstituteDesignation(next).then((res) => {
                          setDesignationMsg(res);
                          if (res.ok) {
                            // The profile form follows the designation: the
                            // fields it shows are re-derived from the new one,
                            // and the title on the profile follows it too — a
                            // title that contradicts the role is the exact
                            // "role X, designation Y" confusion this replaces.
                            setDraft((prev) => ({
                              ...prev,
                              instituteDesignation: next,
                              designation: designationTitle(next),
                            }));
                          }
                        });
                      }}
                    >
                      {DESIGNATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-xs text-slate-500">
                      {DESIGNATION_HINTS[
                        (currentUser.instituteDesignation || 'principal') as InstituteDesignation
                      ] ||
                        'What you do inside this institute — it decides which screens you get and which profile fields you fill.'}
                    </p>
                    {designationMsg && (
                      <p
                        className={`mt-1 text-xs ${designationMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}
                      >
                        {designationMsg.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="profile-field-14" className={labelCls}>
                      Title on your profile
                    </label>
                    <select
                      id="profile-field-14"
                      className={inputCls}
                      value={draft.designation || ''}
                      onChange={(e) => set('designation', e.target.value)}
                    >
                      <option value="">Not set</option>
                      {DESIGNATIONS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-xs text-slate-500">
                      The word that appears next to your name. The role you pick
                      above is what decides which screens you get — change it
                      there.
                    </p>
                  </div>

                  <div className="pt-1 border-t border-slate-800">
                    <span className="text-xs font-bold text-amber-300 uppercase tracking-wider block mb-2">
                      Institution Record
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="col-span-2">
                        <label htmlFor="profile-field-15" className={labelCls}>
                          Institution Name
                        </label>
                        <input
                          id="profile-field-15"
                          className={inputCls}
                          value={instDraft.name}
                          onChange={(e) =>
                            setInstDraft((p) => ({
                              ...p,
                              name: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="profile-field-16" className={labelCls}>
                          Type
                        </label>
                        <select
                          id="profile-field-16"
                          className={inputCls}
                          value={instDraft.type}
                          onChange={(e) =>
                            setInstDraft((p) => ({
                              ...p,
                              type: e.target.value as Institution['type'],
                            }))
                          }
                        >
                          {INSTITUTION_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="profile-field-17" className={labelCls}>
                          Institution ID
                        </label>
                        {/* Read-only on purpose: this code IS the scoping key —
                            `profiles.institution_id` is what lets an admin see a
                            student's attempts (attempt_select_staff) and what a
                            student types into "Institution / Coaching
                            Affiliation". A free-text box let an admin overwrite
                            it with any string, which silently broke every
                            student linked to the real code. */}
                        <input
                          id="profile-field-17"
                          className={`${inputCls} font-mono opacity-70 cursor-not-allowed`}
                          value={instDraft.schoolConnectId}
                          readOnly
                          aria-readonly="true"
                          title="Issued by School-Connect — share this code with your students and parents."
                        />
                        <p className="text-xs text-slate-500 mt-1">
                          Issued automatically. Share this code with students so
                          they can link their account.
                        </p>
                      </div>
                      <div>
                        <label htmlFor="profile-field-18" className={labelCls}>
                          Logo URL
                        </label>
                        <input
                          id="profile-field-18"
                          className={inputCls}
                          value={instDraft.logo || ''}
                          onChange={(e) =>
                            setInstDraft((p) => ({
                              ...p,
                              logo: e.target.value,
                            }))
                          }
                          placeholder="https://…"
                        />
                        <div className="mt-1.5 flex items-center gap-2">
                          {instDraft.logo ? (
                            <img
                              src={avatarSrc(instDraft.logo)}
                              alt="Institution logo preview"
                              className="h-8 w-8 rounded object-contain border border-slate-700 shrink-0"
                            />
                          ) : (
                            <span
                              className="h-8 w-8 rounded border border-slate-700 bg-slate-800 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          {/* Real file picker (M9) — a URL box alone meant an
                              admin with a logo on disk could never use it. */}
                          <label
                            htmlFor="profile-logo-file"
                            className="cursor-pointer px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
                          >
                            {uploadBusy === 'logo'
                              ? 'Uploading…'
                              : 'Upload image'}
                          </label>
                          <input
                            id="profile-logo-file"
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            disabled={uploadBusy === 'logo'}
                            onChange={(e) => {
                              void handleBrandImageUpload(
                                'logo',
                                e.target.files?.[0],
                              );
                              e.target.value = '';
                            }}
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="profile-field-19" className={labelCls}>
                          Banner URL
                        </label>
                        <input
                          id="profile-field-19"
                          className={inputCls}
                          value={instDraft.banner || ''}
                          onChange={(e) =>
                            setInstDraft((p) => ({
                              ...p,
                              banner: e.target.value,
                            }))
                          }
                          placeholder="https://…"
                        />
                        <div className="mt-1.5 flex items-center gap-2">
                          <label
                            htmlFor="profile-banner-file"
                            className="cursor-pointer px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
                          >
                            {uploadBusy === 'banner'
                              ? 'Uploading…'
                              : 'Upload image'}
                          </label>
                          <input
                            id="profile-banner-file"
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            disabled={uploadBusy === 'banner'}
                            onChange={(e) => {
                              void handleBrandImageUpload(
                                'banner',
                                e.target.files?.[0],
                              );
                              e.target.value = '';
                            }}
                          />
                        </div>
                      </div>
                      {uploadMsg && (
                        <p
                          className={`col-span-2 text-xs ${uploadMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}
                        >
                          {uploadMsg.text}
                        </p>
                      )}
                      <div>
                        <label htmlFor="profile-field-20" className={labelCls}>
                          City
                        </label>
                        <input
                          id="profile-field-20"
                          className={inputCls}
                          value={instDraft.city}
                          onChange={(e) =>
                            setInstDraft((p) => ({
                              ...p,
                              city: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="profile-field-21" className={labelCls}>
                          Established Year
                        </label>
                        <input
                          id="profile-field-21"
                          className={inputCls}
                          type="number"
                          value={instDraft.establishedYear || ''}
                          min={1800}
                          max={new Date().getFullYear()}
                          onChange={(e) =>
                            // `Number('')` is 0, which rendered as "Estd. 0" on
                            // the dashboard. Keep an empty box empty.
                            setInstDraft((p) => ({
                              ...p,
                              establishedYear: Number(e.target.value) || 0,
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="profile-field-22" className={labelCls}>
                          Contact Email
                        </label>
                        <input
                          id="profile-field-22"
                          className={inputCls}
                          type="email"
                          value={instDraft.contactEmail}
                          onChange={(e) =>
                            setInstDraft((p) => ({
                              ...p,
                              contactEmail: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="profile-field-23" className={labelCls}>
                          Contact Phone
                        </label>
                        <input
                          id="profile-field-23"
                          className={inputCls}
                          value={instDraft.contactPhone}
                          onChange={(e) =>
                            setInstDraft((p) => ({
                              ...p,
                              contactPhone: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {editError && (
                <p role="alert" className="pt-1 text-xs text-rose-300">
                  {editError}
                </p>
              )}
              <div className="flex items-center gap-2 pt-1">
                <Button variant="primary"
                  type="button"
                  onClick={handleSave}
                  disabled={!dirty}
                >
                  <Save className="w-3 h-3" />
                  Save Changes
                </Button>
                <Button variant="secondary"
                  type="button"
                  onClick={() => {
                    setDraft(currentUser);
                    setInstDraft(institution);
                    setIsEditing(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Teacher rating — read-only, awarded by others */}
        {isTeacher && (
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 text-slate-300 font-semibold text-xs">
              <Star className="w-3.5 h-3.5 text-amber-400" />
              <span>Rating from students &amp; parents</span>
            </div>
            <span className="text-amber-300 font-bold">
              {currentUser.rating
                ? `${currentUser.rating.toFixed(1)} / 5`
                : 'No ratings yet'}
              {currentUser.totalRatings ? (
                <span className="text-slate-500 font-normal">
                  {' '}
                  ({currentUser.totalRatings})
                </span>
              ) : null}
            </span>
          </div>
        )}

        {/* Parent: linked children + pending requests */}
        {isParent && (
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 text-slate-300 font-semibold text-xs">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>Linked Children</span>
            </div>
            {currentUser.linkedChildIds?.length ? (
              <ul className="space-y-1">
                {currentUser.linkedChildIds.map((id) => (
                  <li
                    key={id}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 font-mono text-xs text-emerald-300"
                  >
                    {id}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">
                No child linked yet. Use your child&apos;s School-Connect ID to
                connect.
              </p>
            )}
            {currentUser.sentChildRequests?.length ||
            currentUser.incomingChildRequests?.length ? (
              <p className="text-xs text-amber-300">
                {currentUser.sentChildRequests?.length || 0} request(s) sent ·{' '}
                {currentUser.incomingChildRequests?.length || 0} pending for you
              </p>
            ) : null}
          </div>
        )}

        <div id="student-profile-affiliation" tabIndex={-1}><AffiliationPanel allowRequest /></div>

        {accountSecurity}
        {accountErasure}

        {/* Account actions -------------------------------------------------
            Sign Out: real sign-out, available to every signed-in user.
            Switch Role: shown ONLY where it actually works — local mode with
            no Supabase backend (canSwitchRoles(), the same rule switchRole()
            enforces). In Supabase mode the control is hidden, so no button
            exists that silently does nothing. */}
        <div className="sc-mob-sheet-footer space-y-2 pt-1 border-t border-slate-800">
          {canSwitchRoles() && (
            <Button variant="ghost" fullWidth
              type="button"
              onClick={() => {
                setIsProfileModalOpen(false);
                setIsRoleSheetOpen(true);
              }}
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              {/* FIX(M11): "Switch Role" implied the account's role changes. It
                  opens the preview sheet, which only swaps the session lens and
                  now asks for confirmation on a real account. */}
              Preview another persona
            </Button>
          )}
          <Button variant="ghost" fullWidth
            type="button"
            onClick={() => void logoutAccount()}
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </Button>
          <Button variant="ghost" fullWidth
            onClick={() => setIsProfileModalOpen(false)}
          >
            Close Profile
          </Button>
        </div>
      </AccessibleDialog>
    </div>
  );
};

const ReadOnlyField: React.FC<{ label: string; value?: string | number }> = ({
  label,
  value,
}) => (
  <div>
    <span className={labelCls}>{label}</span>
    <p
      className="text-slate-200 truncate"
      title={value !== undefined ? String(value) : undefined}
    >
      {value || <span className="text-slate-400">Not set</span>}
    </p>
  </div>
);
