import { logger } from '../../lib/logger';
import { copyText } from '../../lib/clipboard';
import React, { useState, useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { SubjectName, ChatChannelType, ChatAttachment, ChatMessage, CallRecord } from '../../types';
import { Search, Send, Paperclip, Edit3, Trash2, User, Users, Heart, GraduationCap, Circle as HelpCircle, CircleCheck as CheckCircle2, Lock, Image as ImageIcon, Code as Code2, FileText, Mic, Video, Phone, PhoneIncoming, PhoneOutgoing, PhoneMissed, History, Smile, X, ArrowLeft, ChevronDown, ArrowRightLeft, Download, UserPlus, Play, School, Check, AlertTriangle, MessageSquare, MoreHorizontal, Reply, Copy, Pin } from 'lucide-react';
import { AudioPlayerBubble } from './AudioPlayerBubble';
import { MediaLightboxModal } from './MediaLightboxModal';
import { refreshUploadUrl, uploadChatFile, validateUploadFile } from '../../services/uploadService';
import { PLACEHOLDER_IMAGE } from '../../lib/remoteImageFallback';
import { displayError } from '../../lib/userFacingError';
import { chatAttachmentFileKind } from '../../lib/chatAttachmentFiles';
import { AddClassmateModal } from './AddClassmateModal';
import { AddTeacherModal } from './AddTeacherModal';
import { AddParentModal } from './AddParentModal';
import { StudentAddChatModal } from './StudentAddChatModal';
import {
  TEACHER_CLASSES,
  TeacherClassItem,
  TeacherDirectoryItem,
  StudentParentDirectoryItem,
} from '../../data/mockData';
import { filterScopedChannels, isDemoUser } from '../../lib/userScope';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { avatarSrc } from '../../lib/avatar';
import { useCalls } from '../../context/CallContext';
import { CallHistoryPanel } from './CallHistoryPanel';
import { fetchCallHistory } from '../../services/callService';
import { rearmTimer } from '../../lib/dismissTimer';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MOBILE_TONES, MobileButton, MobilePillStrip, MobileSearch, roleToMobileTone, MobileIconButton, MobileTap, MobileToneContext } from '../mobile/MobileLayout';
import { MobileSheet } from '../mobile/MobileSheet';
import { mobileInitials } from '../mobile/MobileTopbar';

/* -------------------------------------------------------------------------- *
 * Feed render model
 *
 * A transcript is not a flat list of identical rows. Two things make it read
 * like a conversation: day dividers ("Today", "Yesterday", "12 Sep") and
 * bursts — consecutive messages from the same sender share one avatar/name and
 * sit close together, instead of every bubble repeating who sent it.
 * -------------------------------------------------------------------------- */

/** Five reactions offered on the hover bar and in the message action sheet. */
const QUICK_REACTIONS = ['👍', '🔥', '💡', '❤️', '👏'];
/** The composer's emoji panel (two rows of six). */
const EMOJI_CHOICES = ['👍', '🔥', '💡', '✅', '❤️', '🤔', '❓', '📐', '🎯', '💯', '🙏', '😂'];
/** Same sender within this window = one burst. */
const BURST_GAP_MS = 5 * 60 * 1000;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "Today" / "Yesterday" / "12 Sep" — null when no real date is known. */
const chatDayLabel = (iso?: string): string | null => {
  if (!iso) return null;
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return null;
  const day = new Date(at);
  const nights = Math.round((startOfDay(new Date()) - startOfDay(day)) / 86400000);
  if (nights === 0) return 'Today';
  if (nights === 1) return 'Yesterday';
  const sameYear = day.getFullYear() === new Date().getFullYear();
  return day.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
};

type FeedReaction = { emoji: string; count: number; mine: boolean };
type FeedItem =
  | { kind: 'day'; key: string; label: string }
  | {
      kind: 'msg';
      key: string;
      msg: ChatMessage;
      isMine: boolean;
      /** First message of a burst: the one that carries the avatar and name. */
      groupStart: boolean;
      reactions: FeedReaction[];
    };

const buildFeedItems = (messages: ChatMessage[], myId: string): FeedItem[] => {
  const out: FeedItem[] = [];
  let lastDay = '';
  let prev: ChatMessage | null = null;

  for (const msg of messages) {
    if (!msg) continue;
    const day = chatDayLabel(msg.sentAtIso);
    if (day && day !== lastDay) {
      out.push({ kind: 'day', key: `day-${msg.id}`, label: day });
      lastDay = day;
      prev = null; // a new day always starts a new burst
    }
    const gap =
      prev && msg.sentAtIso && prev.sentAtIso
        ? Date.parse(msg.sentAtIso) - Date.parse(prev.sentAtIso)
        : Number.NaN;
    out.push({
      kind: 'msg',
      key: msg.id,
      msg,
      isMine: msg.senderId === myId,
      groupStart: !prev || prev.senderId !== msg.senderId || (!Number.isNaN(gap) && gap > BURST_GAP_MS),
      reactions: Object.entries(msg.reactions || {})
        .filter(([, who]) => (who || []).length > 0)
        .map(([emoji, who]) => ({ emoji, count: who.length, mine: who.includes(myId) })),
    });
    prev = msg;
  }
  return out;
};

/**
 * One role-filter chip.
 *
 * every tab used to carry its own saturated colour plus an emoji,
 * and the row also carried a duplicate "+" button for each Add action that the
 * header already offers. It is now the shared filter primitive — same geometry
 * and the same two palettes as every other toggle in the app, `aria-pressed` for
 * the state — and the duplicate "+" buttons are gone (the header keeps the one
 * real Add action per role).
 */
/**
 * Emoji / reaction glyph cells (the reaction row in the message menu, the
 * reactions pinned under a bubble, and the emoji picker grid). They are buttons
 * — they are focusable and fire on Enter/Space — but they are GLYPH cells in a
 * dense picker, not part of the button vocabulary: the shared button geometry
 * (36px tall, 12px label padding) would turn a 6-column emoji grid into a wall
 * of chips. One class string, used by all three, keeps them one style; the
 * `data-glyph-cell` marker keeps `npm run check:design` honest about the fact
 * that they are deliberately outside that vocabulary.
 */
const GLYPH_CELL =
  'grid h-11 w-11 md:h-9 md:w-9 place-items-center rounded-full text-base transition hover:scale-110 hover:bg-slate-800 focus-visible:bg-slate-800';

const FilterTab: React.FC<{
  active: boolean;
  onClick: () => void;
  icon?: React.ElementType;
  label: string;
}> = ({ active, onClick, icon: Icon, label }) => (
  <Chip selected={active} onClick={onClick}>
    {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
    <span>{label}</span>
  </Chip>
);

/**
 * Compact type marker for a channel row. The wordy badge ("Parent-Faculty Link
 * • Physics") still renders in the conversation header, where there is room for
 * it; in the list it cost every row a whole extra line.
 */
const channelGlyph = (
  type: ChatChannelType
): { Icon: React.ElementType; tone: string; label: string } => {
  switch (type) {
    case 'parent_teacher':
      return { Icon: Users, tone: 'bg-emerald-500/15 text-emerald-300', label: 'Parent-faculty link' };
    case 'student_teacher':
      return { Icon: GraduationCap, tone: 'bg-blue-500/15 text-blue-300', label: '1-on-1 faculty' };
    case 'class_group':
      return { Icon: Users, tone: 'bg-indigo-500/15 text-indigo-300', label: 'Class group' };
    case 'peer_student':
      return { Icon: User, tone: 'bg-purple-500/15 text-purple-300', label: 'Classmate' };
    case 'student_parent':
      return { Icon: Heart, tone: 'bg-rose-500/15 text-rose-300', label: 'Family link' };
    default:
      return { Icon: MessageSquare, tone: 'bg-slate-700/40 text-slate-300', label: 'Chat' };
  }
};

/** One row of the message action sheet. */
const MenuAction: React.FC<{
  icon: React.ElementType;
  label: string;
  danger?: boolean;
  onClick: () => void;
}> = ({ icon: Icon, label, danger, onClick }) => (
  /* a menu row is a button. It uses the shared ghost recipe; the
     destructive variant is carried by the label colour, exactly like the other
     "ghost + accent span" actions in the app. */
  <Button
    variant="ghost"
    fullWidth
    align="left"
    role="menuitem"
    onClick={onClick}
    className="gap-2.5"
  >
    <Icon className={`h-3.5 w-3.5 shrink-0 ${danger ? 'text-rose-400' : ''}`} aria-hidden="true" />
    <span className={danger ? 'text-rose-300' : undefined}>{label}</span>
  </Button>
);

/** Round avatar of the phone list: the photo, or initials when there is none or it fails to load. */
function ChatFace({ name, photo: source, online, small }: { name: string; photo?: string; online?: boolean; small?: boolean }) {
  const photo = avatarSrc(source);
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span className={`relative grid ${small ? 'h-9 w-9' : 'h-10 w-10'} shrink-0 place-items-center rounded-full border border-sky-500/30 bg-gradient-to-br from-sky-500/30 to-indigo-600/30 text-xs font-bold`} aria-hidden="true">
      {photo && failed !== photo ? <img src={photo} alt="" className="h-full w-full rounded-full object-cover" referrerPolicy="no-referrer" onError={() => setFailed(photo)} /> : mobileInitials(name)}
      {online && <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-[#0b1120]" />}
    </span>
  );
}

export const DoubtChatSystem: React.FC = () => {
  const isPhone = useIsMobileViewport();
  const [phoneMenu, setPhoneMenu] = useState(false);
  const {
    currentUser,
    channels,
    activeChannelId,
    setActiveChannelId,
    chatMessages,
    sendMessage,
    failedMessageIds,
    chatSyncError,
    retryChatSync,
    chatRealtimeStatus,
    resolveDoubt,
    questions,
    openChatWithTeacherForParent,
    openChatWithParentForTeacher,
    addTeacherChatByUniqueId,
    addParentChatByUniqueId,
    childDisplayName,
    toggleMessageReaction,
    editChatMessage,
    deleteChatMessage,
    markChannelRead,
    notifyTyping,
    typingPeers,
    onlineUserIds,
    setPresenceChannel,
    setCurrentView,
  } = useApp();

  // Real audio/video calling (WebRTC + supabase/migrations/025_voice_calls.sql).
  // `callsAvailable` is false in local/demo mode, where there is no second
  // device to ring — the buttons then explain why instead of faking a call.
  const { startCall, callsAvailable, error: callError, clearError: clearCallError } = useCalls();

  // A peer is "online" only when their auth uid is on the live presence
  // channel — never from seed data. Groups light up if ANY peer is on.
  const onlineSet = new Set(onlineUserIds || []);
  const isPeerOnline = (ch: { participantIds?: string[] }) =>
    (ch.participantIds || []).some((id) => id !== currentUser.id && onlineSet.has(id));

  const [searchQuery, setSearchQuery] = useState('');

  // Own messages the server rejected — they exist on this device only, so the
  // bubble says so instead of looking delivered.
  const failedSet = useMemo(() => new Set(failedMessageIds || []), [failedMessageIds]);
  
  // Tab state dynamically typed based on active role
  const [studentTab, setStudentTab] = useState<'all' | 'teachers' | 'groups' | 'classmates' | 'family'>('all');
  const [parentTab, setParentTab] = useState<'all' | 'teachers'>('all');
  const [teacherTab, setTeacherTab] = useState<'all' | 'parents' | 'students' | 'groups'>('all');
  const [institutionTab, setInstitutionTab] = useState<'all' | 'teachers' | 'groups' | 'peers' | 'calls'>('all');

  // Teacher Class Switcher State
  const [selectedTeacherClassId, setSelectedTeacherClassId] = useState<string>('class_12_a');
  const [isClassDropdownOpen, setIsClassDropdownOpen] = useState(false);

  const [inputText, setInputText] = useState('');
  
  // Modals & Drawers
  const [isAttachModalOpen, setIsAttachModalOpen] = useState(false);
  const [selectedAttachType, setSelectedAttachType] = useState<'image' | 'video' | 'file' | 'formula' | 'question' | null>(null);
  const [isAddClassmateOpen, setIsAddClassmateOpen] = useState(false);
  const [isAddTeacherOpen, setIsAddTeacherOpen] = useState(false);
  const [isAddParentOpen, setIsAddParentOpen] = useState(false);
  // FIX(M15): a teacher's only "Add" action used to be Add Parent. The teacher's
  // whole job on this screen is answering student doubts, the 🎓 Students tab
  // filters on `student_teacher` channels, and nothing let a teacher create one.
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [activeLightboxMedia, setActiveLightboxMedia] = useState<ChatAttachment | null>(null);

  // Opening a creator also reveals the category its new channel belongs to.
  // Otherwise creating a teacher/classmate while a different filter was active
  // succeeded in the store but looked like a no-op because the new row remained
  // filtered out of the list.
  const openTeacherPicker = () => {
    setSearchQuery('');
    if (currentUser.role === 'student') setStudentTab('teachers');
    if (currentUser.role === 'parent') setParentTab('teachers');
    if (currentUser.role === 'institution_admin') setInstitutionTab('all');
    setIsAddTeacherOpen(true);
  };
  const openClassmatePicker = () => {
    setSearchQuery('');
    setStudentTab('classmates');
    setIsAddClassmateOpen(true);
  };
  const openStudentPicker = () => {
    setSearchQuery('');
    setTeacherTab('students');
    if (currentUser.role === 'institution_admin') setInstitutionTab('all');
    setIsAddStudentOpen(true);
  };
  const openParentPicker = () => {
    setSearchQuery('');
    setTeacherTab('parents');
    setIsAddParentOpen(true);
  };

  // ONE Add control in the top bar (see its markup below): the actions the
  // role actually has, in the order the role's filter tabs present them.
  // Students add classmates and teachers; teachers add students and parents;
  // a parent reaches their child's teachers. Institution admins add students
  // and teachers through the same pickers (mobile design parity).
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const addOptions =
    currentUser.role === 'student'
      ? [
          { icon: Users, label: 'Add Classmate', title: 'Add a classmate by Unique ID', open: openClassmatePicker },
          { icon: GraduationCap, label: 'Add Teacher', title: 'Add a teacher by their School-Connect ID', open: openTeacherPicker },
        ]
      : currentUser.role === 'teacher'
      ? [
          { icon: User, label: 'Add Student', title: 'Add a student by their School-Connect ID', open: openStudentPicker },
          { icon: Heart, label: 'Add Parent', title: "Message a student's parent", open: openParentPicker },
        ]
      : currentUser.role === 'parent'
      ? [{ icon: GraduationCap, label: 'Add Teacher', title: "Contact Child's Subject Teachers", open: openTeacherPicker }]
      : currentUser.role === 'institution_admin'
      ? [
          { icon: User, label: 'Add Student', title: 'Add a student by their School-Connect ID', open: openStudentPicker },
          { icon: GraduationCap, label: 'Add Teacher', title: 'Add a teacher by their School-Connect ID', open: openTeacherPicker },
        ]
      : [];

  const phoneTone = roleToMobileTone(currentUser.role);
  const phoneTabs: { id: string; label: string; active: boolean; select: () => void }[] =
    currentUser.role === 'student'
      ? ([['all', 'All'], ['teachers', 'Teachers'], ['groups', 'Groups'], ['classmates', 'Peers'], ['family', 'Family']] as const)
          .map(([id, label]) => ({ id, label, active: studentTab === id, select: () => setStudentTab(id) }))
      : currentUser.role === 'teacher'
      ? ([['all', 'All'], ['parents', 'Parents'], ['students', 'Students'], ['groups', 'Class Group']] as const)
          .map(([id, label]) => ({ id, label, active: teacherTab === id, select: () => setTeacherTab(id) }))
      : currentUser.role === 'parent'
      ? ([['all', 'All Chats'], ['teachers', "Child's Teachers"]] as const)
          .map(([id, label]) => ({ id, label, active: parentTab === id, select: () => setParentTab(id) }))
      : currentUser.role === 'institution_admin'
      ? ([
          ['all', 'All'],
          ['teachers', 'Teachers'],
          ['groups', 'Groups'],
          ['peers', 'Peers'],
          ['calls', 'Calls'],
        ] as const).map(([id, label]) => ({ id, label, active: institutionTab === id, select: () => setInstitutionTab(id) }))
      : [];

  // The Add menu is the only dropdown in the messenger's top bar — Escape
  // closes it, exactly like the modals its items open.
  useEffect(() => {
    if (!isAddMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsAddMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAddMenuOpen]);

  
  // Shown when calling is unavailable (demo/local mode or no peer to ring).
  const [callNotice, setCallNotice] = useState<string | null>(null);
  const [isCallHistoryOpen, setIsCallHistoryOpen] = useState(false);

  // Voice recording state (real MediaRecorder)
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micError, setMicError] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordingStartedAtRef = useRef<number>(0);

  // Real file attachment state (from the user's device)
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Attachment form states
  const [customTitle, setCustomTitle] = useState('');
  const [customContent, setCustomContent] = useState('');
  const [customMediaUrl, setCustomMediaUrl] = useState('');
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string>(questions[0]?.id || '');

  // Emoji picker toggle
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  // In-place edit of your own last message.
  const [editingMessage, setEditingMessage] = useState<{ id: string; text: string } | null>(null);

  /**
   * Message action sheet. The old edit/delete/reaction controls were
   * `group-hover` only, which on a touch device means they never appear at all
   * — a phone user had no way to react, reply, copy, edit or delete. The sheet
   * opens from a long press on the bubble or from the ⋯ in its time row.
   */
  const [actionMenuId, setActionMenuId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  /** Set when the clipboard refused — the menu item must not look successful. */
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const copyNoticeTimer = React.useRef<number | null>(null);
  /** The message the next send will quote (`chat_messages.reply_to`). */
  const [replyTo, setReplyTo] = useState<{ senderName: string; text: string } | null>(null);
  const longPressRef = useRef<number | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  // Mobile navigation view toggle
  const [mobileChatView, setMobileChatView] = useState<'list' | 'chat'>('list');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  const previousMessageCountRef = useRef(0);
  const previousChannelRef = useRef<string | null>(null);
  const [hasNewMessages, setHasNewMessages] = useState(false);
  const scrollToLatest = () => {
    const feed = feedRef.current;
    if (feed) feed.scrollTop = feed.scrollHeight;
    nearBottomRef.current = true;
    setHasNewMessages(false);
  };

  // TEACHER_CLASSES is seeded demo content ("Class 12-A JEE Alpha", 45 students).
  // A real teacher has their own batches, so the demo list must not be offered.
  const teacherClasses = useMemo(
    () => (isDemoUser(currentUser) ? TEACHER_CLASSES : []),
    [currentUser]
  );

  // Find currently active class details for teacher. Null when a real teacher has
  // no batch assigned yet — callers must handle that instead of reading `.name`.
  const currentTeacherClass = useMemo(() => {
    return teacherClasses.find((c) => c.id === selectedTeacherClassId) || teacherClasses[0] || null;
  }, [teacherClasses, selectedTeacherClassId]);

  // Filter channels based on strict membership first, then role/category UI.
  // Never infer access from a channel TYPE: doing so showed every teacher DM,
  // class group, classmate DM and family thread that happened to reach state.
  // `filterScopedChannels` mirrors chat RLS (participant or moderator), which
  // also protects cached/local and realtime rows when server filtering regresses.
  const visibleChannels = useMemo(() => {
    return filterScopedChannels(channels, currentUser).filter((ch) => {
      // 1. Role-specific category filtering (membership is already proven).
      if (currentUser.role === 'student') {
        // Student Category Tabs
        if (studentTab === 'teachers' && ch.type !== 'student_teacher') return false;
        if (studentTab === 'groups' && ch.type !== 'class_group') return false;
        if (studentTab === 'classmates' && ch.type !== 'peer_student') return false;
        if (studentTab === 'family' && ch.type !== 'student_parent') return false;
      } else if (currentUser.role === 'parent') {
        // Parents see: their child's teachers, the parent↔child channel, and
        // study-group channels they actually participate in (H10 — without the
        // group clause an opened group chat vanished from the list the moment
        // the parent switched away, with no way back). The old
        // `student_teacher`-participant clause was dead code (a parent is never
        // a participant of that type) and is gone (M13).
        const isParentRelevant =
          ch.type === 'parent_teacher' ||
          ch.type === 'student_parent' ||
          (ch.type === 'class_group' && (ch.participantIds || []).includes(currentUser.id));

        if (!isParentRelevant) return false;

        // Parent Category Tabs (Classmate, Group & Family tabs removed per prompt)
        if (parentTab === 'teachers' && ch.type !== 'parent_teacher' && ch.type !== 'student_teacher') {
          return false;
        }
      } else if (currentUser.role === 'teacher') {
        // Teachers see: parents, students, and class groups for their assigned/selected class
        const matchesClass =
          // Real teachers do not use the seeded TEACHER_CLASSES picker. Their
          // server-returned memberships are already the assignment boundary, so
          // a hardcoded `class_12_a` must not hide an existing B/C/11 group.
          teacherClasses.length === 0 ||
          !ch.classId ||
          ch.classId === selectedTeacherClassId ||
          (selectedTeacherClassId === 'class_12_a' && !ch.classId && ch.type !== 'peer_student');

        if (!matchesClass) return false;

        const isTeacherRelevant =
          ch.type === 'parent_teacher' ||
          ch.type === 'student_teacher' ||
          ch.type === 'class_group';

        if (!isTeacherRelevant) return false;

        // Teacher Category Tabs (Classmate, Teacher & Family tabs removed per prompt; replaced with Parents, Students, Class Groups)
        if (teacherTab === 'parents' && ch.type !== 'parent_teacher') return false;
        if (teacherTab === 'students' && ch.type !== 'student_teacher') return false;
        if (teacherTab === 'groups' && ch.type !== 'class_group') return false;
      } else if (currentUser.role === 'institution_admin') {
        // Institution pills mirror the mobile design (All / Teachers / Groups /
        // Peers / Calls). The Calls pill keeps every channel — the list area
        // swaps to aggregated call rows instead of conversation rows.
        if (institutionTab === 'teachers' && ch.type !== 'student_teacher' && ch.type !== 'parent_teacher') return false;
        if (institutionTab === 'groups' && ch.type !== 'class_group') return false;
        if (institutionTab === 'peers' && ch.type !== 'peer_student' && ch.type !== 'student_parent') return false;
      }

      // Search query filtering
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          ch.title.toLowerCase().includes(q) ||
          (ch.subject && ch.subject.toLowerCase().includes(q)) ||
          (ch.teacherName && ch.teacherName.toLowerCase().includes(q)) ||
          (ch.studentName && ch.studentName.toLowerCase().includes(q)) ||
          (ch.parentName && ch.parentName.toLowerCase().includes(q)) ||
          (ch.peerSchoolConnectId && ch.peerSchoolConnectId.toLowerCase().includes(q)) ||
          (ch.subtitle && ch.subtitle.toLowerCase().includes(q)) ||
          ch.lastMessage.toLowerCase().includes(q)
        );
      }

      return true;
    });
  }, [channels, currentUser, studentTab, parentTab, teacherTab, institutionTab, teacherClasses, selectedTeacherClassId, searchQuery]);

  // Determine the active channel FROM THE VISIBLE SET. Previously a stale id
  // from another tab/search won, so selecting Groups could leave a teacher DM
  // open beside a group-only list (and an externally opened channel could look
  // missing). Keep the persisted selection aligned with what is on screen.
  const activeChannel = useMemo(() => {
    return visibleChannels.find((c) => c.id === activeChannelId) || visibleChannels[0] || null;
  }, [activeChannelId, visibleChannels]);

  // Calls pill (institution): the design's Calls tab lists recent calls with
  // direction + duration. Call history is stored per channel, so aggregate
  // the visible conversations' records (each fetch fails soft on its own).
  const showCallRows = currentUser.role === 'institution_admin' && institutionTab === 'calls';
  const [callRows, setCallRows] = useState<CallRecord[]>([]);
  const [callRowsLoading, setCallRowsLoading] = useState(false);
  const callChannelIds = visibleChannels.filter((c) => c.type !== 'class_group').map((c) => c.id).join('|');
  useEffect(() => {
    if (!showCallRows) return;
    const ids = callChannelIds.split('|').filter(Boolean);
    if (!ids.length) { setCallRows([]); return; }
    let cancelled = false;
    setCallRowsLoading(true);
    void Promise.allSettled(ids.map((id) => fetchCallHistory(id))).then((results) => {
      if (cancelled) return;
      const all = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
      all.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      setCallRows(all.slice(0, 30));
      setCallRowsLoading(false);
    });
    return () => { cancelled = true; };
  }, [showCallRows, callChannelIds]);

  useEffect(() => {
    if (activeChannel && activeChannel.id !== activeChannelId) {
      setActiveChannelId(activeChannel.id);
    }
  }, [activeChannel, activeChannelId, setActiveChannelId]);

  const currentMessages = activeChannel ? chatMessages[activeChannel.id] || [] : [];

  /** Day dividers + message bursts (see buildFeedItems). */
  const feedItems = useMemo(
    () => buildFeedItems(currentMessages, currentUser.id),
    [currentMessages, currentUser.id]
  );

  /**
   * "…is typing" lives in the header subtitle now. It used to be a strip
   * between the feed and the composer, so every time somebody started typing
   * the whole composer jumped down by ~28px.
   */
  const typingPeersHere = activeChannel ? typingPeers[activeChannel.id] || [] : [];
  const typingLabel =
    typingPeersHere.length === 1
      ? `${typingPeersHere[0].name} is typing…`
      : typingPeersHere.length === 2
      ? `${typingPeersHere[0].name} and ${typingPeersHere[1].name} are typing…`
      : typingPeersHere.length > 2
      ? `${typingPeersHere.length} people are typing…`
      : null;

  /** Opening lines offered when a conversation is still empty. */
  const starterPrompts = useMemo(() => {
    switch (activeChannel?.type) {
      case 'student_teacher':
        return ['I have a doubt in this topic', 'Could you share notes for this chapter?', 'When is the next doubt session?'];
      case 'class_group':
        return ['Has anyone solved the last assignment?', 'Sharing my notes for this chapter', 'When is the next test?'];
      case 'peer_student':
        return ['Hey! Want to revise together?', 'Did you solve the last PYQ?', 'Can you share your notes?'];
      case 'parent_teacher':
        return ['How is my child doing in this subject?', 'Please share the upcoming test dates', 'Is any homework pending?'];
      case 'student_parent':
        return ['Reached home safely', 'How was school today?', 'Please share your timetable'];
      default:
        return ['Hello!', 'Can we talk about the last test?'];
    }
  }, [activeChannel?.type]);

  /**
   * Start a real audio/video call with everyone else in this conversation.
   *
   * Three honest refusals, in order of how often they happen:
   *   1. no backend (demo mode) — there is literally no other device to ring;
   *   2. nobody else in the thread — a call needs at least one peer;
   *   3. the browser denied the mic/camera — surfaced by CallContext as `callError`.
   * None of them pretend to dial; each explains itself instead.
   */
  /**
   * Best-effort display name for a participant of this channel.
   *
   * `chat_channels` carries `participantIds` and `participantSchoolConnectIds`
   * as parallel arrays, and the SC id encodes the role (SC-TCH-…, SC-PAR-…,
   * SC-STU-…). Matching the prefix to the channel's teacher/parent/student name
   * is the only way to label a call tile without a profiles lookup — which this
   * component does not have. Falls back to ''.
   */
  const participantName = (channel: typeof activeChannel, userId: string): string => {
    if (!channel) return '';
    const index = (channel.participantIds || []).indexOf(userId);
    const scId = index >= 0 ? (channel.participantSchoolConnectIds || [])[index] : '';
    if (scId.startsWith('SC-TCH')) return channel.teacherName || '';
    if (scId.startsWith('SC-PAR')) return channel.parentName || '';
    if (scId.startsWith('SC-STU')) return channel.studentName || '';
    return '';
  };

  const handleStartCall = (kind: 'audio' | 'video') => {
    clearCallError();
    if (!activeChannel) return;
    if (activeChannel.type === 'class_group') {
      setCallNotice(
        'Class group me abhi group calling enabled nahi hai. Voice/video call ke liye 1-on-1 teacher, parent ya peer chat kholien.'
      );
      return;
    }

    if (!callsAvailable) {
      setCallNotice(
        'Calls need a signed-in account on the server — ' +
          'sign in from two devices to actually call someone.'
      );
      return;
    }

    const calleeIds = (activeChannel.participantIds || []).filter(
      (id) => id && id !== currentUser.id
    );
    if (calleeIds.length === 0) {
      setCallNotice(
        'Is conversation me call karne ke liye doosra account chahiye. ' +
          'Pehle apne teacher/parent/classmate ko add karo.'
      );
      return;
    }

    // Send the names we can resolve, so the callee's ring screen and everyone's
    // group grid show a person instead of an anonymous tile.
    const calleeNames: Record<string, string> = {};
    for (const id of calleeIds) {
      const name = participantName(activeChannel, id);
      if (name) calleeNames[id] = name;
    }

    void startCall({
      channelId: activeChannel.id,
      kind,
      calleeIds,
      calleeNames,
      peerName: activeChannel.title,
      peerAvatar: activeChannel.avatar,
      institutionId: activeChannel.institutionId,
    });
  };

  // A media/connection failure from the call layer is shown here rather than
  // left in a context nobody renders.
  useEffect(() => {
    if (!callError) return;
    setCallNotice(callError);
    clearCallError();
  }, [callError, clearCallError]);

  // L3: join realtime presence for the OPEN conversation only (typing signals
  // + online roster stay inside the conversation instead of one global topic).
  useEffect(() => {
    setPresenceChannel(activeChannel?.id ?? null);
    return () => setPresenceChannel(null);
  }, [activeChannel?.id, setPresenceChannel]);

  // When teacher switches class, ensure an appropriate channel in that class is selected
  const handleTeacherClassChange = (classItem: TeacherClassItem) => {
    setSelectedTeacherClassId(classItem.id);
    setIsClassDropdownOpen(false);

    // Find first channel matching this class
    const matchingChannel = channels.find((ch) => ch.classId === classItem.id);
    if (matchingChannel) {
      setActiveChannelId(matchingChannel.id);
    }
  };

  // Only follow new messages if the reader was already near the bottom.
  // Opening another thread or sending your own message should still show latest.
  useLayoutEffect(() => {
    const changedChannel = previousChannelRef.current !== activeChannelId;
    previousChannelRef.current = activeChannelId;
    const added = currentMessages.length > previousMessageCountRef.current;
    previousMessageCountRef.current = currentMessages.length;
    const ownMessage = added && currentMessages.at(-1)?.senderId === currentUser.id;
    if (changedChannel || nearBottomRef.current || ownMessage) scrollToLatest();
    else if (added) setHasNewMessages(true);
  }, [currentMessages.length, activeChannelId, currentUser.id, mobileChatView]);

  // Voice recording timer
  useEffect(() => {
    let timer: any;
    if (isVoiceRecording) {
      timer = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    } else {
      setRecordingSeconds(0);
    }
    return () => clearInterval(timer);
  }, [isVoiceRecording]);

  // Stop any live microphone track when the component unmounts (no leak).
  useEffect(() => {
    return () => {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const formatBytes = (bytes: number): string => {
    if (!bytes) return '0 KB';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const startVoiceRecording = async () => {
    setMicError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      recordingStartedAtRef.current = Date.now();
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.start();
      setIsVoiceRecording(true);
      setRecordingSeconds(0);
    } catch (err) {
      // Microphone permission/device unavailable. A visitor is told what THEY can
      // do about it; the old copy called the whole app "Demo Mode", which reads
      // like the product is fake.
      logger.warn('[voice] mic unavailable:', err);
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      mediaRecorderRef.current = null;
      audioChunksRef.current = [];
      recordingStartedAtRef.current = 0;
      setIsVoiceRecording(false);
      setRecordingSeconds(0);
      setMicError(
        'Could not start recording. Please allow microphone access for this site (or check that a microphone is connected) and try again.'
      );
    }
  };

  const cancelVoiceRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      try { recorder.stop(); } catch { /* ignore */ }
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
    setIsVoiceRecording(false);
    setRecordingSeconds(0);
    setMicError('');
  };

  const handleSelectChannel = (channelId: string) => {
    setActiveChannelId(channelId);
    setMobileChatView('chat');
  };

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || !activeChannel) return;

    const doubtMeta = {
      isDoubt: activeChannel.type === 'student_teacher',
      subject: activeChannel.subject,
    };
    // The quote is only passed when there is one, so a plain message keeps the
    // provider's 4-argument shape (pinned by chatReadingPosition.test.tsx).
    if (replyTo) sendMessage(activeChannel.id, inputText.trim(), undefined, doubtMeta, replyTo);
    else sendMessage(activeChannel.id, inputText.trim(), undefined, doubtMeta);
    setInputText('');
    setReplyTo(null);
    setShowEmojiPicker(false);
    autosizeComposer();
  };

  const handleSendVoiceNote = (): void => {
    if (!activeChannel) return;
    const recorder = mediaRecorderRef.current;

    // No active MediaRecorder (e.g. mic was denied) → do NOT send a fake
    // voice note. Reset the recorder state and tell the user how to recover.
    if (!recorder || recorder.state === 'inactive') {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      mediaRecorderRef.current = null;
      audioChunksRef.current = [];
      recordingStartedAtRef.current = 0;
      setIsVoiceRecording(false);
      setRecordingSeconds(0);
      setMicError('No active recording to send. Please allow microphone access and record again.');
      return;
    }

    // Stop the real recorder; assemble the Blob, upload, and send on stop.
    recorder.onstop = async () => {
      try {
        const chunks = audioChunksRef.current;
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const durationSec = Math.max(1, Math.round((Date.now() - recordingStartedAtRef.current) / 1000));
        const duration = `0:${durationSec < 10 ? '0' : ''}${durationSec}`;

        // Free the mic.
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        audioChunksRef.current = [];
        setIsVoiceRecording(false);
        setRecordingSeconds(0);

        if (!blob.size) {
          setMicError('No audio was captured. Please record again before sending.');
          return;
        }

        const file = new File([blob], 'voice_note.webm', { type: blob.type || 'audio/webm' });
        const up = await uploadChatFile(file);
        if (!up.ok || !up.url) {
          setMicError(displayError(up.error, 'Voice note could not be uploaded. Please record again.'));
          return;
        }

        const audioAttachment: ChatAttachment = {
          id: `att_voice_${Date.now()}`,
          type: 'audio',
          title: 'Voice Note Explanation',
          duration,
          mediaUrl: up.url,
          fileSize: formatBytes(blob.size),
        };

        sendMessage(
          activeChannel.id,
          `🎙️ Voice Note (${duration})`,
          [audioAttachment],
          { isDoubt: activeChannel.type === 'student_teacher', subject: activeChannel.subject }
        );
      } catch (err) {
        logger.warn('[voice] send failed:', err);
        setIsVoiceRecording(false);
        setRecordingSeconds(0);
        setMicError(displayError((err as Error)?.message, 'Voice note could not be sent. Please record again.'));
      }
    };
    recorder.stop();
  };

  const handleSendAttachment = async () => {
    if (!activeChannel || !selectedAttachType) return;
    setIsUploadingAttachment(true);
    let attachments: ChatAttachment[] = [];
    let messageText = inputText.trim();

    const fileKind = selectedFile ? chatAttachmentFileKind(selectedFile) : null;
    if (selectedFile && fileKind !== selectedAttachType) {
      setIsUploadingAttachment(false);
      setFileError('That file does not match the selected attachment. Choose a matching image, video clip or PDF.');
      return;
    }

    // Real file selected by the user? Upload it (Supabase Storage, or local
    // object URL fallback) and use the real name/size/url — no fake placeholders.
    const uploaded = selectedFile ? await uploadChatFile(selectedFile) : null;
    if (uploaded && uploaded.ok === false) {
      setIsUploadingAttachment(false);
      // `{fileError}` renders raw below. uploadService hands back whatever the
      // server or the FileReader threw, which can name a credential or a storage
      // path — the visitor only needs to know the attach failed.
      setFileError(displayError(uploaded.error, 'File could not be attached.'));
      return;
    }
    const realUrl = uploaded?.url || '';
    const realName = selectedFile?.name || '';
    const realSize = selectedFile ? formatBytes(selectedFile.size) : '';
    // Use the selected file's verified category; mismatched picker selections
    // are rejected above so a PDF can never be sent as an image or video.
    const effectiveType = selectedFile ? fileKind! : selectedAttachType;

    if (effectiveType === 'image') {
      if (!realUrl && !customMediaUrl) {
        setIsUploadingAttachment(false);
        setFileError('Attach a photo file first — nothing to send yet.');
        return;
      }
      const imgUrl = realUrl || customMediaUrl;
      attachments.push({
        id: `att_img_${Date.now()}`,
        type: 'image',
        title: realName || customTitle || 'Shared image',
        previewUrl: imgUrl,
        mediaUrl: imgUrl,
        content: customContent || realName || 'Shared image',
        fileSize: realSize || undefined,
      });
      if (!messageText) messageText = '📷 Shared diagram for discussion';
    } else if (effectiveType === 'video') {
      if (!realUrl && !customMediaUrl) {
        setIsUploadingAttachment(false);
        setFileError('Attach a video file first — nothing to send yet.');
        return;
      }
      const vidUrl = realUrl || customMediaUrl;
      attachments.push({
        id: `att_vid_${Date.now()}`,
        type: 'video',
        title: realName || customTitle || 'Shared video',
        previewUrl: vidUrl,
        mediaUrl: vidUrl,
        duration: undefined,
        content: customContent || realName || 'Shared video',
        fileSize: realSize || undefined,
      });
      if (!messageText) messageText = '🎥 Attached video explanation clip';
    } else if (effectiveType === 'file') {
      if (!selectedFile || !realUrl) {
        setIsUploadingAttachment(false);
        setFileError('Choose a document file first — nothing to send yet.');
        return;
      }
      attachments.push({
        id: `att_file_${Date.now()}`,
        type: 'pdf',
        title: realName || customTitle || 'Shared document',
        mediaUrl: realUrl,
        fileSize: realSize || undefined,
      });
      if (!messageText) messageText = `📄 Shared document: ${realName || customTitle || 'Shared document'}`;
    } else if (effectiveType === 'formula') {
      if (!(customContent || '').trim()) {
        setIsUploadingAttachment(false);
        setFileError('Type the equation first — nothing to send yet.');
        return;
      }
      attachments.push({
        id: `att_form_${Date.now()}`,
        type: 'formula',
        title: (customTitle || '').trim() || 'Shared equation',
        content: (customContent || '').trim(),
      });
      if (!messageText) messageText = `📐 Shared equation: ${(customTitle || '').trim() || 'Shared equation'}`;
    } else if (effectiveType === 'question') {
      const q = questions.find((item) => item.id === selectedQuestionId) || questions[0];
      // F6: fresh accounts have an empty bank — without this the reference was
      // silently dropped (or, with no typed text, a BLANK bubble was posted).
      if (!q) {
        setIsUploadingAttachment(false);
        setFileError('Your question bank is empty — add a question first, or type your doubt as text.');
        return;
      }
      attachments.push({
        id: `att_q_${Date.now()}`,
        type: 'question_ref',
        title: `Question Ref: ${q.chapter} (${q.examType} ${q.year})`,
        content: q.questionText,
      });
      if (!messageText) messageText = `❓ Please explain step-by-step solution for ${q.subject} question.`;
    }

    sendMessage(
      activeChannel.id,
      messageText,
      attachments,
      { isDoubt: activeChannel.type === 'student_teacher', subject: activeChannel.subject }
    );

    // Reset form
    setIsUploadingAttachment(false);
    setIsAttachModalOpen(false);
    setSelectedAttachType(null);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setCustomTitle('');
    setCustomContent('');
    setCustomMediaUrl('');
    setInputText('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setSelectedFile(f);
    // UI-level validation: reject oversized / wrong-type files with a clear message.
    if (f) {
      const err = validateUploadFile(f);
      setFileError(err || '');
    } else {
      setFileError('');
    }
  };

  // Reusable real file picker shown in the Image / Video / File attach sections.
  const renderFilePicker = (accept: string, hints: string): React.ReactNode => {
    return (
      <div className="space-y-2">
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          className="hidden"
          aria-label={`Choose ${hints} from your device`}
          tabIndex={-1}
        />
        <Button variant="secondary" fullWidth onClick={() => fileInputRef.current?.click()}>
          <span aria-hidden="true">📂</span> Choose {hints} from your device
        </Button>
        {selectedFile ? (
          <div className="p-2.5 rounded-xl bg-slate-900 border border-emerald-500/30 flex items-center justify-between gap-2">
            <span className="text-emerald-300 text-xs font-mono truncate">{selectedFile.name}</span>
            <span className="text-xs text-slate-400 shrink-0">{formatBytes(selectedFile.size)}</span>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Choose a file from this device to send. Max 10MB — images, PDF, or a short video/audio clip.
          </p>
        )}
        {fileError && (
          <div className="p-2 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs">
            {fileError}
          </div>
        )}
      </div>
    );
  };

  // Toggle between 1-on-1 Personal Teacher Chat and Class Group for that subject
  const handleTogglePersonalOrGroup = () => {
    if (!activeChannel) return;

    if (activeChannel.type === 'student_teacher') {
      const targetGroup =
        (activeChannel.linkedGroupId && channels.find((c) => c.id === activeChannel.linkedGroupId)) ||
        channels.find((c) => c.type === 'class_group' && c.subject === activeChannel.subject);

      if (targetGroup) {
        setActiveChannelId(targetGroup.id);
      }
    } else if (activeChannel.type === 'class_group') {
      const targetTeacher =
        (activeChannel.linkedTeacherChannelId && channels.find((c) => c.id === activeChannel.linkedTeacherChannelId)) ||
        channels.find((c) => c.type === 'student_teacher' && c.subject === activeChannel.subject);

      if (targetTeacher) {
        setActiveChannelId(targetTeacher.id);
      }
    }
  };

  const handleAddEmoji = (emoji: string) => {
    setInputText((prev) => prev + emoji);
    autosizeComposer();
    composerRef.current?.focus();
  };

  /** Copy a message's text; the bubble says "Copied" for a moment. */
  const copyMessageText = (msg: ChatMessage) => {
    const text = msg.text || '';
    if (!text) return;
    const flash = () => {
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === msg.id ? null : cur)), 1400);
    };
    // In an insecure context (http, some WebViews) `navigator.clipboard` does not
    // exist and this branch simply fell through: "Copy text" did nothing. The
    // shared helper falls back to the legacy textarea path and reports the truth.
    void copyText(text).then((ok) => {
      if (ok) flash();
      else {
        setCopyNotice('Clipboard blocked — select the message text and copy it by hand.');
        rearmTimer(copyNoticeTimer, () => setCopyNotice(null), 4000);
      }
    });
  };

  /** Grow the composer with its content, up to ~4 lines. */
  const autosizeComposer = () => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  };

  const clearLongPress = () => {
    if (longPressRef.current !== null) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };

  /**
   * Reactions used to live in component state, so every 👍 disappeared on a
   * refresh and nobody else saw it. They are stored on the message now.
   */
  const handleAddReaction = (messageId: string, emoji: string) => {
    if (!activeChannel) return;
    toggleMessageReaction(activeChannel.id, messageId, emoji);
  };

  // Opening a conversation is how you read it: clear the badge and remember the
  // point from which messages are "new".
  useEffect(() => {
    if (activeChannel?.id) markChannelRead(activeChannel.id);
    // Another conversation is another context: never carry a quote, a draft
    // edit or an open action sheet across threads.
    setReplyTo(null);
    setEditingMessage(null);
    setActionMenuId(null);
  }, [activeChannel?.id]);

  const getChannelBadge = (type: ChatChannelType, subject?: SubjectName, _standardClass?: string) => {
    switch (type) {
      case 'parent_teacher':
        return (
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 flex items-center gap-1">
            <Users className="w-3 h-3 text-emerald-400" />
            <span>Parent-Faculty Link {subject ? `• ${subject}` : ''}</span>
          </span>
        );
      case 'student_teacher':
        return (
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/25 flex items-center gap-1">
            <GraduationCap className="w-3 h-3 text-blue-400" />
            <span>1-on-1 Faculty {subject ? `• ${subject}` : ''}</span>
          </span>
        );
      case 'class_group':
        return (
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 flex items-center gap-1">
            <Users className="w-3 h-3 text-indigo-400" />
            <span>Class Group {subject ? `• ${subject}` : ''}</span>
          </span>
        );
      case 'peer_student':
        return (
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/25 flex items-center gap-1">
            <User className="w-3 h-3 text-purple-400" />
            <span>Classmate (P2P)</span>
          </span>
        );
      case 'student_parent':
        return (
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/25 flex items-center gap-1">
            <Heart className="w-3 h-3 text-rose-400" />
            <span>Family Link</span>
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div id="doubt-chat-system-container" className="flex h-full min-h-0 w-full flex-col">
      {/* the page had no top-level heading — its highest heading was
          the H2 "Messages" inside the conversation column, so the document had
          no primary title for a screen reader's heading list (and no outline
          root for search engines). The chat view is a full-height messenger with
          no visual title slot, so the H1 is visually hidden: present for AT and
          crawlers, invisible in the design. */}
      <h1 className="sr-only">Chat — messages, doubts and class groups</h1>
      {/* Sleek WhatsApp/Instagram Style Messenger Container.
          Flush everywhere: no radius, border or shadow on any screen size —
          a messenger owns the whole content column (edge to edge against the
          sidebar divider and the viewport bottom), it is not a card floating
          in a page. `min-h-0` is what lets the two inner scroll areas shrink
          instead of pushing the composer off-screen. */}
      <div className={`flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden ${isPhone ? MOBILE_TONES[phoneTone].text : 'bg-slate-900'} md:grid md:grid-cols-12 md:grid-rows-1`}>
        
        {/* ================= LEFT COLUMN: Chat List Sidebar ================= */}
        <div
          id="chat-sidebar-column"
          className={`md:col-span-5 lg:col-span-4 flex w-full min-w-0 flex-col min-h-0 h-full overflow-hidden ${isPhone ? '' : 'border-r border-slate-800 bg-slate-950/70'} ${
            mobileChatView === 'chat' ? 'hidden md:flex' : 'flex'
          }`}
        >
          {isPhone && (
            <div data-mobile-shell-root="" className="shrink-0 space-y-2.5 px-3.5 pt-3">
              <MobileSearch
                tone={phoneTone}
                aria-label="Search chats"
                placeholder="Search chats, groups or SC-ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                action={addOptions.length ? (
                  <MobileButton
                    tone={phoneTone}
                    className="!px-3 !py-2 !text-xs"
                    ariaLabel={addOptions.length === 1 ? addOptions[0].label : 'Add to your chats'}
                    onClick={() => (addOptions.length === 1 ? addOptions[0].open() : setIsAddMenuOpen(true))}
                  >
                    <UserPlus size={14} aria-hidden="true" /> Add
                  </MobileButton>
                ) : undefined}
              />
              <div className="flex items-center gap-2">
                <MobilePillStrip
                  tone={phoneTone}
                  variant={phoneTone === 'institution' ? 'pill' : undefined}
                  className="min-w-0 flex-1"
                  items={phoneTabs.map((t) => ({ id: t.id, label: t.label, active: t.active }))}
                  onSelect={(id) => phoneTabs.find((t) => t.id === id)?.select()}
                />
                {(currentUser.role === 'student' || currentUser.role === 'institution_admin') && (
                  <MobileButton tone={phoneTone} variant="ghost" className="shrink-0 !rounded-full !px-2.5 !py-1 !text-[11px]" ariaLabel="Create or join a study group" onClick={() => setCurrentView('study-groups')}>
                    <Users size={12} aria-hidden="true" /> Group
                  </MobileButton>
                )}
              </div>
              {isAddMenuOpen && addOptions.length > 1 && (
                <MobileSheet tone={phoneTone} title="Add to your chats" onClose={() => setIsAddMenuOpen(false)}>
                  <div className="space-y-2">
                    {addOptions.map((opt) => (
                      <MobileButton key={opt.label} tone={phoneTone} variant="ghost" full onClick={() => { setIsAddMenuOpen(false); opt.open(); }}>
                        <opt.icon size={15} aria-hidden="true" /> {opt.label}
                      </MobileButton>
                    ))}
                  </div>
                </MobileSheet>
              )}
            </div>
          )}

          {/* Top Bar: User Profile & Role-specific Add Button */}
          {!isPhone && <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-950 p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative shrink-0">
                <img
                  src={avatarSrc(currentUser.avatar)}
                  alt={currentUser.name}
                  className="h-9 w-9 rounded-full border-2 border-indigo-500 object-contain"
                  referrerPolicy="no-referrer"
                />
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-emerald-500" />
              </div>
              <div className="min-w-0">
                <h2 className="flex items-center gap-1 truncate text-sm font-bold text-white">
                  <span>Messages</span>
                </h2>
                <span className="block truncate font-mono text-xs text-slate-400">
                  ID: <strong className="text-indigo-300">{currentUser.schoolConnectId}</strong>
                </span>
              </div>
            </div>

            {/* ONE Add control, not one button per relationship. The old pairs
                ("Add Classmate" + "Add Teacher" for students, "Add Student" +
                "Add Parent" for teachers) read as duplicates of the same action
                and fought the profile block for width; one Add button with a
                small menu of the role's options says the same thing once. A
                role with a single option (parent) skips the menu and opens its
                picker directly. quiet `secondary`, never
                a saturated fill — the view's one saturated action is the
                composer's Send. Below `sm` the label collapses to the icon and
                the role-specific `aria-label` keeps the name for assistive
                tech (and for the teacher audit, which looks for "Add Student"
                in the accessible name of this control). */}
            {addOptions.length === 1 ? (
              <Button
                id="chat-add-btn"
                variant="secondary"
                onClick={addOptions[0].open}
                aria-label={addOptions[0].label}
                title={addOptions[0].title}
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{addOptions[0].label}</span>
              </Button>
            ) : addOptions.length > 1 ? (
              <div className="relative shrink-0">
                <Button
                  id="chat-add-btn"
                  variant="secondary"
                  onClick={() => setIsAddMenuOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={isAddMenuOpen}
                  aria-label={`Add ${addOptions
                    .map((o) => o.label.replace(/^Add /, '').toLowerCase())
                    .join(' or ')} to your chats`}
                  title={addOptions.map((o) => o.title).join(' · ')}
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Add</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${isAddMenuOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </Button>
                {isAddMenuOpen && (
                  <>
                    {/* Structural control: the same tap-anywhere-to-close layer
                        the message action sheet uses. */}
                    <Button
                      variant="ghost"
                      type="button"
                      aria-label="Close add menu"
                      tabIndex={-1}
                      data-structural=""
                      className="fixed inset-0 z-40 cursor-default"
                      onClick={() => setIsAddMenuOpen(false)}
                    />
                    <div
                      role="menu"
                      aria-label="Add to your chats"
                      className="chat-pop absolute right-0 top-full z-50 mt-1.5 w-60 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-700 bg-slate-900 p-2 shadow-2xl"
                    >
                      {addOptions.map((opt) => (
                        <MenuAction
                          key={opt.label}
                          icon={opt.icon}
                          label={opt.label}
                          onClick={() => {
                            setIsAddMenuOpen(false);
                            opt.open();
                          }}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : null}
          </div>}

          {/* Teacher-Only: Class Switcher Button (Same size, directly beneath the add button / top bar) */}
          {currentUser.role === 'teacher' && (
            <div className="px-3 pt-2.5 pb-1 relative">
              <Button
                id="teacher-class-switcher-btn"
                variant="secondary"
                fullWidth
                onClick={() => setIsClassDropdownOpen((prev) => !prev)}
                className="justify-between"
                /* FIX(INFO): the title promised "Switch teaching class batch"
                   even with zero batches, so the control looked actionable and
                   then opened an empty list. Say what is actually true. */
                title={
                  teacherClasses.length === 0
                    ? 'No teaching batch assigned yet — batches are assigned by your institution admin'
                    : 'Switch teaching class batch'
                }
                aria-expanded={isClassDropdownOpen}
                aria-haspopup="listbox"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
                    <School className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-left truncate">
                    <span className="block text-xs text-indigo-300 font-semibold uppercase tracking-wider">
                      Teaching Class
                    </span>
                    <span className="text-xs font-bold text-white truncate block">
                      {currentTeacherClass?.name || 'No batch assigned'}
                    </span>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-indigo-300 transition-transform ${isClassDropdownOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </Button>

              {/* Class Dropdown Menu */}
              {isClassDropdownOpen && (
                <div
                  id="teacher-class-dropdown-menu"
                  className="chat-pop absolute left-3 right-3 top-full mt-1.5 bg-slate-950 border border-indigo-500/40 rounded-2xl shadow-2xl z-30 overflow-hidden divide-y divide-slate-800/80"
                >
                  <div className="p-2.5 bg-slate-900/90 flex items-center justify-between text-xs text-slate-300 font-semibold">
                    <span>Select Teaching Batch</span>
                    <span className="text-indigo-400 font-mono text-xs">
                      {teacherClasses.length} Classes Assigned
                    </span>
                  </div>

                  <div className="max-h-56 overflow-y-auto p-1.5 space-y-1" role="listbox" aria-label="Teaching batches">
                    {/* FIX(INFO): with no batches this used to render a header
                        reading "0 Classes Assigned" above a completely empty
                        list — an honest count but a dead end, with nothing to do
                        next. Batches are assigned by the institution admin (a
                        teacher cannot open that portal), so point at the actions
                        a batchless teacher DOES have: adding a student or a
                        parent by School-Connect ID. */}
                    {teacherClasses.length === 0 ? (
                      <div className="p-3 space-y-2">
                        <p className="text-xs text-slate-300 font-semibold">
                          No batch has been assigned to you yet.
                        </p>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          Batches are created and assigned by your institution admin, and they will
                          show up here as soon as one is. Meanwhile you can still reach anyone
                          directly — use <span className="text-emerald-300 font-semibold">Add Student</span> or{' '}
                          <span className="text-indigo-300 font-semibold">Add Parent</span> above and
                          enter their School-Connect ID.
                        </p>
                      </div>
                    ) : (
                    teacherClasses.map((cls) => {
                      const isSelected = cls.id === selectedTeacherClassId;
                      return (
                        <Button
                          key={cls.id}
                          variant={isSelected ? 'primary' : 'ghost'}
                          fullWidth
                          align="left"
                          wrap
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleTeacherClassChange(cls)}
                          className="justify-between gap-2"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold">{cls.name}</span>
                            {/* text-slate-300 on the selected blue fill keeps ~9:1
                                contrast; text-indigo-100 was 3.9:1. */}
                            <span className={`block truncate text-xs ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                              {cls.subject} • {cls.studentCount} Students • {cls.schedule}
                            </span>
                          </span>
                          {isSelected && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                        </Button>
                      );
                    })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Search Bar & Role-Filtered Category Tabs */}
          {!isPhone && <div className="p-3 border-b border-slate-800/60 space-y-2.5 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="search-chat-input"
                type="text"
                aria-label="Search chats"
                placeholder={
                  currentUser.role === 'parent'
                    ? "Search child's teachers & doubts..."
                    : currentUser.role === 'teacher'
                    ? "Search parents, students, questions..."
                    : "Search teachers, classmates, doubts..."
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-800 bg-slate-900 pl-9 pr-3.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {/* 1. STUDENT FILTER TABS (All, Teachers, Groups, Classmates, Family) */}
            {currentUser.role === 'student' && (
              <div className="no-scrollbar scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
                <FilterTab active={studentTab === 'all'} onClick={() => setStudentTab('all')} label="All" />
                <FilterTab
                  active={studentTab === 'teachers'}
                  onClick={() => setStudentTab('teachers')}
                  icon={GraduationCap}
                  label="Teachers"
                />
                <FilterTab
                  active={studentTab === 'groups'}
                  onClick={() => setStudentTab('groups')}
                  icon={Users}
                  label="Groups"
                />
                <FilterTab
                  active={studentTab === 'classmates'}
                  onClick={() => setStudentTab('classmates')}
                  icon={User}
                  label="Classmates"
                />
                <FilterTab
                  active={studentTab === 'family'}
                  onClick={() => setStudentTab('family')}
                  icon={Heart}
                  label="Family"
                />
              </div>
            )}

            {/* 2. PARENT FILTER TABS (Only All & Teachers — Classmate, Group & Family removed per user request) */}
            {currentUser.role === 'parent' && (
              <div className="no-scrollbar scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
                <FilterTab active={parentTab === 'all'} onClick={() => setParentTab('all')} label="All Chats" />
                <FilterTab
                  active={parentTab === 'teachers'}
                  onClick={() => setParentTab('teachers')}
                  icon={GraduationCap}
                  label="Child's Teachers"
                />
              </div>
            )}

            {/* 3. TEACHER FILTER TABS (All, Parents, Students, Class Groups — Classmate, Teacher & Family removed per user request) */}
            {currentUser.role === 'teacher' && (
              <div className="no-scrollbar scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
                <FilterTab active={teacherTab === 'all'} onClick={() => setTeacherTab('all')} label="All" />
                <FilterTab
                  active={teacherTab === 'parents'}
                  onClick={() => setTeacherTab('parents')}
                  icon={Users}
                  label="Parents"
                />
                <FilterTab
                  active={teacherTab === 'students'}
                  onClick={() => setTeacherTab('students')}
                  icon={GraduationCap}
                  label="Students"
                />
                <FilterTab
                  active={teacherTab === 'groups'}
                  onClick={() => setTeacherTab('groups')}
                  icon={Users}
                  label="Class Group"
                />
                {/* FIX(M15): the Students tab had no "+" of its own. */}
              </div>
            )}
          </div>}

          {/* Conversation List */}
          <div className={`chat-scroll custom-scrollbar flex-1 min-h-0 overflow-y-auto ${isPhone ? 'space-y-2.5 px-3.5 pb-24 pt-2.5' : 'space-y-0.5 p-2'}`}>
            {showCallRows && isPhone ? (
              <div className="space-y-2.5">
                {callRowsLoading && <p className={`py-6 text-center sc-text-11 ${MOBILE_TONES[phoneTone].muted}`} role="status">Loading calls…</p>}
                {!callRowsLoading && callRows.map((call) => {
                  const channel = visibleChannels.find((c) => c.id === call.channelId);
                  const mine = call.callerId === currentUser.id;
                  const missed = call.status === 'missed' || call.status === 'declined';
                  const name = channel?.title || call.callerName || 'Chat';
                  const dur = call.durationSeconds ? `${Math.floor(call.durationSeconds / 60)}:${String(call.durationSeconds % 60).padStart(2, '0')}` : '';
                  const when = new Date(call.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  const sub = missed
                    ? `✕ Missed · ${when}`
                    : `${call.kind === 'video' ? 'Video' : 'Voice'} · ${dur ? `${dur} · ` : ''}${when}`;
                  return (
                    <div key={call.id} className={`flex items-center justify-between gap-3 p-3 ${MOBILE_TONES[phoneTone].card}`}>
                      <MobileTap type="button" onClick={() => channel && handleSelectChannel(channel.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Open chat with ${name}`}>
                        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${missed ? 'bg-rose-500/15 text-rose-500 dark:text-rose-400' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'}`} aria-hidden="true">
                          {missed ? <PhoneMissed size={16} /> : mine ? <PhoneOutgoing size={16} /> : <PhoneIncoming size={16} />}
                        </span>
                        <span className="min-w-0">
                          <span className={`block truncate text-xs font-bold ${MOBILE_TONES[phoneTone].text}`}>{name}</span>
                          <span className={`block truncate text-[11px] ${missed ? 'text-rose-500 dark:text-rose-400' : MOBILE_TONES[phoneTone].muted}`}>{sub}</span>
                        </span>
                      </MobileTap>
                      <MobileButton tone={phoneTone} ariaLabel={`Call ${name}`} disabled={!channel} onClick={() => channel && handleSelectChannel(channel.id)} className="shrink-0 !px-3 !py-1.5 !text-[11px]"><Phone size={12} aria-hidden="true" /> Call</MobileButton>
                    </div>
                  );
                })}
                {!callRowsLoading && callRows.length === 0 && <p className={`py-6 text-center sc-text-11 ${MOBILE_TONES[phoneTone].muted}`}>No calls yet. Call history for your conversations appears here.</p>}
              </div>
            ) : visibleChannels.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs">
                <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-slate-800/70 text-slate-500">
                  <HelpCircle className="h-6 w-6" />
                </div>
                <p className="font-semibold text-slate-400">No chats found in this category.</p>
                {currentUser.role === 'institution_admin' && !searchQuery.trim() && (
                  <p className="mt-2 text-slate-400">Conversations your campus account is part of appear here. To reach everyone at once, send a campus notice.</p>
                )}
                {currentUser.role === 'student' && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    {(studentTab === 'all' || studentTab === 'classmates') && (
                      <Button variant="primary" onClick={openClassmatePicker}>
                        Find a Classmate
                      </Button>
                    )}
                    {(studentTab === 'all' || studentTab === 'teachers') && (
                      <Button variant="secondary" onClick={openTeacherPicker}>
                        Find a Teacher
                      </Button>
                    )}
                    {studentTab === 'groups' && (
                      <Button variant="secondary" onClick={() => setCurrentView('study-groups')}>
                        Browse or create study groups
                      </Button>
                    )}
                    {studentTab === 'family' && (
                      <p className="text-xs text-slate-400">Link a parent account before starting a family chat.</p>
                    )}
                  </div>
                )}
                {currentUser.role === 'parent' && (
                  <Button variant="primary" onClick={() => openTeacherPicker()} className="mt-3">
                    Contact Child&apos;s Teachers
                  </Button>
                )}
                {currentUser.role === 'teacher' && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    {/* FIX(M15): an empty chat screen offered a teacher only
                        "Message a Parent" — no way to reach a student, so the
                        doubt queue could never fill from this side. */}
                    <Button variant="primary" onClick={() => openStudentPicker()}>
                      Add a Student by Unique ID
                    </Button>
                    <Button variant="secondary" onClick={() => openParentPicker()}>
                      Message a Parent
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              visibleChannels.map((channel) => {
                const isSelected = channel.id === activeChannel?.id;
                const msgs = chatMessages[channel.id] || [];
                const lastMsg = msgs[msgs.length - 1];
                const glyph = channelGlyph(channel.type);
                const showChild =
                  currentUser.role === 'teacher' &&
                  channel.type === 'parent_teacher' &&
                  Boolean(channel.studentName);

                if (isPhone) {
                  const unread = channel.unreadCount || 0;
                  return (
                    <MobileTap
                      key={channel.id}
                      id={`chat-channel-item-${channel.id}`}
                      type="button"
                      onClick={() => handleSelectChannel(channel.id)}
                      className={`flex w-full items-center gap-3 p-3 text-left ${MOBILE_TONES[phoneTone].card}`}
                    >
                      <ChatFace name={channel.title} photo={channel.avatar} online={isPeerOnline(channel)} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1 sc-text-12 font-semibold">
                            <span className="truncate">{channel.title}</span>
                            {channel.isPinned && <Pin className="h-3 w-3 shrink-0 fill-amber-400/20 text-amber-500" aria-label="Pinned" />}
                          </span>
                          <span className={`shrink-0 sc-text-10 ${MOBILE_TONES[phoneTone].muted}`}>{lastMsg?.timestamp || channel.lastMessageTime}</span>
                        </span>
                        <span className="mt-0.5 flex items-center justify-between gap-2">
                          <span className={`min-w-0 truncate sc-text-11 ${MOBILE_TONES[phoneTone].muted}`}>{lastMsg ? lastMsg.text : channel.lastMessage}</span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            {channel.isDoubtChannel && (
                              <span className={`sc-text-10 font-semibold ${channel.isResolved ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>{channel.isResolved ? 'Resolved' : 'Open doubt'}</span>
                            )}
                            {unread > 0 && <span className="grid h-4 min-w-[16px] place-items-center rounded-full bg-sky-500 px-1 sc-text-10 font-bold text-slate-950">{unread > 99 ? '99+' : unread}</span>}
                          </span>
                        </span>
                        {showChild && <span className={`block truncate sc-text-10 ${MOBILE_TONES[phoneTone].muted}`}>Child: {channel.studentName}</span>}
                      </span>
                    </MobileTap>
                  );
                }

                return (
                  <div
                    key={channel.id}
                    id={`chat-channel-item-${channel.id}`}
                    onClick={() => handleSelectChannel(channel.id)}
                    role="button"
                    tabIndex={0}
                    aria-current={isSelected}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectChannel(channel.id);
                      }
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 transition ${
                      isSelected
                        ? 'border-indigo-500/40 bg-indigo-600/15'
                        : 'border-transparent hover:bg-slate-900/80'
                    }`}
                  >
                    {/* Avatar — used to be `hidden md:block`, so on a phone the
                        list was pure text with nothing to scan. */}
                    <div className="relative shrink-0">
                      <img
                        src={avatarSrc(channel.avatar)}
                        alt={channel.title}
                        className="h-11 w-11 rounded-full border border-slate-700/70 object-contain shadow-sm"
                        referrerPolicy="no-referrer"
                      />
                      {isPeerOnline(channel) && (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-slate-950 bg-emerald-500"
                          title="Online now"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      {/* line 1 — who, when, how many unread */}
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`grid h-5 w-5 shrink-0 place-items-center rounded-md ${glyph.tone}`}
                          title={glyph.label}
                        >
                          <glyph.Icon className="h-3 w-3" />
                        </span>
                        {/* this was an <h4> under the sidebar's <h2>
                            — a skipped level. Each conversation row is a sibling
                            of the "Messages" heading, so it is an <h3>. */}
                        <h3 className="flex min-w-0 items-center gap-1 text-[13px] font-bold text-white">
                          <span className="truncate">{channel.title}</span>
                          {channel.isPinned && (
                            <Pin className="h-3 w-3 shrink-0 fill-amber-400/20 text-amber-400" aria-label="Pinned" />
                          )}
                        </h3>
                        <span className="ml-auto flex shrink-0 items-center gap-1.5">
                          <span className="text-xs text-slate-500">
                            {lastMsg?.timestamp || channel.lastMessageTime}
                          </span>
                          {(channel.unreadCount || 0) > 0 && !isSelected && (
                            <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-500 px-1 text-xs font-bold text-white">
                              {channel.unreadCount > 99 ? '99+' : channel.unreadCount}
                            </span>
                          )}
                        </span>
                      </div>

                      {/* line 2 — the last message, one line only */}
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                        {lastMsg && lastMsg.senderId === currentUser.id && (
                          <Check aria-label="Read status unavailable" className="h-3 w-3 shrink-0 text-slate-500" />
                        )}
                        <span className="truncate">{lastMsg ? lastMsg.text : channel.lastMessage}</span>
                      </p>

                      {/* line 3 — only when the row genuinely has more to say */}
                      {(showChild || channel.isDoubtChannel) && (
                        <div className="mt-1 flex items-center gap-1.5">
                          {showChild && (
                            <span className="truncate rounded-md border border-blue-800/40 bg-blue-950/70 px-1.5 py-0.5 text-xs font-semibold text-blue-300">
                              Child: <strong className="font-bold text-blue-300">{channel.studentName}</strong>
                            </span>
                          )}
                          {channel.isDoubtChannel &&
                            (channel.isResolved ? (
                              <span className="flex shrink-0 items-center gap-0.5 rounded-md border border-emerald-500/30 bg-emerald-950/40 px-1.5 py-0.5 text-xs font-bold text-emerald-400">
                                <CheckCircle2 className="h-2.5 w-2.5" /> Resolved
                              </span>
                            ) : (
                              <span className="flex shrink-0 items-center gap-0.5 rounded-md border border-amber-500/30 bg-amber-950/40 px-1.5 py-0.5 text-xs font-bold text-amber-400">
                                <HelpCircle className="h-2.5 w-2.5" /> Open doubt
                              </span>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ================= RIGHT COLUMN: Active Chat Panel ================= */}
        <div
          id="chat-main-column"
          className={`md:col-span-7 lg:col-span-8 flex flex-col min-h-0 h-full md:min-h-0 overflow-hidden bg-slate-900/60 ${currentUser.role === 'student' ? 'max-md:pb-[calc(3.75rem+env(safe-area-inset-bottom))]' : ''} ${
            mobileChatView === 'list' ? 'hidden md:flex' : 'flex animate-slideLeft md:animate-none'
          }`}
        >
          {activeChannel ? (
            <>
              {/* WhatsApp/Instagram Style Header */}
              {isPhone ? (
                <MobileToneContext.Provider value={phoneTone}>
                <div data-mobile-chrome="" className={`shrink-0 border-b px-3 py-2.5 ${MOBILE_TONES[phoneTone].card} !rounded-none !border-x-0 !border-t-0 ${MOBILE_TONES[phoneTone].text}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <MobileIconButton ariaLabel="Back to conversations" onClick={() => { setPhoneMenu(false); setMobileChatView('list'); }} className="!h-8 !w-8 !border-0 !bg-transparent"><ArrowLeft className="h-5 w-5" aria-hidden="true" /></MobileIconButton>
                      <ChatFace small name={activeChannel.title} photo={activeChannel.avatar} online={isPeerOnline(activeChannel)} />
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold">{activeChannel.title}</h3>
                        <p className={`truncate sc-text-11 ${typingLabel || isPeerOnline(activeChannel) ? 'text-emerald-700 dark:text-emerald-400' : chatRealtimeStatus === 'local' ? 'text-rose-700 dark:text-rose-300' : MOBILE_TONES[phoneTone].muted}`}>
                          {typingLabel || (chatRealtimeStatus === 'local' ? 'This device only' : isPeerOnline(activeChannel) ? '● Online' : activeChannel.subtitle || (chatRealtimeStatus === 'offline' ? 'Syncing every few seconds' : chatRealtimeStatus === 'live' ? 'Offline' : 'Connecting…'))}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {activeChannel.type !== 'class_group' && (
                        <>
                          <MobileIconButton ariaLabel="Start an audio call" onClick={() => handleStartCall('audio')} className="!h-8 !w-8 !rounded-lg text-emerald-700 dark:text-emerald-400"><Phone className="h-4 w-4" aria-hidden="true" /></MobileIconButton>
                          <MobileIconButton ariaLabel="Start a video call" onClick={() => handleStartCall('video')} className={`!h-8 !w-8 !rounded-lg ${MOBILE_TONES[phoneTone].accent}`}><Video className="h-4 w-4" aria-hidden="true" /></MobileIconButton>
                        </>
                      )}
                      <MobileIconButton ariaLabel="More chat options" aria-expanded={phoneMenu} onClick={() => setPhoneMenu(!phoneMenu)} className="!h-8 !w-8 !rounded-lg"><MoreHorizontal className="h-4 w-4" aria-hidden="true" /></MobileIconButton>
                    </div>
                  </div>
                  {phoneMenu && (
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {(activeChannel.type === 'student_teacher' || activeChannel.type === 'class_group') && <MobileButton variant="ghost" onClick={() => { setPhoneMenu(false); handleTogglePersonalOrGroup(); }}>{activeChannel.type === 'student_teacher' ? 'Class group' : '1-on-1 teacher'}</MobileButton>}
                      <MobileButton variant="ghost" onClick={() => { setPhoneMenu(false); setIsCallHistoryOpen(true); }}>Call history</MobileButton>
                      {activeChannel.type === 'student_teacher' && <MobileButton variant={activeChannel.isResolved ? 'ghost' : 'soft'} aria-pressed={Boolean(activeChannel.isResolved)} onClick={() => { setPhoneMenu(false); resolveDoubt(activeChannel.id); }}>{activeChannel.isResolved ? '✓ Resolved' : 'Mark resolved'}</MobileButton>}
                    </div>
                  )}
                </div>
                </MobileToneContext.Provider>
              ) : (
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950 px-2.5 py-2.5 shadow-md z-10 sm:gap-3 sm:px-4 sm:py-3">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <div className="relative hidden shrink-0 md:block">
                    <img
                      src={avatarSrc(activeChannel.avatar)}
                      alt={activeChannel.title}
                      className="h-10 w-10 shrink-0 rounded-full border border-slate-700/70 object-contain shadow-sm"
                      referrerPolicy="no-referrer"
                    />
                    {isPeerOnline(activeChannel) && (
                      <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-slate-950 bg-emerald-500" title="Online now" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-[15px] font-bold text-white">
                        {activeChannel.title}
                      </h3>
                      {/* The wordy badge only fits from sm: up — on a phone it
                          squeezed the title down to two or three letters. */}
                      <span className="hidden shrink-0 sm:block">
                        {getChannelBadge(activeChannel.type, activeChannel.subject, activeChannel.standardClass)}
                      </span>
                    </div>
                    {/* this meta line (delivery status, "Classmate •
                        SC-…") was text-xs; it is body copy, so it takes the
                        12px step. `min-w-0` + `truncate` on the parts keep the
                        row from pushing the header actions off a narrow phone. */}
                    <p className="text-xs text-slate-400 flex items-center gap-1.5 min-w-0">
                      {/* Delivery transport: instant (Realtime) or a few seconds
                          (the fallback poll). In local mode there is no server at
                          all, so say that out loud instead of showing nothing:
                          "no chip here" was indistinguishable from "the backend
                          is just slow", while in truth a message typed in this
                          mode can never reach the other person's account. */}
                      {chatRealtimeStatus === 'local' ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 border border-rose-500/30 px-1.5 py-[1px] text-xs font-bold text-rose-300 shrink-0"
                          title={
                            isDevPanelEnabled()
                              ? 'No Supabase backend is configured for this build, so nothing you send is uploaded anywhere. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (docs/DEPLOY_CHECKLIST.md) for messages to reach other accounts.'
                              : 'These messages are saved on this device only, so the other person will not receive them. Please check your connection and try again.'
                          }
                        >
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-400" />
                          This device only
                        </span>
                      ) : (
                      <>
                      <span
                        className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                          chatRealtimeStatus === 'live'
                            ? 'bg-emerald-500'
                            : chatRealtimeStatus === 'offline'
                            ? 'bg-amber-500'
                            : 'bg-slate-500'
                        }`}
                        title={
                          chatRealtimeStatus === 'live'
                            ? 'Live — messages arrive instantly'
                            : chatRealtimeStatus === 'offline'
                            ? 'Realtime unavailable — messages arrive within a few seconds'
                            : 'Connecting…'
                        }
                      />
                      <span className="shrink-0">
                        {chatRealtimeStatus === 'live'
                          ? 'Live'
                          : chatRealtimeStatus === 'offline'
                          ? 'Syncing every few seconds'
                          : 'Connecting…'}
                      </span>
                      </>
                      )}
                      <span className="shrink-0 text-slate-400" aria-hidden="true">•</span>
                      {typingLabel ? (
                        <span className="flex min-w-0 items-center gap-1.5 font-bold text-indigo-300">
                          <span className="flex items-end gap-0.5">
                            <span className="h-1 w-1 animate-bounce rounded-full bg-indigo-400" />
                            <span className="h-1 w-1 animate-bounce rounded-full bg-indigo-400 [animation-delay:120ms]" />
                            <span className="h-1 w-1 animate-bounce rounded-full bg-indigo-400 [animation-delay:240ms]" />
                          </span>
                          <span className="truncate">{typingLabel}</span>
                        </span>
                      ) : (
                        <span className="truncate">
                          {activeChannel.subtitle ||
                            (isPeerOnline(activeChannel)
                              ? 'Active now'
                              : chatMessages[activeChannel.id]?.length
                              ? `Last message ${chatMessages[activeChannel.id][chatMessages[activeChannel.id].length - 1].timestamp || ''}`.trim()
                              : 'No messages yet')}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Right Action Icons & Personal ↔ Group Toggle */}
                <div className="flex shrink-0 items-center gap-1.5">
                  {/* 1-Click Switcher: Personal Doubt ↔ Class Group */}
                  {(activeChannel.type === 'student_teacher' || activeChannel.type === 'class_group') && (
                    <Button
                      variant="secondary"
                      onClick={handleTogglePersonalOrGroup}
                      title={
                        activeChannel.type === 'student_teacher'
                          ? `Switch to ${activeChannel.subject || ''} Class Group`
                          : `Switch to 1-on-1 Teacher Chat`
                      }
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
                      <span className="hidden lg:inline">
                        {activeChannel.type === 'student_teacher' ? 'Class Group' : '1-on-1 Teacher'}
                      </span>
                    </Button>
                  )}

                  {/* Call history — the call log is written to `calls`; this is
                      the screen that finally lets you read it back. */}
                  <Button
                    variant="secondary"
                    onClick={() => setIsCallHistoryOpen(true)}
                    title="Call history"
                    aria-label="Call history"
                  >
                    <History className="w-4 h-4" aria-hidden="true" />
                  </Button>

                  {activeChannel.type !== 'class_group' ? (
                    <>
                      {/* Audio Call — real WebRTC (see src/lib/webrtc.ts) */}
                      <Button
                        variant="secondary"
                        onClick={() => handleStartCall('audio')}
                        title="Start an audio call"
                        aria-label="Start an audio call"
                      >
                        <Phone className="w-4 h-4" aria-hidden="true" />
                      </Button>

                      {/* Video Call — real WebRTC */}
                      <Button
                        variant="secondary"
                        onClick={() => handleStartCall('video')}
                        title="Start a video call"
                        aria-label="Start a video call"
                      >
                        <Video className="w-4 h-4" aria-hidden="true" />
                      </Button>
                    </>
                  ) : (
                    <span
                      className="hidden sm:inline-flex rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-400"
                      title="Group calling is not enabled for class groups"
                    >
                      Group calls off
                    </span>
                  )}

                  {/* Resolve Doubt button for teachers */}
                  {activeChannel.type === 'student_teacher' && (
                    <Button
                      variant={activeChannel.isResolved ? 'secondary' : 'primary'}
                      onClick={() => resolveDoubt(activeChannel.id)}
                      aria-pressed={Boolean(activeChannel.isResolved)}
                    >
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${activeChannel.isResolved ? 'text-emerald-400' : ''}`}
                        aria-hidden="true"
                      />
                      <span className="hidden sm:inline">
                        {activeChannel.isResolved ? 'Resolved' : 'Mark Resolved'}
                      </span>
                    </Button>
                  )}
                </div>
              </div>
              )}

              {/* Chat Feed (Original Style Wallpaper) */}
              <div ref={feedRef} onScroll={(e) => {
                const el = e.currentTarget;
                nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 80;
                if (nearBottomRef.current) setHasNewMessages(false);
              }} className={`chat-feed-scroll chat-wallpaper chat-scroll custom-scrollbar flex-1 min-h-0 overflow-y-auto ${isPhone ? 'px-3.5 py-3' : 'px-3 py-4 sm:px-5'}`}>
                
                {/* Channel privacy banner (transport-secured + access-controlled; NOT end-to-end encrypted) */}
                <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-center max-w-sm mx-auto">
                  <span className="text-xs text-slate-400 flex items-center justify-center gap-1.5 font-medium">
                    <Lock className="w-3 h-3 text-amber-400" />
                    <span>
                      {activeChannel.type === 'parent_teacher'
                        ? 'Direct parent-faculty communication link.'
                        : activeChannel.type === 'student_parent'
                        ? 'Private parent channel. Visible to you & parent.'
                        : activeChannel.type === 'student_teacher'
                        ? '1-on-1 Academic Doubt. Visible to you & assigned teacher.'
                        : activeChannel.type === 'peer_student'
                        ? 'Peer student study chat. Safe & moderated.'
                        : 'Class subject group. Messages visible to batchmates.'}
                    </span>
                  </span>
                </div>

                {currentMessages.length === 0 && (
                  <div className="mx-auto mt-3 w-full max-w-sm rounded-2xl border border-slate-800/80 bg-slate-900/80 p-5 text-center shadow-sm backdrop-blur-sm">
                    <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-indigo-600/15 text-indigo-300">
                      <MessageSquare className="h-6 w-6" />
                    </div>
                    <h3 className="text-sm font-bold text-white">No messages yet</h3>
                    <p className="mx-auto mt-1 max-w-[17rem] text-xs leading-relaxed text-slate-400">
                      {activeChannel.type === 'student_teacher'
                        ? 'Ask your first doubt — it stays between you and this teacher.'
                        : activeChannel.type === 'class_group'
                        ? 'This is the batch group. Say hello or drop a doubt for everyone.'
                        : activeChannel.type === 'peer_student'
                        ? 'You are connected. Break the ice or plan a revision session.'
                        : activeChannel.type === 'parent_teacher'
                        ? 'Message this teacher about your child.'
                        : 'Say hello — messages here stay between the two of you.'}
                    </p>
                    <div className="mt-3.5 flex flex-wrap justify-center gap-1.5">
                      {starterPrompts.map((prompt) => (
                        <Chip
                          key={prompt}
                          onClick={() => {
                            setInputText(prompt);
                            composerRef.current?.focus();
                          }}
                        >
                          {prompt}
                        </Chip>
                      ))}
                    </div>
                  </div>
                )}

                {feedItems.map((item, index) => {
                  if (item.kind === 'day') {
                    return (
                      <div key={item.key} className="sticky top-0 z-10 flex justify-center py-1.5">
                        <span className="rounded-full border border-slate-700/70 bg-slate-900/90 px-3 py-1 text-xs font-bold text-slate-300 shadow-sm backdrop-blur-sm">
                          {item.label}
                        </span>
                      </div>
                    );
                  }

                  const { msg, isMine, groupStart, reactions } = item;
                  const menuOpen = actionMenuId === msg.id;

                  return (
                    <div
                      key={item.key}
                      className={`group relative flex max-w-[88%] gap-2 sm:max-w-[78%] lg:max-w-[70%] ${
                        isMine ? 'ml-auto flex-row-reverse' : ''
                      } ${index === 0 ? 'mt-1' : groupStart ? 'mt-3' : 'mt-1'}`}
                    >
                      {/* Avatar column — the other side only, and only on the first
                          message of a burst (repeating it on every line is what made
                          the thread look busy). */}
                      {!isMine && (
                        <div className="w-8 shrink-0 self-start">
                          {groupStart && (
                            <img
                              src={avatarSrc(msg.senderAvatar) || PLACEHOLDER_IMAGE}
                              alt={msg.senderName}
                              className="h-8 w-8 rounded-full border border-slate-700/70 object-contain shadow-sm"
                              referrerPolicy="no-referrer"
                            />
                          )}
                        </div>
                      )}

                      {/* Bubble with tail */}
                      <div className="relative flex min-w-0 flex-col gap-1">
                        {!isMine && groupStart && (
                          isPhone ? (
                            <span className={`px-1 text-[10px] font-semibold ${MOBILE_TONES[phoneTone].accent}`}>{msg.senderName}</span>
                          ) : (
                            <div className="flex items-center gap-1.5 px-1 text-xs">
                              <span className="font-bold text-slate-200">{msg.senderName}</span>
                              <span className="rounded-md bg-slate-800/90 px-1.5 py-0.5 text-xs font-semibold capitalize text-slate-400">
                                {msg.senderRole}
                              </span>
                            </div>
                          )
                        )}

                        <div
                          className={`relative shadow-sm ${
                            isPhone
                              ? `px-3.5 py-2 text-[13px] leading-snug ${isMine ? 'rounded-2xl rounded-br-none bg-indigo-600 text-white' : `rounded-2xl rounded-bl-none ${MOBILE_TONES[phoneTone].cardSoft} ${MOBILE_TONES[phoneTone].text}`}`
                              : `px-3 py-2 text-sm leading-relaxed ${isMine ? `bg-indigo-600 text-white ${groupStart ? 'rounded-2xl rounded-tr-md' : 'rounded-2xl'}` : `border border-slate-700/70 bg-slate-800 text-slate-100 ${groupStart ? 'rounded-2xl rounded-tl-md' : 'rounded-2xl'}`}`
                          }`}
                          onTouchStart={() => {
                            clearLongPress();
                            longPressRef.current = window.setTimeout(() => setActionMenuId(msg.id), 450);
                          }}
                          onTouchEnd={clearLongPress}
                          onTouchMove={clearLongPress}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            setActionMenuId(menuOpen ? null : msg.id);
                          }}
                        >
                          {/* Quoted message when this one is a reply */}
                          {msg.replyTo && (
                            <div
                              className={`mb-1.5 rounded-lg border-l-2 px-2 py-1 text-xs leading-snug ${
                                isMine
                                  ? 'border-white/45 bg-white/10 text-white/90'
                                  : 'border-indigo-400 bg-slate-900/70 text-slate-300'
                              }`}
                            >
                              <span className="block font-bold">{msg.replyTo.senderName}</span>
                              <span className="block truncate opacity-90">{msg.replyTo.text}</span>
                            </div>
                          )}

                          {/* Text message */}
                          {msg.isDeleted ? (
                            <p className="whitespace-pre-line text-sm italic text-slate-400/90">
                              This message was deleted.
                            </p>
                          ) : editingMessage?.id === msg.id ? (
                            <div className="space-y-1.5 py-0.5">
                              <input
                                autoFocus
                                value={editingMessage.text}
                                onChange={(e) => setEditingMessage({ id: msg.id, text: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && editingMessage.text.trim()) {
                                    editChatMessage(activeChannel!.id, msg.id, editingMessage.text.trim());
                                    setEditingMessage(null);
                                  }
                                  if (e.key === 'Escape') setEditingMessage(null);
                                }}
                                className="w-full text-sm px-2 py-1.5 rounded-lg bg-slate-950 border border-indigo-500/50 text-white focus:outline-none"
                              />
                              <div className="flex items-center justify-end gap-1.5 text-xs">
                                <Button variant="ghost" onClick={() => setEditingMessage(null)}>
                                  Cancel
                                </Button>
                                <Button
                                  variant="primary"
                                  disabled={!editingMessage.text.trim()}
                                  onClick={() => {
                                    if (!activeChannel) return;
                                    editChatMessage(activeChannel.id, msg.id, editingMessage.text.trim());
                                    setEditingMessage(null);
                                  }}
                                >
                                  Save
                                </Button>
                              </div>
                            </div>
                          ) : (
                            msg.text && <p className="whitespace-pre-line break-words">{msg.text}</p>
                          )}

                          {/* Render Multimedia Attachments (a recalled message keeps nothing) */}
                          {!msg.isDeleted && msg.attachments && msg.attachments.length > 0 && (
                            <div className="mt-2 space-y-2 border-t border-black/10 pt-2 dark:border-white/15">
                              {msg.attachments.map((att) => {
                                // 1. Audio Note
                                if (att.type === 'audio') {
                                  return (
                                    <AudioPlayerBubble
                                      key={att.id}
                                      duration={att.duration || '0:30'}
                                      isMine={isMine}
                                      src={att.mediaUrl}
                                    />
                                  );
                                }

                                // 2. Image / Photo
                                if (att.type === 'image' && (att.previewUrl || att.mediaUrl)) {
                                  return (
                                    <div
                                      key={att.id}
                                      tabIndex={0}
                                      aria-label={`Open ${att.title || 'image'} in viewer`}
                                      onClick={() => setActiveLightboxMedia(att)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                          e.preventDefault();
                                          setActiveLightboxMedia(att);
                                        }
                                      }}
                                      className="cursor-pointer group/img relative rounded-xl overflow-hidden border border-slate-700"
                                    >
                                      <img
                                        src={att.previewUrl || att.mediaUrl}
                                        alt={att.title}
                                        className="max-h-56 w-full object-cover group-hover/img:scale-105 transition-transform duration-200"
                                        referrerPolicy="no-referrer"
                                        // M4: attachment URLs are time-boxed signed links — if one
                                        // expired, renew it once (channel members only) instead of
                                        // showing a broken image.
                                        onError={(e) => {
                                          const el = e.currentTarget;
                                          if (el.dataset.refreshed || !activeChannel?.id) return;
                                          el.dataset.refreshed = '1';
                                          const src = att.previewUrl || att.mediaUrl || '';
                                          void refreshUploadUrl(src, activeChannel.id)
                                            .then((fresh) => {
                                              if (fresh && fresh !== src) el.src = fresh;
                                            })
                                            // A refused/expired link is the normal case here;
                                            // it must not become an unhandled rejection.
                                            .catch(() => { /* keep the broken-image state */ });
                                        }}
                                      />
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1">
                                        <span>Click to Zoom</span>
                                      </div>
                                      {att.title && (
                                        <div className="p-1.5 bg-slate-950/80 text-xs text-slate-300 font-semibold truncate">
                                          📷 {att.title}
                                        </div>
                                      )}
                                    </div>
                                  );
                                }

                                // 3. Video
                                if (att.type === 'video') {
                                  return (
                                    <div
                                      key={att.id}
                                      tabIndex={0}
                                      aria-label={`Open ${att.title || 'video'} in viewer`}
                                      onClick={() => setActiveLightboxMedia(att)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                          e.preventDefault();
                                          setActiveLightboxMedia(att);
                                        }
                                      }}
                                      className="cursor-pointer relative rounded-xl overflow-hidden border border-slate-700 bg-slate-950 group/vid"
                                    >
                                      <img
                                        src={att.previewUrl || PLACEHOLDER_IMAGE}
                                        alt={att.title}
                                        className="h-36 w-full object-cover opacity-70 group-hover/vid:opacity-90 transition-opacity"
                                        referrerPolicy="no-referrer"
                                      />
                                      <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="w-10 h-10 rounded-full bg-indigo-600/90 text-white flex items-center justify-center shadow-lg group-hover/vid:scale-110 transition-transform">
                                          <Play className="w-5 h-5 fill-current ml-0.5" />
                                        </div>
                                      </div>
                                      <div className="absolute bottom-0 inset-x-0 p-1.5 bg-slate-950/80 flex items-center justify-between text-xs text-white">
                                        <span className="font-semibold truncate">{att.title}</span>
                                        {/* Only show a duration we actually know — never a fake "02:40". */}
                                        {att.duration && <span className="font-mono text-indigo-300">{att.duration}</span>}
                                      </div>
                                    </div>
                                  );
                                }

                                // 4. File / PDF Document
                                if (att.type === 'file' || att.type === 'pdf') {
                                  return (
                                    <div
                                      key={att.id}
                                      className="p-3 rounded-xl bg-slate-950/80 border border-amber-500/30 text-amber-200 flex items-center justify-between gap-3 shadow-inner"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-9 h-9 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                                          <FileText className="w-5 h-5" />
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-xs font-bold text-white truncate">{att.title}</p>
                                          <span className="text-xs text-slate-400 font-mono">
                                            {att.fileSize || 'PDF Document'}
                                          </span>
                                        </div>
                                      </div>
                                      {/* Open the REAL file when a URL exists; hide the button
                                          otherwise — a fake alert() pretending to open it is a bug. */}
                                      {(att.mediaUrl || att.previewUrl) && (
                                        <a
                                          href={att.mediaUrl || att.previewUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          download={att.title}
                                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold inline-flex items-center"
                                          title="Download/View PDF"
                                        >
                                          <Download className="w-3.5 h-3.5" />
                                        </a>
                                      )}
                                    </div>
                                  );
                                }

                                // 5. Math Formula Card
                                if (att.type === 'formula') {
                                  return (
                                    <div
                                      key={att.id}
                                      className="p-3 rounded-xl bg-slate-950/90 border border-indigo-500/40 text-slate-200 space-y-1.5"
                                    >
                                      <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-400 uppercase tracking-wider">
                                        <Code2 className="w-3.5 h-3.5" />
                                        <span>{att.title}</span>
                                      </div>
                                      <div className="font-mono text-xs bg-slate-900 p-2.5 rounded-lg text-emerald-300 font-bold border border-slate-800 select-all">
                                        {att.content}
                                      </div>
                                    </div>
                                  );
                                }

                                // 6. Question Bank Reference
                                if (att.type === 'question_ref') {
                                  return (
                                    <div
                                      key={att.id}
                                      className="p-3 rounded-xl bg-slate-950/90 border border-blue-500/40 text-slate-300 space-y-1.5"
                                    >
                                      <div className="flex items-center gap-1.5 text-xs font-bold text-blue-400 uppercase tracking-wider">
                                        <HelpCircle className="w-3.5 h-3.5" />
                                        <span>{att.title}</span>
                                      </div>
                                      <p className="text-xs text-slate-300 bg-slate-900 p-2 rounded-lg border border-slate-800 font-sans">
                                        &ldquo;{att.content}&rdquo;
                                      </p>
                                    </div>
                                  );
                                }

                                return null;
                              })}
                            </div>
                          )}

                          {/* Message time, ticks and the actions trigger */}
                          <div
                            className={`mt-1 flex items-center gap-1.5 ${isPhone ? 'text-[10px]' : 'text-xs'} ${
                              isMine ? (isPhone ? 'justify-end text-white/70' : 'justify-end text-slate-300') : isPhone ? `justify-start ${MOBILE_TONES[phoneTone].muted}` : 'justify-start text-slate-400'
                            }`}
                          >
                            {copiedId === msg.id && (
                              <span className="font-bold text-emerald-400">Copied</span>
                            )}
                            {copyNotice && (
                              <span role="alert" className="font-bold text-amber-300">
                                {copyNotice}
                              </span>
                            )}
                            <span>{msg.timestamp}</span>
                            {msg.isEdited && <span className="italic opacity-80">(edited)</span>}
                            {isMine &&
                              (failedSet.has(msg.id) ? (
                                <span
                                  className="flex items-center gap-1 text-rose-300"
                                  title="Not delivered — this message never reached the server"
                                  aria-label="Not delivered"
                                >
                                  <AlertTriangle className="h-3.5 w-3.5 text-rose-300" />
                                  <span className="text-xs font-bold uppercase tracking-wide">Not sent</span>
                                  <Button variant="ghost" onClick={retryChatSync} className="px-1 py-0 min-h-0">
                                    <span className="underline decoration-dotted">Retry</span>
                                  </Button>
                                </span>
                              ) : (
                                <span title="Delivered to the server" aria-label="Delivered">
                                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                                </span>
                              ))}
                            {!msg.isDeleted && (
                              <Button
                                variant="ghost"
                                onClick={() => setActionMenuId(menuOpen ? null : msg.id)}
                                aria-label="Message actions"
                                title="Message actions"
                                aria-haspopup="menu"
                                aria-expanded={menuOpen}
                                className={`min-h-0 px-1 py-0.5 ${
                                  menuOpen ? 'opacity-100' : 'opacity-70 md:opacity-0 md:group-hover:opacity-100'
                                }`} stateful>
                                <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                            )}
                          </div>
                        </div>

                        {/* Action sheet — long press on touch, ⋯ anywhere. Reactions,
                            reply, copy and (on your own messages) edit/delete live
                            here, so they exist on a phone too. */}
                        {menuOpen && (
                          <>
                            {/* Structural control: a full-screen click-catcher with no
                                surface of its own, so it is not part of the button
                                vocabulary (the audit script counts it separately). */}
                            <Button variant="ghost"
                              type="button"
                              aria-label="Close message actions"
                              tabIndex={-1}
                              data-structural=""
                              className="fixed inset-0 z-40 cursor-default"
                              onClick={() => setActionMenuId(null)}
                            />
                            <div
                              role="menu"
                              className={`chat-pop absolute bottom-full z-50 mb-1.5 w-60 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-700 bg-slate-900 p-2 shadow-2xl ${
                                isMine ? 'right-0' : 'left-0'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-0.5 pb-1.5">
                                {QUICK_REACTIONS.map((emoji) => (
                                  <Button variant="ghost"
                                    key={emoji}
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      handleAddReaction(msg.id, emoji);
                                      setActionMenuId(null);
                                    }}
                                    aria-label={`React with ${emoji}`}
                                    data-glyph-cell=""
                                    className={GLYPH_CELL}
                                  >
                                    <span aria-hidden="true">{emoji}</span>
                                  </Button>
                                ))}
                              </div>
                              <div className="my-1 h-px bg-slate-800" />
                              <MenuAction
                                icon={Reply}
                                label="Reply"
                                onClick={() => {
                                  setReplyTo({
                                    senderName: msg.senderName,
                                    text: msg.text || msg.attachments?.[0]?.title || 'Attachment',
                                  });
                                  setActionMenuId(null);
                                  composerRef.current?.focus();
                                }}
                              />
                              {msg.text && !msg.isDeleted && (
                                <MenuAction
                                  icon={Copy}
                                  label={copiedId === msg.id ? 'Copied' : 'Copy text'}
                                  onClick={() => {
                                    copyMessageText(msg);
                                    setActionMenuId(null);
                                  }}
                                />
                              )}
                              {isMine && msg.text && !msg.isDeleted && (
                                <MenuAction
                                  icon={Edit3}
                                  label="Edit"
                                  onClick={() => {
                                    setEditingMessage({ id: msg.id, text: msg.text });
                                    setActionMenuId(null);
                                  }}
                                />
                              )}
                              {isMine && !msg.isDeleted && (
                                <MenuAction
                                  icon={Trash2}
                                  label="Delete"
                                  danger
                                  onClick={() => {
                                    if (activeChannel) deleteChatMessage(activeChannel.id, msg.id);
                                    setActionMenuId(null);
                                  }}
                                />
                              )}
                            </div>
                          </>
                        )}

                        {/* Display Reactions */}
                        {reactions.length > 0 && (
                          <div
                            className={`-mt-0.5 flex flex-wrap gap-1 ${
                              isMine ? 'justify-end pr-1' : 'justify-start pl-1'
                            }`}
                          >
                            {reactions.map((r) => (
                              <Button variant="ghost"
                                key={r.emoji}
                                type="button"
                                onClick={() => handleAddReaction(msg.id, r.emoji)}
                                title={`${r.count} reaction${r.count === 1 ? '' : 's'} — tap to toggle yours`}
                                aria-label={`${r.emoji} reaction${r.count === 1 ? '' : 's'}${
                                  r.mine ? ', yours — tap to remove' : ' — tap to add yours'
                                }`}
                                aria-pressed={r.mine}
                                data-glyph-cell=""
                                className={`${GLYPH_CELL} h-7 w-auto min-w-7 gap-0.5 rounded-full border px-1.5 text-xs shadow-xs ${
                                  r.mine
                                    ? 'border-indigo-500/50 bg-indigo-600/25 text-slate-100'
                                    : 'border-slate-700 bg-slate-800 text-slate-200'
                                }`} stateful>
                                <span aria-hidden="true">{r.emoji}</span>
                                {r.count > 1 && <span className="text-xs" aria-hidden="true">{r.count}</span>}
                              </Button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* ================= INPUT FOOTER (WhatsApp / Insta Style) ================= */}
              <div className={isPhone ? `relative z-20 shrink-0 ${MOBILE_TONES[phoneTone].card} !rounded-none !border-x-0 !border-b-0 px-2.5 py-2 safe-area-pb` : 'relative z-20 shrink-0 border-t border-slate-800 bg-slate-950 px-2.5 pt-2.5 safe-area-pb sm:px-3 sm:pt-3'}>
                {/* Jump-to-latest floats over the feed. It used to be a strip
                    between the feed and the composer, which shoved the whole
                    input bar down every time a message arrived while you were
                    reading history. */}
                {hasNewMessages && (
                  <Button
                    variant="secondary"
                    onClick={scrollToLatest}
                    aria-label="New messages — jump to latest"
                    className="absolute -top-12 left-1/2 z-30 -translate-x-1/2"
                  >
                    <ChevronDown className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                    <span>New messages</span>
                  </Button>
                )}
                {/* Mic unavailable notice — never pretend a recording happened */}
                {micError && (
                  <div className="mb-2 p-2 rounded-xl bg-amber-950/50 border border-amber-500/40 text-amber-200 text-xs flex items-start gap-2">
                    <Mic className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span className="flex-1">{micError}</span>
                    <Button
                      variant="ghost"
                      onClick={() => setMicError('')}
                      title="Dismiss"
                      aria-label="Dismiss the microphone notice"
                      className="min-h-0 px-1 py-0.5"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                )}
                {/* Delivery failure — the other person did NOT get these */}
                {chatSyncError && (
                  <div className="flex items-center gap-2.5 p-2.5 mb-2 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs">
                    <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                    <p className="flex-1 min-w-0">
                      <strong>Message not delivered.</strong> {chatSyncError.message} It is saved on
                      this device — retry when the connection is back.
                    </p>
                    <Button variant="danger" onClick={retryChatSync} className="shrink-0">
                      Retry
                    </Button>
                  </div>
                )}

                {/* Voice Note Recording Live Bar */}
                {isVoiceRecording ? (
                  <div className="flex items-center justify-between gap-3 p-2 bg-rose-950/60 border border-rose-500/40 rounded-2xl animate-pulse">
                    <div className="flex items-center gap-2 text-rose-300 text-xs font-bold">
                      <Mic className="w-4 h-4 text-rose-400 animate-bounce" />
                      <span>Recording Voice Note...</span>
                      <span className="font-mono text-white">
                        00:{recordingSeconds < 10 ? '0' : ''}{recordingSeconds}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" onClick={cancelVoiceRecording}>
                        Cancel
                      </Button>
                      <Button variant="danger" onClick={handleSendVoiceNote}>
                        <Send className="w-3 h-3" aria-hidden="true" />
                        <span>Send Voice</span>
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* The message this one is replying to */}
                    {replyTo && (
                      <div className="mb-2 flex items-start gap-2 rounded-xl border-l-2 border-indigo-500 bg-slate-900 px-3 py-2">
                        <Reply className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-indigo-300">
                            Replying to {replyTo.senderName}
                          </p>
                          <p className="truncate text-xs text-slate-400">{replyTo.text}</p>
                        </div>
                        <Button
                          variant="ghost"
                          onClick={() => setReplyTo(null)}
                          title="Cancel reply"
                          aria-label="Cancel reply"
                          className="min-h-0 px-1 py-1"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    )}

                    <form onSubmit={handleSend} className={`flex items-end ${isPhone ? 'gap-2' : 'gap-1.5 sm:gap-2'}`}>
                      {/* Attach Media Menu Trigger */}
                      {isPhone ? (
                        <MobileIconButton tone={phoneTone} ariaLabel="Attach image, video, file, formula or question" onClick={() => setIsAttachModalOpen(true)} className={`!h-10 !w-10 !rounded-full ${MOBILE_TONES[phoneTone].accent}`}>
                          <Paperclip size={17} aria-hidden="true" />
                        </MobileIconButton>
                      ) : (
                      <Button
                        variant="secondary"
                        onClick={() => setIsAttachModalOpen(true)}
                        className="shrink-0"
                        title="Attach Image, Video, File, Formula, Question"
                        // FIX(a7): icon-only control — the accessible name the
                        // title attribute alone cannot be relied on to provide.
                        aria-label="Attach image, video, file, formula or question"
                      >
                        <Paperclip className="h-[18px] w-[18px]" aria-hidden="true" />
                      </Button>
                      )}

                      {/* Emoji Picker Button */}
                      <div className="relative shrink-0">
                        {isPhone ? (
                          <MobileIconButton tone={phoneTone} ariaLabel="Add emoji" aria-expanded={showEmojiPicker} aria-haspopup="menu" onClick={() => setShowEmojiPicker((prev) => !prev)} className={`!h-10 !w-10 !rounded-full ${MOBILE_TONES[phoneTone].muted}`}>
                            <Smile size={17} aria-hidden="true" />
                          </MobileIconButton>
                        ) : (
                        <Button
                          variant="secondary"
                          onClick={() => setShowEmojiPicker((prev) => !prev)}
                          aria-label="Add emoji"
                          title="Add Emoji"
                          aria-expanded={showEmojiPicker}
                          aria-haspopup="menu"
                        >
                          <Smile className="h-[18px] w-[18px]" aria-hidden="true" />
                        </Button>
                        )}

                        {/* Emoji Popup — a grid now; the old single row of ten
                            overflowed a narrow phone and never closed itself. */}
                        {showEmojiPicker && (
                          <>
                            <Button variant="ghost"
                              type="button"
                              aria-label="Close emoji picker"
                              tabIndex={-1}
                              data-structural=""
                              className="fixed inset-0 z-30 cursor-default"
                              onClick={() => setShowEmojiPicker(false)}
                            />
                            <div className="chat-pop absolute bottom-full left-0 z-40 mb-2 w-[15.5rem] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-700 bg-slate-900 p-2 shadow-2xl">
                              <div className="grid grid-cols-6 gap-1">
                                {EMOJI_CHOICES.map((emoji) => (
                                  <Button variant="ghost"
                                    key={emoji}
                                    type="button"
                                    onClick={() => handleAddEmoji(emoji)}
                                    aria-label={`Insert ${emoji}`}
                                    data-glyph-cell=""
                                    className={GLYPH_CELL}
                                  >
                                    <span aria-hidden="true">{emoji}</span>
                                  </Button>
                                ))}
                              </div>
                            </div>
                          </>
                        )}
                      </div>

                      {/* Main Input — a real multi-line field: Enter sends,
                          Shift+Enter adds a line, and it grows to ~4 lines. */}
                      <div className="relative min-w-0 flex-1">
                        <textarea
                          id="message-text-input"
                          aria-label="Message"
                          ref={composerRef}
                          rows={1}
                          maxLength={2000}
                          placeholder={isPhone ? 'Message...' : 'Type a doubt, question, or message...'}
                          value={inputText}
                          onChange={(e) => {
                            setInputText(e.target.value);
                            autosizeComposer();
                            if (activeChannel && e.target.value) notifyTyping(activeChannel.id);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              handleSend();
                            }
                            if (e.key === 'Escape' && replyTo) setReplyTo(null);
                          }}
                          className={isPhone ? `custom-scrollbar max-h-32 min-h-[2.5rem] w-full resize-none rounded-full border ${MOBILE_TONES[phoneTone].hairline} ${MOBILE_TONES[phoneTone].cardSoft} px-4 py-2.5 text-xs leading-relaxed ${MOBILE_TONES[phoneTone].text} focus:outline-none` : 'custom-scrollbar max-h-32 min-h-[2.5rem] w-full resize-none rounded-2xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-sm leading-relaxed text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none'}
                        />
                        {inputText.length > 1800 && (
                          <span className="absolute -top-2 right-3 rounded-full bg-slate-800 px-1.5 py-0.5 text-xs font-bold text-amber-300">
                            {2000 - inputText.length} left
                          </span>
                        )}
                      </div>

                      {/* Voice Record or Send Button */}
                      {inputText.trim() ? (
                        <Button
                          id="send-message-btn"
                          type="submit"
                          variant="primary"
                          className={isPhone ? 'shrink-0 !h-10 !w-10 !min-h-0 max-md:!min-h-0 !p-0 !rounded-full !border-transparent !bg-indigo-600 text-white hover:!bg-indigo-500' : 'shrink-0'}
                          title="Send Message"
                          // FIX(a5): icon-only control with no text node. `title` is
                          // only a last-resort accessible name and is not reliably
                          // exposed, so a screen reader could announce nothing but
                          // "button". Same class as a1/a2 in ConnectAIAssistant.
                          aria-label="Send message"
                        >
                          <Send className="h-[18px] w-[18px]" aria-hidden="true" />
                        </Button>
                      ) : isPhone ? (
                          <MobileIconButton tone={phoneTone} ariaLabel="Record voice note" onClick={startVoiceRecording} className={`!h-10 !w-10 !rounded-full ${MOBILE_TONES[phoneTone].muted}`}>
                            <Mic size={17} aria-hidden="true" />
                          </MobileIconButton>
                      ) : (
                        <Button
                          id="record-voice-btn"
                          variant="secondary"
                          onClick={startVoiceRecording}
                          className="shrink-0"
                          title="Record Voice Note (uses microphone)"
                          aria-label="Record voice note" // FIX(a6): icon-only control
                        >
                          <Mic className="h-[18px] w-[18px]" aria-hidden="true" />
                        </Button>
                      )}
                    </form>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="chat-wallpaper flex flex-1 flex-col items-center justify-center p-8 text-center text-slate-500">
              <div className="mb-4 grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-tr from-indigo-600/25 to-purple-600/20 ring-1 ring-inset ring-indigo-500/30">
                <MessageSquare className="h-8 w-8 text-indigo-300" />
              </div>
              <h3 className="mb-1 text-sm font-bold text-slate-300">Select a Conversation</h3>
              <p className="max-w-xs text-xs leading-relaxed text-slate-500">
                Choose a chat from the left sidebar to start messaging.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ================= MODALS & POPUPS ================= */}

      {/* MODAL 1: Multimedia Attachment Form Modal */}
      {isAttachModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="animate-scaleUp max-h-[90vh] overflow-y-auto custom-scrollbar bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-indigo-400" />
                <span>Add Rich Attachment to Doubt</span>
              </h3>
              <Button
                variant="ghost"
                onClick={() => {
                  setIsAttachModalOpen(false);
                  setSelectedAttachType(null);
                }}
                title="Close"
                aria-label="Close attachment options"
                className="min-h-0 px-1 py-1"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>

            {/* Attachment Type Chooser */}
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {([
                { type: 'image', label: 'Photo/Img', icon: ImageIcon, color: 'text-sky-400 bg-sky-950/60' },
                { type: 'video', label: 'Video Clip', icon: Video, color: 'text-indigo-400 bg-indigo-950/60' },
                { type: 'file', label: 'PDF Doc', icon: FileText, color: 'text-amber-400 bg-amber-950/60' },
                { type: 'formula', label: 'Formula', icon: Code2, color: 'text-emerald-400 bg-emerald-950/60' },
                { type: 'question', label: 'CBT PYQ', icon: HelpCircle, color: 'text-purple-400 bg-purple-950/60' },
              ] as const).map((item) => {
                const Icon = item.icon;
                const isSel = selectedAttachType === item.type;
                return (
                  <Button
                    key={item.type}
                    variant={isSel ? 'primary' : 'secondary'}
                    fullWidth
                    wrap
                    aria-pressed={isSel}
                    onClick={() => {
                      if (selectedAttachType !== item.type) {
                        setSelectedFile(null);
                        setFileError('');
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }
                      setSelectedAttachType(item.type);
                    }}
                    className="flex-col gap-1.5 px-2"
                  >
                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${item.color}`}>
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-medium">{item.label}</span>
                  </Button>
                );
              })}
            </div>

            {/* Dynamic input fields based on chosen type */}
            {selectedAttachType === 'image' && (
              <div className="space-y-3 p-3 bg-slate-950 rounded-2xl border border-slate-800 text-xs">
                <h4 className="font-bold text-white flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-sky-400" />
                  <span>Attach Photo / Handwritten Diagram</span>
                </h4>
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Diagram Caption (e.g. Ray Optics Prism Refraction)"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500"
                  />
                  {renderFilePicker('image/*', 'an image')}
                </div>
              </div>
            )}

            {selectedAttachType === 'video' && (
              <div className="space-y-3 p-3 bg-slate-950 rounded-2xl border border-slate-800 text-xs">
                <h4 className="font-bold text-white flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-indigo-400" />
                  <span>Attach Concept Explanation Video</span>
                </h4>
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Video Title (e.g. Young Double Slit 3D Animation)"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500"
                  />
                  {renderFilePicker('video/*', 'a video clip')}
                </div>
              </div>
            )}

            {selectedAttachType === 'file' && (
              <div className="space-y-3 p-3 bg-slate-950 rounded-2xl border border-slate-800 text-xs">
                <h4 className="font-bold text-white flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-amber-400" />
                  <span>Attach Document / PDF Notes</span>
                </h4>
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Document Name (e.g. Ray_Optics_High_Yield_Notes.pdf)"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500"
                  />
                  {renderFilePicker('.pdf,application/pdf', 'a PDF document')}
                </div>
              </div>
            )}

            {selectedAttachType === 'formula' && (
              <div className="space-y-3 p-3 bg-slate-950 rounded-2xl border border-slate-800 text-xs">
                <h4 className="font-bold text-white flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-emerald-400" />
                  <span>Attach Mathematical Formula / LaTeX</span>
                </h4>
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Formula Name (e.g. Lens Maker Formula in Medium)"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500"
                  />
                  <textarea
                    rows={2}
                    placeholder="LaTeX equation (e.g. 1/f = (μ_lens/μ_med - 1) × (1/R₁ - 1/R₂))"
                    value={customContent}
                    onChange={(e) => setCustomContent(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-emerald-300 font-mono text-xs placeholder-slate-600"
                  />
                </div>
              </div>
            )}

            {selectedAttachType === 'question' && (
              <div className="space-y-3 p-3 bg-slate-950 rounded-2xl border border-slate-800 text-xs">
                <h4 className="font-bold text-white flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-purple-400" />
                  <span>Attach CBT Test Question Reference</span>
                </h4>
                <select
                  value={selectedQuestionId}
                  onChange={(e) => setSelectedQuestionId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                >
                  {questions.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.subject}: {q.chapter} ({q.examType} {q.year})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Optional message input */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-400">Add a caption / note:</label>
              <input
                type="text"
                maxLength={2000}
                placeholder="Type your remarks..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600"
              />
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <Button
                variant="secondary"
                onClick={() => {
                  setIsAttachModalOpen(false);
                  setSelectedAttachType(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={isUploadingAttachment}
                disabled={!selectedAttachType}
                onClick={handleSendAttachment}
              >
                {isUploadingAttachment ? (
                  <>
                    <span
                      className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin"
                      aria-hidden="true"
                    />
                    <span>Uploading…</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Send Attachment</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Add Classmate by Unique ID (For Students) */}
      {isAddStudentOpen && (
        <AddClassmateModal variant="student" onClose={() => setIsAddStudentOpen(false)} />
      )}
      {isAddClassmateOpen && (
        <StudentAddChatModal initialTab="classmate" onClose={() => setIsAddClassmateOpen(false)} onCategoryChange={(tab) => setStudentTab(tab === 'teacher' ? 'teachers' : tab === 'classmate' ? 'classmates' : 'family')} />
      )}

      {/* MODAL 3: Add Teacher Modal (For Parents) */}
      {isAddTeacherOpen && currentUser.role === 'student' && (
        <StudentAddChatModal initialTab="teacher" onClose={() => setIsAddTeacherOpen(false)} onCategoryChange={(tab) => setStudentTab(tab === 'teacher' ? 'teachers' : tab === 'classmate' ? 'classmates' : 'family')} />
      )}
      {isAddTeacherOpen && currentUser.role !== 'student' && (
        <AddTeacherModal
          isOpen={isAddTeacherOpen}
          onClose={() => setIsAddTeacherOpen(false)}
          onSelectTeacher={(teacher: TeacherDirectoryItem) => {
            openChatWithTeacherForParent(teacher);
          }}
          onAddByUniqueId={(id: string) => addTeacherChatByUniqueId(id)}
          childName={childDisplayName}
        />
      )}

      {/* MODAL 4: Add Parent Modal (For Teachers - Displays respective student's name prominently) */}
      {isAddParentOpen && (
        <AddParentModal
          isOpen={isAddParentOpen}
          onClose={() => setIsAddParentOpen(false)}
          onSelectParent={(item: StudentParentDirectoryItem) => {
            openChatWithParentForTeacher(item);
          }}
          onAddByUniqueId={(id: string) => addParentChatByUniqueId(id)}
          activeClassId={selectedTeacherClassId}
        />
      )}

      {/* MODAL 5: Lightbox for Photos & Videos */}
      {activeLightboxMedia && (
        <MediaLightboxModal
          attachment={activeLightboxMedia}
          onClose={() => setActiveLightboxMedia(null)}
        />
      )}

      {/* MODAL 5b: Call history for this conversation */}
      {isCallHistoryOpen && activeChannel && (
        <CallHistoryPanel
          channelId={activeChannel.id}
          channelTitle={activeChannel.title}
          onClose={() => setIsCallHistoryOpen(false)}
        />
      )}

      {/* MODAL 6: Why a call cannot start right now (demo mode, nobody to ring,
          or a media error). Honest notice — never a fake in-call screen. */}
      {callNotice && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 mx-auto rounded-full bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center">
              <Phone className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">Call nahi ho sakta abhi</h3>
              <p className="text-xs text-slate-400 mt-1">{callNotice}</p>
            </div>
            <Button variant="primary" onClick={() => setCallNotice(null)} className="px-5">
              Back to chat
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
