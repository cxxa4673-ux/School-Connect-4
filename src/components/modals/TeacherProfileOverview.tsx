import React from 'react';
import {
  BookOpen,
  Building2,
  Check,
  Copy,
  GraduationCap,
  Pencil,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import type { UserProfile } from '../../types';
import { avatarSrc } from '../../lib/avatar';
import { Button } from '../ui/Button';
import './teacherProfileOverview.css';

export type TeacherProfileOverviewProps = {
  profile: UserProfile;
  theme: 'dark' | 'light';
  isEditing: boolean;
  copied: boolean;
  onEdit: () => void;
  onCopyId: () => void | Promise<void>;
};

const PROFILE_SECTIONS = [
  { id: 'teacher-profile-details', label: 'Teaching details', icon: <BookOpen size={14} aria-hidden="true" /> },
  { id: 'teacher-profile-contact', label: 'Contact', icon: <UserRound size={14} aria-hidden="true" /> },
  { id: 'teacher-profile-security', label: 'Account security', icon: <ShieldCheck size={14} aria-hidden="true" /> },
] as const;

const jumpTo = (id: string) => {
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  target.focus?.({ preventScroll: true });
};

export const TeacherProfileOverview: React.FC<TeacherProfileOverviewProps> = ({
  profile,
  theme,
  isEditing,
  copied,
  onEdit,
  onCopyId,
}) => {
  const subjects = Array.from(new Set([
    ...(Array.isArray(profile.subjects) ? profile.subjects : []),
    ...(profile.subject ? [profile.subject] : []),
  ].filter(Boolean)));

  const details = [
    { label: 'Subject expertise', value: subjects.length ? subjects.join(', ') : 'Not added yet', icon: <BookOpen size={15} aria-hidden="true" /> },
    { label: 'Experience', value: profile.experience?.trim() || 'Not added yet', icon: <GraduationCap size={15} aria-hidden="true" /> },
    { label: 'Qualifications', value: profile.qualifications?.trim() || 'Not added yet', icon: <ShieldCheck size={15} aria-hidden="true" /> },
    { label: 'Availability', value: profile.availability?.trim() || 'Not added yet', icon: <Building2 size={15} aria-hidden="true" /> },
  ];

  return (
    <section
      className="teacher-profile-overview"
      data-profile-theme={theme}
      data-testid="teacher-profile-overview"
      aria-label="Teacher profile overview"
    >
      <header className="teacher-profile-hero">
        <img
          className="teacher-profile-avatar"
          src={avatarSrc(profile.avatar)}
          alt={`${profile.name || 'Teacher'} profile`}
        />
        <div className="teacher-profile-identity">
          <div className="teacher-profile-eyebrow">
            <BookOpen size={14} aria-hidden="true" />
            <span>TEACHER PROFILE</span>
          </div>
          <h3>{profile.name || 'Your profile'}</h3>
          <div className="teacher-profile-meta">
            <span>{profile.designation?.trim() || 'Teacher'}</span>
            {profile.department?.trim() && <span>{profile.department}</span>}
            {profile.institutionName?.trim() && <span>{profile.institutionName}</span>}
          </div>
          {subjects.length > 0 && (
            <div className="teacher-profile-subjects" aria-label="Teaching subjects">
              {subjects.map((subject) => <span key={subject}>{subject}</span>)}
            </div>
          )}
        </div>
        {!isEditing && (
          <Button className="teacher-profile-edit" variant="primary" size="sm" type="button" onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" />
            <span>Edit</span>
          </Button>
        )}
      </header>

      {profile.schoolConnectId?.trim() && (
        <div className="teacher-profile-id-row">
          <div className="teacher-profile-id-copy">
            <span className="teacher-profile-label">School-Connect ID</span>
            <code>{profile.schoolConnectId}</code>
          </div>
          <Button
            className="teacher-profile-copy"
            variant="secondary"
            size="sm"
            type="button"
            onClick={() => void onCopyId()}
            aria-label={copied ? 'School-Connect ID copied' : 'Copy School-Connect ID'}
          >
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            <span>{copied ? 'Copied' : 'Copy ID'}</span>
          </Button>
        </div>
      )}

      <div className="teacher-profile-details" aria-label="Professional profile">
        <div className="teacher-profile-section-heading">
          <span>PROFESSIONAL PROFILE</span>
          <strong>Your teaching details</strong>
        </div>
        <div className="teacher-profile-detail-grid">
          {details.map((detail) => (
            <div className="teacher-profile-detail" key={detail.label}>
              <span className="teacher-profile-detail-icon">{detail.icon}</span>
              <span className="teacher-profile-detail-label">{detail.label}</span>
              <strong>{detail.value}</strong>
            </div>
          ))}
        </div>
      </div>

      {profile.bio?.trim() && (
        <div className="teacher-profile-bio">
          <span className="teacher-profile-label">About</span>
          <p>{profile.bio}</p>
        </div>
      )}

      <nav className="teacher-profile-shortcuts" aria-label="Teacher profile sections">
        {PROFILE_SECTIONS.map((item) => (
          <Button key={item.id} type="button" variant="ghost" size="sm" onClick={() => jumpTo(item.id)}>
            {item.icon}
            <span>{item.label}</span>
          </Button>
        ))}
      </nav>
    </section>
  );
};
