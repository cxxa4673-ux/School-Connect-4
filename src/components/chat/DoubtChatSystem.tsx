import React, { useState, useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { SubjectName, ChatChannelType, ChatAttachment, ChatMessage } from '../../types';
import { Search, Send, Paperclip, Edit3, Trash2, User, Users, Heart, GraduationCap, Circle as HelpCircle, CircleCheck as CheckCircle2, Lock, Plus, Image as ImageIcon, Code as Code2, FileText, Mic, Video, Phone, History, Smile, X, ArrowLeft, ChevronDown, ArrowRightLeft, Download, UserPlus, Play, School, Check, AlertTriangle, MessageSquare, MoreHorizontal, Reply, Copy, Pin } from 'lucide-react';
import { AudioPlayerBubble } from './AudioPlayerBubble';
import { MediaLightboxModal } from './MediaLightboxModal';
import { refreshUploadUrl, uploadChatFile, validateUploadFile } from '../../services/uploadService';
import { PLACEHOLDER_IMAGE } from '../../lib/remoteImageFallback';
import { displayError } from '../../lib/userFacingError';
import { AddClassmateModal } from './AddClassmateModal';
import { AddTeacherModal } from './AddTeacherModal';
import { AddParentModal } from './AddParentModal';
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
 * One role-filter chip. Every tab used to carry its own saturated colour
 * (indigo, blue, purple, rose, emerald) plus an emoji, so the strip above the
 * list was the loudest thing on the screen. One accent for "active", neutral
 * for the rest, and lucide icons instead of emoji so it matches the rest of
 * the app.
 */
const FilterTab: React.FC<{
  active: boolean;
  onClick: () => void;
  icon?: React.ElementType;
  label: string;
}> = ({ active, onClick, icon: Icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
      active
        ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/25'
        : 'border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
    }`}
  >
    {Icon && <Icon className="h-3.5 w-3.5" />}
    <span>{label}</span>
  </button>
);

/** The little "+" that sits beside the tabs it belongs to. */
const QuickAdd: React.FC<{ onClick: () => void; label: string }> = ({ onClick, label }) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    aria-label={label}
    className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-slate-700 bg-slate-800 font-bold text-slate-300 transition hover:border-indigo-500 hover:bg-indigo-600 hover:text-white"
  >
    +
  </button>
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
  <button
    type="button"
    role="menuitem"
    onClick={onClick}
    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
      danger ? 'text-rose-300 hover:bg-rose-500/15 hover:text-rose-200' : 'text-slate-200 hover:bg-slate-800 hover:text-white'
    }`}
  >
    <Icon className="h-3.5 w-3.5 shrink-0" />
    <span>{label}</span>
  </button>
);

export const DoubtChatSystem: React.FC = () => {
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
    setIsAddStudentOpen(true);
  };
  const openParentPicker = () => {
    setSearchQuery('');
    setTeacherTab('parents');
    setIsAddParentOpen(true);
  };
  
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
  }, [channels, currentUser, studentTab, parentTab, teacherTab, teacherClasses, selectedTeacherClassId, searchQuery]);

  // Determine the active channel FROM THE VISIBLE SET. Previously a stale id
  // from another tab/search won, so selecting Groups could leave a teacher DM
  // open beside a group-only list (and an externally opened channel could look
  // missing). Keep the persisted selection aligned with what is on screen.
  const activeChannel = useMemo(() => {
    return visibleChannels.find((c) => c.id === activeChannelId) || visibleChannels[0] || null;
  }, [activeChannelId, visibleChannels]);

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
      console.warn('[voice] mic unavailable:', err);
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

    // No active MediaRecorder (e.g. mic was denied) → clearly-labeled demo note.
    if (!recorder || recorder.state === 'inactive') {
      setIsVoiceRecording(false);
      setRecordingSeconds(0);
      const duration = '0:00';
      const audioAttachment: ChatAttachment = {
        id: `att_voice_${Date.now()}`,
        type: 'audio',
        title: 'Voice Note',
        duration,
      };
      sendMessage(
        activeChannel.id,
        `🎙️ Voice Note`,
        [audioAttachment],
        { isDoubt: activeChannel.type === 'student_teacher', subject: activeChannel.subject }
      );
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

        let mediaUrl = '';
        if (blob.size > 0) {
          const file = new File([blob], 'voice_note.webm', { type: blob.type || 'audio/webm' });
          const up = await uploadChatFile(file);
          if (up && up.url) mediaUrl = up.url;
        }

        const audioAttachment: ChatAttachment = {
          id: `att_voice_${Date.now()}`,
          type: 'audio',
          title: 'Voice Note Explanation',
          duration,
          mediaUrl: mediaUrl || undefined,
          fileSize: blob.size ? formatBytes(blob.size) : undefined,
        };

        sendMessage(
          activeChannel.id,
          `🎙️ Voice Note (${duration})`,
          [audioAttachment],
          { isDoubt: activeChannel.type === 'student_teacher', subject: activeChannel.subject }
        );
      } catch (err) {
        console.warn('[voice] send failed:', err);
        setIsVoiceRecording(false);
        setRecordingSeconds(0);
      }
    };
    recorder.stop();
  };

  const handleSendAttachment = async () => {
    if (!activeChannel || !selectedAttachType) return;
    setIsUploadingAttachment(true);
    let attachments: ChatAttachment[] = [];
    let messageText = inputText.trim();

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
    // Derive the true attachment type from the file when one is chosen, so a
    // mismatched mime can't mislabel an image as a PDF etc.
    const effectiveType = selectedFile
      ? (selectedFile.type.startsWith('image/') ? 'image'
        : selectedFile.type.startsWith('video/') ? 'video'
        : 'file')
      : selectedAttachType;

    if (effectiveType === 'image' || selectedAttachType === 'image') {
      if (!realUrl && !customMediaUrl) {
        setIsUploadingAttachment(false);
        setFileError('Attach a photo or paste an image link first — nothing to send yet.');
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
    } else if (effectiveType === 'video' || selectedAttachType === 'video') {
      if (!realUrl && !customMediaUrl) {
        setIsUploadingAttachment(false);
        setFileError('Attach a video file or paste a video link first — nothing to send yet.');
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
    } else if (effectiveType === 'file' || selectedAttachType === 'file') {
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
    } else if (selectedAttachType === 'formula') {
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
    } else if (selectedAttachType === 'question') {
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
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full px-3 py-2.5 rounded-xl border border-dashed border-slate-600 hover:border-indigo-500 hover:bg-indigo-600/10 text-slate-300 text-xs font-semibold transition"
        >
          📂 Choose {hints} from your device
        </button>
        {selectedFile ? (
          <div className="p-2.5 rounded-xl bg-slate-900 border border-emerald-500/30 flex items-center justify-between gap-2">
            <span className="text-emerald-300 text-[10px] font-mono truncate">{selectedFile.name}</span>
            <span className="text-[10px] text-slate-400 shrink-0">{formatBytes(selectedFile.size)}</span>
          </div>
        ) : (
          <p className="text-[10px] text-slate-500">
            Choose a file from this device to send. Max 10MB — images, PDF, or a short video/audio clip.
          </p>
        )}
        {fileError && (
          <div className="p-2 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-300 text-[11px]">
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
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(flash).catch(() => { /* clipboard blocked — no fake success */ });
    }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChannel?.id]);

  const getChannelBadge = (type: ChatChannelType, subject?: SubjectName, _standardClass?: string) => {
    switch (type) {
      case 'parent_teacher':
        return (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 flex items-center gap-1">
            <Users className="w-3 h-3 text-emerald-400" />
            <span>Parent-Faculty Link {subject ? `• ${subject}` : ''}</span>
          </span>
        );
      case 'student_teacher':
        return (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/25 flex items-center gap-1">
            <GraduationCap className="w-3 h-3 text-blue-400" />
            <span>1-on-1 Faculty {subject ? `• ${subject}` : ''}</span>
          </span>
        );
      case 'class_group':
        return (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 flex items-center gap-1">
            <Users className="w-3 h-3 text-indigo-400" />
            <span>Class Group {subject ? `• ${subject}` : ''}</span>
          </span>
        );
      case 'peer_student':
        return (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/25 flex items-center gap-1">
            <User className="w-3 h-3 text-purple-400" />
            <span>Classmate (P2P)</span>
          </span>
        );
      case 'student_parent':
        return (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/25 flex items-center gap-1">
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
      {/* Sleek WhatsApp/Instagram Style Messenger Container.
          Flush (no radius/border/shadow) on phones — a messenger there is the
          whole screen, not a card floating in a page — and an inset card from
          md: up. `min-h-0` is what lets the two inner scroll areas shrink
          instead of pushing the composer off-screen. */}
      <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-slate-900 shadow-none md:grid md:grid-cols-12 md:grid-rows-1 md:rounded-3xl md:border md:border-slate-800/80 md:shadow-2xl">
        
        {/* ================= LEFT COLUMN: Chat List Sidebar ================= */}
        <div
          id="chat-sidebar-column"
          className={`md:col-span-5 lg:col-span-4 border-r border-slate-800 flex flex-col min-h-0 h-full md:h-full overflow-hidden bg-slate-950/70 ${
            mobileChatView === 'chat' ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Top Bar: User Profile & Role-specific Add Button */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-950 p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative shrink-0">
                <img
                  src={avatarSrc(currentUser.avatar)}
                  alt={currentUser.name}
                  className="h-9 w-9 rounded-full border-2 border-indigo-500 object-cover"
                  referrerPolicy="no-referrer"
                />
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-emerald-500" />
              </div>
              <div className="min-w-0">
                <h2 className="flex items-center gap-1 truncate text-sm font-bold text-white">
                  <span>Messages</span>
                </h2>
                <span className="block truncate font-mono text-[10px] text-slate-400">
                  ID: <strong className="text-indigo-300">{currentUser.schoolConnectId}</strong>
                </span>
              </div>
            </div>

            {/* Role-Specific Action Buttons.
                One primary per role (indigo) and one quiet secondary — two solid
                saturated buttons side by side read as two competing CTAs, and on
                a phone the labels did not fit anyway, so below `sm` they are
                icon-only with the name kept for assistive tech. */}
            {currentUser.role === 'student' && (
              <div className="flex shrink-0 items-center gap-1.5">
                {/* FIX(N-2): this opens the ADD CLASSMATE modal but was labelled
                    "Add Student" — the copy a teacher sees. A student adding a
                    peer is adding a classmate. */}
                <button
                  id="add-student-btn"
                  type="button"
                  onClick={() => openClassmatePicker()}
                  aria-label="Add Classmate"
                  title="Add a classmate by Unique ID"
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-2.5 py-2 text-xs font-bold text-white shadow-md shadow-indigo-600/25 transition hover:bg-indigo-500 sm:px-3 sm:py-1.5"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Add Classmate</span>
                </button>
                {/* FIX(N-1): the student's filter tabs include "Teachers", so a
                    student must be able to add one by ID. */}
                <button
                  id="add-teacher-for-student-btn"
                  type="button"
                  onClick={() => openTeacherPicker()}
                  aria-label="Add Teacher"
                  title="Add a teacher by their School-Connect ID"
                  className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-2.5 py-2 text-xs font-bold text-slate-200 transition hover:border-emerald-500/50 hover:bg-slate-800 hover:text-white sm:px-3 sm:py-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Add Teacher</span>
                </button>
              </div>
            )}

            {currentUser.role === 'parent' && (
              <button
                id="add-teacher-btn"
                type="button"
                onClick={() => openTeacherPicker()}
                aria-label="Add Teacher"
                title="Contact Child's Subject Teachers"
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-2.5 py-2 text-xs font-bold text-white shadow-md shadow-indigo-600/25 transition hover:bg-indigo-500 sm:px-3 sm:py-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Add Teacher</span>
              </button>
            )}

            {currentUser.role === 'teacher' && (
              <div className="flex shrink-0 items-center gap-1.5">
                {/* FIX(M15): the missing action — reach a student directly. */}
                <button
                  id="add-student-for-teacher-btn"
                  type="button"
                  onClick={() => openStudentPicker()}
                  aria-label="Add Student"
                  title="Add a student by their School-Connect ID"
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-2.5 py-2 text-xs font-bold text-white shadow-md shadow-indigo-600/25 transition hover:bg-indigo-500 sm:px-3 sm:py-1.5"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Add Student</span>
                </button>
                <button
                  id="add-parent-btn"
                  type="button"
                  onClick={() => openParentPicker()}
                  aria-label="Add Parent"
                  title="Message Student's Parent"
                  className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-2.5 py-2 text-xs font-bold text-slate-200 transition hover:border-indigo-500/50 hover:bg-slate-800 hover:text-white sm:px-3 sm:py-1.5"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Add Parent</span>
                </button>
              </div>
            )}
          </div>

          {/* Teacher-Only: Class Switcher Button (Same size, directly beneath the add button / top bar) */}
          {currentUser.role === 'teacher' && (
            <div className="px-3 pt-2.5 pb-1 relative">
              <button
                id="teacher-class-switcher-btn"
                type="button"
                onClick={() => setIsClassDropdownOpen((prev) => !prev)}
                className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-slate-900 to-indigo-950/80 hover:from-slate-800 hover:to-indigo-900 text-slate-100 text-xs font-bold border border-indigo-500/30 hover:border-indigo-400 transition flex items-center justify-between shadow-sm"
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
                    <span className="block text-[10px] text-indigo-300 font-semibold uppercase tracking-wider">
                      Teaching Class
                    </span>
                    <span className="text-xs font-bold text-white truncate block">
                      {currentTeacherClass?.name || 'No batch assigned'}
                    </span>
                  </div>
                </div>
                <ChevronDown className={`w-4 h-4 text-indigo-300 transition-transform ${isClassDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Class Dropdown Menu */}
              {isClassDropdownOpen && (
                <div
                  id="teacher-class-dropdown-menu"
                  className="chat-pop absolute left-3 right-3 top-full mt-1.5 bg-slate-950 border border-indigo-500/40 rounded-2xl shadow-2xl z-30 overflow-hidden divide-y divide-slate-800/80"
                >
                  <div className="p-2.5 bg-slate-900/90 flex items-center justify-between text-[11px] text-slate-300 font-semibold">
                    <span>Select Teaching Batch</span>
                    <span className="text-indigo-400 font-mono text-[10px]">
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
                        <p className="text-[11px] text-slate-300 font-semibold">
                          No batch has been assigned to you yet.
                        </p>
                        <p className="text-[10px] text-slate-400 leading-relaxed">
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
                        <button
                          key={cls.id}
                          type="button"
                          onClick={() => handleTeacherClassChange(cls)}
                          className={`w-full p-2.5 rounded-xl text-left transition flex items-center justify-between gap-2 text-xs ${
                            isSelected
                              ? 'bg-indigo-600 text-white font-bold shadow-sm'
                              : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{cls.name}</p>
                            <p className={`text-[10px] truncate ${isSelected ? 'text-indigo-100' : 'text-slate-400'}`}>
                              {cls.subject} • {cls.studentCount} Students • {cls.schedule}
                            </p>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-white shrink-0" />}
                        </button>
                      );
                    })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Search Bar & Role-Filtered Category Tabs */}
          <div className="p-3 border-b border-slate-800/60 space-y-2.5 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="search-chat-input"
                type="text"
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
              <div className="no-scrollbar scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
                <FilterTab active={studentTab === 'all'} onClick={() => setStudentTab('all')} label="All" />
                <FilterTab
                  active={studentTab === 'teachers'}
                  onClick={() => setStudentTab('teachers')}
                  icon={GraduationCap}
                  label="Teachers"
                />
                {/* FIX(N-1): the Teachers tab had no "+" of its own, so a student
                    staring at an empty Teachers list had no way to fill it. */}
                <QuickAdd onClick={() => openTeacherPicker()} label="Add Teacher" />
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
                <QuickAdd onClick={() => openClassmatePicker()} label="Add Classmate" />
              </div>
            )}

            {/* 2. PARENT FILTER TABS (Only All & Teachers — Classmate, Group & Family removed per user request) */}
            {currentUser.role === 'parent' && (
              <div className="no-scrollbar scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
                <FilterTab active={parentTab === 'all'} onClick={() => setParentTab('all')} label="All Chats" />
                <FilterTab
                  active={parentTab === 'teachers'}
                  onClick={() => setParentTab('teachers')}
                  icon={GraduationCap}
                  label="Child's Teachers"
                />
                <QuickAdd onClick={() => openTeacherPicker()} label="Add Teacher" />
              </div>
            )}

            {/* 3. TEACHER FILTER TABS (All, Parents, Students, Class Groups — Classmate, Teacher & Family removed per user request) */}
            {currentUser.role === 'teacher' && (
              <div className="no-scrollbar scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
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
                <QuickAdd onClick={() => openStudentPicker()} label="Add Student" />
                <QuickAdd onClick={() => openParentPicker()} label="Add Parent" />
              </div>
            )}
          </div>

          {/* Conversation List */}
          <div className="chat-scroll custom-scrollbar flex-1 min-h-0 space-y-0.5 overflow-y-auto p-2">
            {visibleChannels.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs">
                <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-slate-800/70 text-slate-500">
                  <HelpCircle className="h-6 w-6" />
                </div>
                <p className="font-semibold text-slate-400">No chats found in this category.</p>
                {currentUser.role === 'student' && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    {(studentTab === 'all' || studentTab === 'classmates') && (
                      <button
                        type="button"
                        onClick={openClassmatePicker}
                        className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-xl"
                      >
                        Find a Classmate
                      </button>
                    )}
                    {(studentTab === 'all' || studentTab === 'teachers') && (
                      <button
                        type="button"
                        onClick={openTeacherPicker}
                        className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-xl"
                      >
                        Find a Teacher
                      </button>
                    )}
                    {studentTab === 'groups' && (
                      <button type="button" onClick={() => setCurrentView('study-groups')}
                        className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-xl">
                        Browse or create study groups
                      </button>
                    )}
                    {studentTab === 'family' && (
                      <p className="text-[11px] text-slate-400">Link a parent account before starting a family chat.</p>
                    )}
                  </div>
                )}
                {currentUser.role === 'parent' && (
                  <button
                    type="button"
                    onClick={() => openTeacherPicker()}
                    className="mt-3 px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-xl"
                  >
                    Contact Child&apos;s Teachers
                  </button>
                )}
                {currentUser.role === 'teacher' && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    {/* FIX(M15): an empty chat screen offered a teacher only
                        "Message a Parent" — no way to reach a student, so the
                        doubt queue could never fill from this side. */}
                    <button
                      type="button"
                      onClick={() => openStudentPicker()}
                      className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-xl"
                    >
                      Add a Student by Unique ID
                    </button>
                    <button
                      type="button"
                      onClick={() => openParentPicker()}
                      className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-xl"
                    >
                      Message a Parent
                    </button>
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
                        className="h-11 w-11 rounded-full border border-slate-700/70 object-cover shadow-sm"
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
                        <h4 className="flex min-w-0 items-center gap-1 text-[13px] font-bold text-white">
                          <span className="truncate">{channel.title}</span>
                          {channel.isPinned && (
                            <Pin className="h-3 w-3 shrink-0 fill-amber-400/20 text-amber-400" aria-label="Pinned" />
                          )}
                        </h4>
                        <span className="ml-auto flex shrink-0 items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">
                            {lastMsg?.timestamp || channel.lastMessageTime}
                          </span>
                          {(channel.unreadCount || 0) > 0 && !isSelected && (
                            <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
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
                            <span className="truncate rounded-md border border-blue-800/40 bg-blue-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-blue-300">
                              Child: <strong className="font-bold text-blue-100">{channel.studentName}</strong>
                            </span>
                          )}
                          {channel.isDoubtChannel &&
                            (channel.isResolved ? (
                              <span className="flex shrink-0 items-center gap-0.5 rounded-md border border-emerald-500/30 bg-emerald-950/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                                <CheckCircle2 className="h-2.5 w-2.5" /> Resolved
                              </span>
                            ) : (
                              <span className="flex shrink-0 items-center gap-0.5 rounded-md border border-amber-500/30 bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-bold text-amber-400">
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
          className={`md:col-span-7 lg:col-span-8 flex flex-col min-h-0 h-full md:min-h-0 overflow-hidden bg-slate-900/60 ${
            mobileChatView === 'list' ? 'hidden md:flex' : 'flex animate-slideLeft md:animate-none'
          }`}
        >
          {activeChannel ? (
            <>
              {/* WhatsApp/Instagram Style Header */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950 px-2.5 py-2.5 shadow-md z-10 sm:gap-3 sm:px-4 sm:py-3">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  {/* Back button for mobile */}
                  <button
                    type="button"
                    onClick={() => setMobileChatView('list')}
                    aria-label="Back to conversations"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-800/70 text-slate-300 transition hover:bg-slate-700 hover:text-white md:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>

                  <div className="relative shrink-0">
                    <img
                      src={avatarSrc(activeChannel.avatar)}
                      alt={activeChannel.title}
                      className="h-10 w-10 shrink-0 rounded-full border border-slate-700/70 object-cover shadow-sm"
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
                    <p className="text-[11px] text-slate-400 flex items-center gap-1.5 min-w-0">
                      {/* Delivery transport: instant (Realtime) or a few seconds
                          (the fallback poll). In local mode there is no server at
                          all, so say that out loud instead of showing nothing:
                          "no chip here" was indistinguishable from "the backend
                          is just slow", while in truth a message typed in this
                          mode can never reach the other person's account. */}
                      {chatRealtimeStatus === 'local' ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 border border-rose-500/30 px-1.5 py-[1px] text-[10px] font-bold text-rose-300 shrink-0"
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
                      <span className="shrink-0 text-slate-600">•</span>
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
                    <button
                      type="button"
                      onClick={handleTogglePersonalOrGroup}
                      className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-2.5 text-xs font-bold text-slate-200 shadow-sm transition hover:border-indigo-500 hover:bg-indigo-600 hover:text-white"
                      title={
                        activeChannel.type === 'student_teacher'
                          ? `Switch to ${activeChannel.subject || ''} Class Group`
                          : `Switch to 1-on-1 Teacher Chat`
                      }
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5 text-indigo-400" />
                      <span className="hidden lg:inline">
                        {activeChannel.type === 'student_teacher' ? 'Class Group' : '1-on-1 Teacher'}
                      </span>
                    </button>
                  )}

                  {/* Call history — the call log is written to `calls`; this is
                      the screen that finally lets you read it back. */}
                  <button
                    type="button"
                    onClick={() => setIsCallHistoryOpen(true)}
                    className="grid h-9 w-9 place-items-center rounded-xl bg-slate-800/70 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                    title="Call history"
                    aria-label="Call history"
                  >
                    <History className="w-4 h-4" />
                  </button>

                  {/* Audio Call — real WebRTC (see src/lib/webrtc.ts) */}
                  <button
                    type="button"
                    onClick={() => handleStartCall('audio')}
                    className="grid h-9 w-9 place-items-center rounded-xl bg-slate-800/70 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                    title="Start an audio call"
                  >
                    <Phone className="w-4 h-4" />
                  </button>

                  {/* Video Call — real WebRTC */}
                  <button
                    type="button"
                    onClick={() => handleStartCall('video')}
                    className="grid h-9 w-9 place-items-center rounded-xl bg-slate-800/70 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                    title="Start a video call"
                  >
                    <Video className="w-4 h-4" />
                  </button>

                  {/* Resolve Doubt button for teachers */}
                  {activeChannel.type === 'student_teacher' && (
                    <button
                      type="button"
                      onClick={() => resolveDoubt(activeChannel.id)}
                      className={`flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition ${
                        activeChannel.isResolved
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border-transparent bg-indigo-600 text-white hover:bg-indigo-500'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">
                        {activeChannel.isResolved ? 'Resolved' : 'Mark Resolved'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Chat Feed (Original Style Wallpaper) */}
              <div ref={feedRef} onScroll={(e) => {
                const el = e.currentTarget;
                nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 80;
                if (nearBottomRef.current) setHasNewMessages(false);
              }} className="chat-feed-scroll chat-wallpaper chat-scroll custom-scrollbar flex-1 min-h-0 overflow-y-auto px-3 py-4 sm:px-5">
                
                {/* Channel privacy banner (transport-secured + access-controlled; NOT end-to-end encrypted) */}
                <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-center max-w-sm mx-auto">
                  <span className="text-[10px] text-slate-400 flex items-center justify-center gap-1.5 font-medium">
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
                    <h4 className="text-sm font-bold text-white">No messages yet</h4>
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
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => {
                            setInputText(prompt);
                            composerRef.current?.focus();
                          }}
                          className="rounded-full border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-indigo-500 hover:bg-indigo-600/15 hover:text-white"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {feedItems.map((item, index) => {
                  if (item.kind === 'day') {
                    return (
                      <div key={item.key} className="sticky top-0 z-10 flex justify-center py-1.5">
                        <span className="rounded-full border border-slate-700/70 bg-slate-900/90 px-3 py-1 text-[11px] font-bold text-slate-300 shadow-sm backdrop-blur-sm">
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
                              className="h-8 w-8 rounded-full border border-slate-700/70 object-cover shadow-sm"
                              referrerPolicy="no-referrer"
                            />
                          )}
                        </div>
                      )}

                      {/* Bubble with tail */}
                      <div className="relative flex min-w-0 flex-col gap-1">
                        {!isMine && groupStart && (
                          <div className="flex items-center gap-1.5 px-1 text-xs">
                            <span className="font-bold text-slate-200">{msg.senderName}</span>
                            <span className="rounded-md bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-semibold capitalize text-slate-400">
                              {msg.senderRole}
                            </span>
                          </div>
                        )}

                        <div
                          className={`relative px-3 py-2 text-sm leading-relaxed shadow-sm ${
                            isMine
                              ? `bg-indigo-600 text-white ${groupStart ? 'rounded-2xl rounded-tr-md' : 'rounded-2xl'}`
                              : `border border-slate-700/70 bg-slate-800 text-slate-100 ${groupStart ? 'rounded-2xl rounded-tl-md' : 'rounded-2xl'}`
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
                              className={`mb-1.5 rounded-lg border-l-2 px-2 py-1 text-[11px] leading-snug ${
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
                              <div className="flex items-center justify-end gap-1.5 text-[10px]">
                                <button type="button" onClick={() => setEditingMessage(null)} className="text-slate-300 hover:text-white font-bold">
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={!editingMessage.text.trim()}
                                  onClick={() => {
                                    if (!activeChannel) return;
                                    editChatMessage(activeChannel.id, msg.id, editingMessage.text.trim());
                                    setEditingMessage(null);
                                  }}
                                  className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-bold"
                                >
                                  Save
                                </button>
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
                                      onClick={() => setActiveLightboxMedia(att)}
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
                                          void refreshUploadUrl(src, activeChannel.id).then((fresh) => {
                                            if (fresh && fresh !== src) el.src = fresh;
                                          });
                                        }}
                                      />
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1">
                                        <span>Click to Zoom</span>
                                      </div>
                                      {att.title && (
                                        <div className="p-1.5 bg-slate-950/80 text-[10px] text-slate-300 font-semibold truncate">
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
                                      onClick={() => setActiveLightboxMedia(att)}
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
                                      <div className="absolute bottom-0 inset-x-0 p-1.5 bg-slate-950/80 flex items-center justify-between text-[10px] text-white">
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
                                          <span className="text-[10px] text-slate-400 font-mono">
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
                                      className="p-3 rounded-xl bg-slate-950/90 border border-indigo-500/40 text-indigo-200 space-y-1.5"
                                    >
                                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-400 uppercase tracking-wider">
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
                                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-400 uppercase tracking-wider">
                                        <HelpCircle className="w-3.5 h-3.5" />
                                        <span>{att.title}</span>
                                      </div>
                                      <p className="text-[11px] text-slate-300 bg-slate-900 p-2 rounded-lg border border-slate-800 font-sans">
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
                            className={`mt-1 flex items-center gap-1.5 text-[11px] ${
                              isMine ? 'justify-end text-indigo-100/90' : 'justify-start text-slate-400'
                            }`}
                          >
                            {copiedId === msg.id && (
                              <span className="font-bold text-emerald-400">Copied</span>
                            )}
                            <span>{msg.timestamp}</span>
                            {msg.isEdited && <span className="italic opacity-80">(edited)</span>}
                            {isMine &&
                              (failedSet.has(msg.id) ? (
                                <span
                                  className="flex items-center gap-1 text-rose-200"
                                  title="Not delivered — this message never reached the server"
                                  aria-label="Not delivered"
                                >
                                  <AlertTriangle className="h-3.5 w-3.5 text-rose-300" />
                                  <span className="text-[10px] font-bold uppercase tracking-wide">Not sent</span>
                                  <button
                                    type="button"
                                    onClick={retryChatSync}
                                    className="underline decoration-dotted hover:text-white"
                                  >
                                    Retry
                                  </button>
                                </span>
                              ) : (
                                <span title="Delivered to the server" aria-label="Delivered">
                                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                                </span>
                              ))}
                            {!msg.isDeleted && (
                              <button
                                type="button"
                                onClick={() => setActionMenuId(menuOpen ? null : msg.id)}
                                aria-label="Message actions"
                                title="Message actions"
                                aria-haspopup="menu"
                                aria-expanded={menuOpen}
                                className={`rounded p-0.5 transition hover:bg-black/15 dark:hover:bg-white/20 ${
                                  menuOpen ? 'opacity-100' : 'opacity-70 md:opacity-0 md:group-hover:opacity-100'
                                }`}
                              >
                                <MoreHorizontal className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Action sheet — long press on touch, ⋯ anywhere. Reactions,
                            reply, copy and (on your own messages) edit/delete live
                            here, so they exist on a phone too. */}
                        {menuOpen && (
                          <>
                            <button
                              type="button"
                              aria-label="Close message actions"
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
                                  <button
                                    key={emoji}
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      handleAddReaction(msg.id, emoji);
                                      setActionMenuId(null);
                                    }}
                                    className="grid h-8 w-8 place-items-center rounded-full text-base transition hover:scale-110 hover:bg-slate-800"
                                  >
                                    {emoji}
                                  </button>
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
                              <button
                                key={r.emoji}
                                type="button"
                                onClick={() => handleAddReaction(msg.id, r.emoji)}
                                title={`${r.count} reaction${r.count === 1 ? '' : 's'} — tap to toggle yours`}
                                className={`rounded-full border px-1.5 py-0.5 text-[11px] shadow-xs transition hover:scale-105 ${
                                  r.mine
                                    ? 'border-indigo-500/50 bg-indigo-600/25 text-indigo-100'
                                    : 'border-slate-700 bg-slate-800 text-slate-200'
                                }`}
                              >
                                {r.emoji} {r.count > 1 ? r.count : ''}
                              </button>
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
              <div className="relative z-20 shrink-0 border-t border-slate-800 bg-slate-950 px-2.5 pt-2.5 safe-area-pb sm:px-3 sm:pt-3">
                {/* Jump-to-latest floats over the feed. It used to be a strip
                    between the feed and the composer, which shoved the whole
                    input bar down every time a message arrived while you were
                    reading history. */}
                {hasNewMessages && (
                  <button
                    type="button"
                    onClick={scrollToLatest}
                    aria-label="New messages — jump to latest"
                    className="absolute -top-9 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-slate-100 shadow-xl transition hover:bg-slate-800"
                  >
                    <ChevronDown className="h-3.5 w-3.5 text-indigo-400" />
                    <span>New messages</span>
                  </button>
                )}
                {/* Mic unavailable notice — never pretend a recording happened */}
                {micError && (
                  <div className="mb-2 p-2 rounded-xl bg-amber-950/50 border border-amber-500/40 text-amber-200 text-[11px] flex items-start gap-2">
                    <Mic className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span className="flex-1">{micError}</span>
                    <button type="button" onClick={() => setMicError('')} className="text-amber-300 hover:text-white" aria-label="Dismiss">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {/* Delivery failure — the other person did NOT get these */}
                {chatSyncError && (
                  <div className="flex items-center gap-2.5 p-2.5 mb-2 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-[11px]">
                    <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                    <p className="flex-1 min-w-0">
                      <strong>Message not delivered.</strong> {chatSyncError.message} It is saved on
                      this device — retry when the connection is back.
                    </p>
                    <button
                      type="button"
                      onClick={retryChatSync}
                      className="shrink-0 px-2.5 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white text-[11px] font-bold"
                    >
                      Retry
                    </button>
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
                      <button
                        type="button"
                        onClick={cancelVoiceRecording}
                        className="px-3 py-1 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSendVoiceNote}
                        className="px-3 py-1 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1 shadow-md shadow-rose-600/30"
                      >
                        <Send className="w-3 h-3" />
                        <span>Send Voice</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* The message this one is replying to */}
                    {replyTo && (
                      <div className="mb-2 flex items-start gap-2 rounded-xl border-l-2 border-indigo-500 bg-slate-900 px-3 py-2">
                        <Reply className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[11px] font-bold text-indigo-300">
                            Replying to {replyTo.senderName}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">{replyTo.text}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReplyTo(null)}
                          aria-label="Cancel reply"
                          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    <form onSubmit={handleSend} className="flex items-end gap-1.5 sm:gap-2">
                      {/* Attach Media Menu Trigger */}
                      <button
                        type="button"
                        onClick={() => setIsAttachModalOpen(true)}
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-900 text-slate-400 transition hover:bg-slate-800 hover:text-indigo-400"
                        title="Attach Image, Video, File, Formula, Question"
                        aria-label="Attach image, video, file, formula or question" // FIX(a7): icon-only control
                      >
                        <Paperclip className="h-[18px] w-[18px]" />
                      </button>

                      {/* Emoji Picker Button */}
                      <div className="relative shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowEmojiPicker((prev) => !prev)}
                          className="grid h-10 w-10 place-items-center rounded-full bg-slate-900 text-slate-400 transition hover:bg-slate-800 hover:text-amber-400"
                          title="Add Emoji"
                          aria-label="Add emoji"
                          aria-expanded={showEmojiPicker}
                        >
                          <Smile className="h-[18px] w-[18px]" />
                        </button>

                        {/* Emoji Popup — a grid now; the old single row of ten
                            overflowed a narrow phone and never closed itself. */}
                        {showEmojiPicker && (
                          <>
                            <button
                              type="button"
                              aria-label="Close emoji picker"
                              className="fixed inset-0 z-30 cursor-default"
                              onClick={() => setShowEmojiPicker(false)}
                            />
                            <div className="chat-pop absolute bottom-full left-0 z-40 mb-2 w-[15.5rem] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-700 bg-slate-900 p-2 shadow-2xl">
                              <div className="grid grid-cols-6 gap-1">
                                {EMOJI_CHOICES.map((emoji) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => handleAddEmoji(emoji)}
                                    className="grid h-9 w-9 place-items-center rounded-xl text-lg transition hover:scale-110 hover:bg-slate-800"
                                  >
                                    {emoji}
                                  </button>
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
                          placeholder="Type a doubt, question, or message..."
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
                          className="custom-scrollbar max-h-32 min-h-[2.5rem] w-full resize-none rounded-2xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-sm leading-relaxed text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                        />
                        {inputText.length > 1800 && (
                          <span className="absolute -top-2 right-3 rounded-full bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                            {2000 - inputText.length} left
                          </span>
                        )}
                      </div>

                      {/* Voice Record or Send Button */}
                      {inputText.trim() ? (
                        <button
                          id="send-message-btn"
                          type="submit"
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-600 text-white shadow-md shadow-indigo-600/30 transition hover:bg-indigo-500 active:scale-95"
                          title="Send Message"
                          // FIX(a5): icon-only control with no text node. `title` is
                          // only a last-resort accessible name and is not reliably
                          // exposed, so a screen reader could announce nothing but
                          // "button". Same class as a1/a2 in ConnectAIAssistant.
                          aria-label="Send message"
                        >
                          <Send className="h-[18px] w-[18px]" />
                        </button>
                      ) : (
                        <button
                          id="record-voice-btn"
                          type="button"
                          onClick={startVoiceRecording}
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-900 text-slate-400 shadow-xs transition hover:bg-rose-600 hover:text-white active:scale-95"
                          title="Record Voice Note (uses microphone)"
                          aria-label="Record voice note" // FIX(a6): icon-only control
                        >
                          <Mic className="h-[18px] w-[18px]" />
                        </button>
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
              <button
                type="button"
                onClick={() => {
                  setIsAttachModalOpen(false);
                  setSelectedAttachType(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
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
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => setSelectedAttachType(item.type)}
                    className={`p-2.5 rounded-2xl flex flex-col items-center gap-1.5 border transition ${
                      isSel
                        ? 'border-indigo-500 bg-indigo-600/20 text-white font-bold'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white hover:border-slate-700'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${item.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-medium">{item.label}</span>
                  </button>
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
                  {renderFilePicker('.pdf,.doc,.docx,.txt,.ppt,.pptx', 'a document')}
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
              <label className="text-[11px] font-bold text-slate-400">Add a caption / note:</label>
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
              <button
                type="button"
                onClick={() => {
                  setIsAttachModalOpen(false);
                  setSelectedAttachType(null);
                }}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendAttachment}
                disabled={!selectedAttachType || isUploadingAttachment}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition shadow-md flex items-center gap-1.5"
              >
                {isUploadingAttachment ? (
                  <>
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    <span>Uploading…</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Attachment</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Add Classmate by Unique ID (For Students) */}
      {isAddStudentOpen && (
        <AddClassmateModal variant="student" onClose={() => setIsAddStudentOpen(false)} />
      )}
      {isAddClassmateOpen && (
        <AddClassmateModal onClose={() => setIsAddClassmateOpen(false)} />
      )}

      {/* MODAL 3: Add Teacher Modal (For Parents) */}
      {isAddTeacherOpen && (
        <AddTeacherModal
          isOpen={isAddTeacherOpen}
          onClose={() => setIsAddTeacherOpen(false)}
          onSelectTeacher={(teacher: TeacherDirectoryItem) => {
            // FIX(N-1): a student picking a faculty member must connect to THAT
            // teacher. openChatWithTeacherForParent assumes a parent/child pair;
            // addTeacherChatByUniqueId resolves the exact selected teacher and is
            // role-agnostic, so it serves the student path correctly.
            if (currentUser.role === 'student') {
              return addTeacherChatByUniqueId(teacher.schoolConnectId);
            } else {
              openChatWithTeacherForParent(teacher);
            }
          }}
          onAddByUniqueId={(id: string) => addTeacherChatByUniqueId(id)}
          childName={currentUser.role === 'student' ? currentUser.name : childDisplayName}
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
            <button
              type="button"
              onClick={() => setCallNotice(null)}
              className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold"
            >
              Back to chat
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
