import React from 'react';
import { Building2, Check, Copy, Pencil, UserRound } from 'lucide-react';
import type { UserProfile } from '../../types';
import { avatarSrc } from '../../lib/avatar';
import { Button } from '../ui/Button';
import './institutionProfileOverview.css';

export type InstitutionProfileOverviewProps = {
  profile: UserProfile;
  theme: 'dark' | 'light';
  isEditing: boolean;
  copied: boolean;
  onEdit: () => void;
  onCopyId: () => void | Promise<void>;
};

export const InstitutionProfileOverview: React.FC<InstitutionProfileOverviewProps> = ({
  profile,
  theme,
  isEditing,
  copied,
  onEdit,
  onCopyId,
}) => {
  return (
    <section
      className="institution-profile-overview"
      data-profile-theme={theme}
      data-testid="institution-profile-overview"
      aria-label="Institution profile overview"
    >
      <header className="institution-profile-hero">
        <img
          className="institution-profile-avatar"
          src={avatarSrc(profile.avatar)}
          alt={`${profile.name || 'Institution'} profile`}
        />
        <div className="institution-profile-identity">
          <div className="institution-profile-eyebrow">
            <Building2 size={14} aria-hidden="true" />
            <span>INSTITUTION PROFILE</span>
          </div>
          <h3>{profile.name || 'Your institution'}</h3>
          <span className="institution-profile-role">
            {profile.role?.replace('_', ' ')} • Institution Admin
          </span>
        </div>
        {!isEditing && (
          <Button className="institution-profile-edit" variant="primary" size="sm" type="button" onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" />
            <span>Edit</span>
          </Button>
        )}
      </header>

      {profile.schoolConnectId?.trim() && (
        <div className="institution-profile-id-row">
          <div className="institution-profile-id-copy">
            <span className="institution-profile-label">School-Connect ID</span>
            <code>{profile.schoolConnectId}</code>
          </div>
          <Button
            className="institution-profile-copy"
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

      <div className="institution-profile-details" aria-label="Institution profile">
        <div className="institution-profile-section-heading">
          <span>INSTITUTION DETAILS</span>
          <strong>Your institution's profile</strong>
        </div>
        <div className="institution-profile-detail-grid">
          <div className="institution-profile-detail">
            <span className="institution-profile-detail-icon">
              <Building2 size={15} aria-hidden="true" />
            </span>
            <span className="institution-profile-detail-label">Role</span>
            <strong>{profile.role?.replace('_', ' ')}</strong>
          </div>
          <div className="institution-profile-detail">
            <span className="institution-profile-detail-icon">
              <UserRound size={15} aria-hidden="true" />
            </span>
            <span className="institution-profile-detail-label">City</span>
            <strong>{profile.city?.trim() || 'Not added yet'}</strong>
          </div>
        </div>
      </div>

      {profile.bio?.trim() && (
        <div className="institution-profile-bio">
          <span className="institution-profile-label">About</span>
          <p>{profile.bio}</p>
        </div>
      )}

      <nav className="institution-profile-shortcuts" aria-label="Institution profile sections">
        <Button type="button" variant="ghost" size="sm" className="flex-1">
          <span className="font-semibold">{profile.email?.trim() || 'Email not added'}</span>
        </Button>
      </nav>
    </section>
  );
};
