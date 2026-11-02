import React from 'react';
import {
  BookOpen,
  Check,
  Copy,
  GraduationCap,
  Pencil,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import type { UserProfile } from '../../types';
import { avatarSrc } from '../../lib/avatar';
import { Button } from '../ui/Button';
import './parentProfileOverview.css';

export type ParentProfileOverviewProps = {
  profile: UserProfile;
  theme: 'dark' | 'light';
  isEditing: boolean;
  copied: boolean;
  onEdit: () => void;
  onCopyId: () => void | Promise<void>;
};

const PROFILE_SECTIONS = [
  { id: 'parent-profile-details', label: 'Profile details', icon: <UserRound size={14} aria-hidden="true" /> },
  { id: 'parent-profile-contact', label: 'Contact', icon: <Users size={14} aria-hidden="true" /> },
  { id: 'parent-profile-security', label: 'Account security', icon: <ShieldCheck size={14} aria-hidden="true" /> },
] as const;

const jumpTo = (id: string) => {
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  target.focus?.({ preventScroll: true });
};

export const ParentProfileOverview: React.FC<ParentProfileOverviewProps> = ({
  profile,
  theme,
  isEditing,
  copied,
  onEdit,
  onCopyId,
}) => {
  const linkedChildren = Array.isArray(profile.linkedChildIds)
    ? profile.linkedChildIds.length
    : 0;

  const details = [
    { label: 'Relationship', value: profile.relationship?.trim() || 'Not added yet', icon: <Users size={15} aria-hidden="true" /> },
    { label: 'City', value: profile.city?.trim() || 'Not added yet', icon: <GraduationCap size={15} aria-hidden="true" /> },
    { label: 'Linked children', value: String(linkedChildren), icon: <BookOpen size={15} aria-hidden="true" /> },
  ];

  return (
    <section
      className="parent-profile-overview"
      data-profile-theme={theme}
      data-testid="parent-profile-overview"
      aria-label="Parent profile overview"
    >
      <header className="parent-profile-hero">
        <img
          className="parent-profile-avatar"
          src={avatarSrc(profile.avatar)}
          alt={`${profile.name || 'Parent'} profile`}
        />
        <div className="parent-profile-identity">
          <div className="parent-profile-eyebrow">
            <Users size={14} aria-hidden="true" />
            <span>PARENT PROFILE</span>
          </div>
          <h3>{profile.name || 'Your profile'}</h3>
          <div className="parent-profile-meta">
            <span>{profile.relationship?.trim() || 'Parent'}</span>
            {profile.city?.trim() && <span>{profile.city}</span>}
          </div>
          {linkedChildren > 0 && (
            <div className="parent-profile-children" aria-label="Linked children">
              {linkedChildren} child{linkedChildren !== 1 ? 'ren' : ''} linked
            </div>
          )}
        </div>
        {!isEditing && (
          <Button className="parent-profile-edit" variant="primary" size="sm" type="button" onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" />
            <span>Edit</span>
          </Button>
        )}
      </header>

      {profile.schoolConnectId?.trim() && (
        <div className="parent-profile-id-row">
          <div className="parent-profile-id-copy">
            <span className="parent-profile-label">Your School-Connect ID</span>
            <code>{profile.schoolConnectId}</code>
          </div>
          <Button
            className="parent-profile-copy"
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

      <div className="parent-profile-details" aria-label="Parent profile">
        <div className="parent-profile-section-heading">
          <span>PROFILE DETAILS</span>
          <strong>Your account details</strong>
        </div>
        <div className="parent-profile-detail-grid">
          {details.map((detail) => (
            <div className="parent-profile-detail" key={detail.label}>
              <span className="parent-profile-detail-icon">{detail.icon}</span>
              <span className="parent-profile-detail-label">{detail.label}</span>
              <strong>{detail.value}</strong>
            </div>
          ))}
        </div>
      </div>

      {profile.bio?.trim() && (
        <div className="parent-profile-bio">
          <span className="parent-profile-label">About</span>
          <p>{profile.bio}</p>
        </div>
      )}

      <nav className="parent-profile-shortcuts" aria-label="Parent profile sections">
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
