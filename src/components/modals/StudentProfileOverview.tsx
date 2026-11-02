import React from 'react';
import { BookOpen, Check, Copy, GraduationCap, Pencil, Target } from 'lucide-react';
import type { UserProfile } from '../../types';
import { avatarSrc } from '../../lib/avatar';
import { Button } from '../ui/Button';
import './studentProfileOverview.css';

export type StudentProfileGoal = {
  id: string;
  title: string;
  isDone: boolean;
};

export type StudentProfileOverviewProps = {
  profile: UserProfile;
  schoolName?: string;
  theme: 'dark' | 'light';
  isEditing: boolean;
  copied: boolean;
  testsTaken: number;
  accuracy: number | null;
  bestPercentile: number | null;
  goals: StudentProfileGoal[];
  onEdit: () => void;
  onCopyId: () => void | Promise<void>;
};

const SECTIONS = [
  { id: 'student-profile-details', label: 'Profile & study setup' },
  { id: 'student-profile-contact', label: 'Contact' },
  { id: 'student-profile-security', label: 'Account security' },
] as const;

export const StudentProfileOverview: React.FC<StudentProfileOverviewProps> = ({
  profile,
  schoolName,
  theme,
  isEditing,
  copied,
  testsTaken,
  accuracy,
  bestPercentile,
  goals,
  onEdit,
  onCopyId,
}) => {
  const completedGoals = goals.filter((goal) => goal.isDone).length;
  const goalPercent = goals.length ? Math.round((completedGoals / goals.length) * 100) : 0;
  const exams = Array.isArray(profile.enrolledExams)
    ? profile.enrolledExams
    : profile.targetExam
      ? [profile.targetExam]
      : [];

  const jumpTo = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    target.focus?.({ preventScroll: true });
  };

  return (
    <section
      className="student-profile-overview"
      data-profile-theme={theme}
      aria-label="Student profile overview"
    >
      <div className="student-profile-hero">
        <img
          className="student-profile-avatar"
          src={avatarSrc(profile.avatar)}
          alt={`${profile.name || 'Student'} profile`}
        />
        <div className="student-profile-identity">
          <div className="student-profile-eyebrow">
            <GraduationCap size={15} aria-hidden="true" />
            <span>STUDENT PROFILE</span>
          </div>
          <h3>{profile.name || 'Your profile'}</h3>
          <div className="student-profile-meta">
            {profile.standardClass && <span>{profile.standardClass}</span>}
            {schoolName && <span>{schoolName}</span>}
            {!profile.standardClass && !schoolName && <span>Learning profile</span>}
          </div>
          {exams.length > 0 && (
            <div className="student-profile-tracks" aria-label="Exam preparation tracks">
              {exams.slice(0, 3).map((exam) => <span key={exam}>{exam}</span>)}
              {exams.length > 3 && <span>+{exams.length - 3} more</span>}
            </div>
          )}
        </div>
        {!isEditing && (
          <Button className="student-profile-edit" variant="primary" size="sm" type="button" onClick={onEdit}>
            <Pencil size={15} aria-hidden="true" />
            <span>Edit</span>
          </Button>
        )}
      </div>

      {profile.schoolConnectId && (
        <div className="student-profile-id-row">
          <div className="student-profile-id-copy">
            <span className="student-profile-label">Your School-Connect ID</span>
            <code>{profile.schoolConnectId}</code>
          </div>
          <Button
            className="student-profile-copy"
            variant="secondary"
            size="sm"
            type="button"
            onClick={() => void onCopyId()}
            aria-label={copied ? 'School-Connect ID copied' : 'Copy School-Connect ID'}
          >
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            <span>{copied ? 'Copied' : 'Copy ID'}</span>
          </Button>
        </div>
      )}

      <div className="student-profile-stats" aria-label="Learning snapshot">
        <div className="student-profile-snapshot-heading">
          <span>Academic Snapshot</span>
          <strong>Learning at a glance</strong>
        </div>
        <div className="student-profile-stat">
          <span className="student-profile-stat-icon"><Target size={16} aria-hidden="true" /></span>
          <strong>{accuracy === null ? '—' : `${accuracy}%`}</strong>
          <span>Accuracy</span>
        </div>
        <div className="student-profile-stat">
          <span className="student-profile-stat-icon"><BookOpen size={16} aria-hidden="true" /></span>
          <strong>{testsTaken}</strong>
          <span>Tests taken</span>
        </div>
        <div className="student-profile-stat">
          <span className="student-profile-stat-icon"><GraduationCap size={16} aria-hidden="true" /></span>
          <strong>{bestPercentile === null ? '—' : bestPercentile}</strong>
          <span>Best %ile</span>
        </div>
        <div className="student-profile-stat student-profile-goal-stat">
          <span className="student-profile-stat-icon"><Check size={16} aria-hidden="true" /></span>
          <strong>{goals.length ? `${completedGoals}/${goals.length}` : '—'}</strong>
          <span>Today&apos;s goals</span>
        </div>
      </div>

      <div className="student-profile-goals" aria-live="polite">
        <div className="student-profile-goals-heading">
          <div>
            <strong>Today&apos;s study goals</strong>
            <span>{goals.length ? `${completedGoals} of ${goals.length} completed` : 'No goals set for today.'}</span>
          </div>
          {goals.length > 0 && <span className="student-profile-goal-percent">{goalPercent}%</span>}
        </div>
        {goals.length > 0 && (
          <>
            <div
              className="student-profile-progress-track"
              role="progressbar"
              aria-label="Today's study goals completed"
              aria-valuemin={0}
              aria-valuemax={goals.length}
              aria-valuenow={completedGoals}
            >
              <span style={{ width: `${goalPercent}%` }} />
            </div>
            <ul>
              {goals.slice(0, 3).map((goal) => (
                <li key={goal.id} className={goal.isDone ? 'is-done' : ''}>
                  <span className="student-profile-goal-dot" aria-hidden="true">{goal.isDone ? '✓' : ''}</span>
                  <span>{goal.title}</span>
                </li>
              ))}
              {goals.length > 3 && <li className="student-profile-more">+{goals.length - 3} more goals</li>}
            </ul>
          </>
        )}
      </div>

      <nav className="student-profile-shortcuts" aria-label="Profile sections">
        {SECTIONS.map((section) => (
          <Button key={section.id} type="button" variant="ghost" size="sm" onClick={() => jumpTo(section.id)}>
            {section.label}
          </Button>
        ))}
      </nav>
    </section>
  );
};
