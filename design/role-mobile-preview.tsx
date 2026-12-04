/**
 * Phone chrome mockups for all four roles — design preview only.
 *
 * This is NOT a second implementation of the mobile theme. It reads the SAME
 * table the app ships (`src/lib/mobileRoleTheme.ts`) and draws the header, the
 * content, and the bottom tab bar that `src/styles/roleMobileTheme.css` styles
 * in the real app. Its whole job is to let the theme be reviewed side by side
 * (four roles × dark/light) without signing in four times and resizing a
 * browser.
 *
 *   npx vite --config design/vite.preview.config.ts   → served at "/"
 *
 * Every colour below comes from the palette; the layout mirrors the real
 * chrome (`#app-navbar`, `#mobile-bottom-navigation-bar`, `.gb-mobile-tabs`,
 * `.inst-mobile-tabs`, `.po-tabs`) closely enough to judge contrast and
 * hierarchy, which is what a design review needs.
 */
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Award,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  Library,
  MessageCircle,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  ROLE_MOBILE_HOME,
  ROLE_MOBILE_THEME,
  type RoleMobileMode,
  type RoleMobilePalette,
} from '../src/lib/mobileRoleTheme';
import type { UserRole } from '../src/types';

const ROLES: Array<{ role: UserRole; title: string; blurb: string; accentNote: string }> = [
  {
    role: 'student',
    title: 'Student',
    blurb: 'Midnight study canvas, cyan action',
    accentNote: 'Cyan brand · AI orb cyan · tab bar dark glass',
  },
  {
    role: 'parent',
    title: 'Parent',
    blurb: 'Warm paper, gold accent, serif voice',
    accentNote: 'Gold brand · 4 equal section tabs · paper canvas',
  },
  {
    role: 'teacher',
    title: 'Teacher',
    blurb: 'Gradebook parchment, forest brand',
    accentNote: 'Forest brand · 5-tab desk bar · letterhead compressed',
  },
  {
    role: 'institution_admin',
    title: 'Institution',
    blurb: 'Registrar teal, cool grey canvas',
    accentNote: 'Deep teal brand · register/week/tests bar',
  },
];

/** A phone viewport, styled by the real tokens. */
function Phone({
  children,
  palette,
  label,
}: {
  children: React.ReactNode;
  palette: RoleMobilePalette;
  label: string;
}) {
  return (
    <figure
      style={{
        margin: 0,
        display: 'grid',
        gap: 8,
      }}
    >
      <div
        style={{
          width: 300,
          height: 640,
          borderRadius: 36,
          border: `8px solid #0b1220`,
          boxShadow: `0 18px 40px ${palette.shadow}`,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          background: palette.canvas,
          color: palette.ink,
          position: 'relative',
        }}
      >
        <div style={{ height: 22, background: palette.surface, flex: 'none' }} />
        {children}
      </div>
      <figcaption style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>{label}</figcaption>
    </figure>
  );
}

/** The shared header bar (Navbar on a phone). */
function Header({ palette, viewTitle, role }: { palette: RoleMobilePalette; viewTitle: string; role: UserRole }) {
  return (
    <div
      style={{
        height: 52,
        flex: 'none',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '0 12px',
        background: palette.surface,
        borderBottom: `1px solid ${palette.line}`,
        boxShadow: `0 6px 18px ${palette.shadow}`,
      }}
    >
      <span
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          display: 'grid',
          placeItems: 'center',
          background: palette.surfaceRaised,
          border: `1px solid ${palette.lineStrong}`,
          color: palette.ink,
        }}
      >
        <BookOpen size={17} />
      </span>
      <strong style={{ flex: 1, textAlign: 'center', fontSize: 13.5, color: palette.ink }}>{viewTitle}</strong>
      <span
        style={{
          width: 30,
          height: 30,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          fontSize: 11,
          fontWeight: 800,
          background: palette.brandSoft,
          color: palette.brand,
          border: `2px solid ${palette.brand}`,
        }}
        aria-hidden="true"
      >
        {role === 'parent' ? 'PR' : role === 'teacher' ? 'TC' : role === 'institution_admin' ? 'IN' : 'ST'}
      </span>
    </div>
  );
}

/** The shared bottom tab bar, including the raised AI orb. */
function StudentBottomBar({ palette, active }: { palette: RoleMobilePalette; active: string }) {
  const tabs = [
    { id: 'home', label: 'Home', icon: <LayoutDashboard size={20} /> },
    { id: 'study', label: 'Study', icon: <BookOpen size={20} /> },
    { id: 'ai', label: 'AI', icon: <Sparkles size={22} /> },
    { id: 'chat', label: 'Chat', icon: <MessageCircle size={20} /> },
    { id: 'library', label: 'Library', icon: <Library size={20} /> },
  ];
  return (
    <div
      style={{
        flex: 'none',
        display: 'flex',
        alignItems: 'flex-end',
        gap: 2,
        padding: '6px 6px 10px',
        background: palette.surface,
        borderTop: `1px solid ${palette.line}`,
      }}
    >
      {tabs.map((tab) =>
        tab.id === 'ai' ? (
          <div key={tab.id} style={{ flex: 1, display: 'grid', justifyItems: 'center', gap: 2, marginTop: -18 }}>
            <span
              style={{
                width: 46,
                height: 46,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                background: `linear-gradient(135deg, ${palette.brand}, ${palette.brandSoft})`,
                color: palette.onBrand,
                border: `2px solid ${palette.surface}`,
                boxShadow: `0 6px 16px ${palette.shadow}`,
              }}
            >
              <Sparkles size={22} />
            </span>
            <span style={{ fontSize: 10, fontWeight: 800, color: palette.brand }}>AI</span>
          </div>
        ) : (
          <div
            key={tab.id}
            style={{
              flex: 1,
              minWidth: 0,
              display: 'grid',
              justifyItems: 'center',
              gap: 3,
              padding: '6px 2px',
              borderRadius: 8,
              background: active === tab.id ? palette.brand : 'transparent',
              color: active === tab.id ? palette.onBrand : palette.inkMuted,
            }}
          >
            {tab.icon}
            <span style={{ fontSize: 10.5, fontWeight: 700 }}>{tab.label}</span>
          </div>
        ),
      )}
    </div>
  );
}

/** A teacher/admin console bar (5 tabs, own palette). */
function DeskBar({
  palette,
  active,
  tabs,
  brandText,
}: {
  palette: RoleMobilePalette;
  active: string;
  tabs: Array<{ id: string; label: string; icon: React.ReactNode }>;
  brandText: string;
}) {
  return (
    <div
      style={{
        flex: 'none',
        display: 'flex',
        gap: 2,
        padding: '6px 8px 10px',
        background: palette.surface,
        borderTop: `1px solid ${palette.line}`,
      }}
    >
      {tabs.map((tab) => {
        const isActive = active === tab.id;
        return (
          <div
            key={tab.id}
            style={{
              flex: 1,
              minWidth: 0,
              display: 'grid',
              justifyItems: 'center',
              gap: 3,
              padding: '6px 2px',
              borderRadius: 12,
              background: isActive ? palette.brandSoft : 'transparent',
              color: isActive ? brandText : palette.inkMuted,
              boxShadow: isActive ? `inset 0 0 0 1px ${palette.line}` : 'none',
            }}
          >
            {tab.icon}
            <span style={{ fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap' }}>{tab.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function Card({ palette, children }: { palette: RoleMobilePalette; children: React.ReactNode }) {
  return (
    <div
      style={{
        background: palette.surfaceRaised,
        border: `1px solid ${palette.line}`,
        borderRadius: 14,
        padding: 12,
        display: 'grid',
        gap: 6,
      }}
    >
      {children}
    </div>
  );
}

/** What each role's phone actually shows. */
function Screen({ role, palette, mode }: { role: UserRole; palette: RoleMobilePalette; mode: RoleMobileMode }) {
  const home = ROLE_MOBILE_HOME[role];
  if (role === 'parent') {
    return (
      <>
        <Header palette={palette} viewTitle="Child Overview" role={role} />
        <div style={{ flex: 1, overflow: 'hidden', padding: '14px 12px', display: 'grid', gap: 10, alignContent: 'start' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, padding: 4, border: `1px solid ${palette.line}`, borderRadius: 14, background: palette.surface }}>
            {['Overview', 'Reports', 'Tests', 'Link'].map((tab, index) => (
              <span
                key={tab}
                style={{
                  textAlign: 'center',
                  padding: '9px 2px',
                  borderRadius: 10,
                  fontSize: 10.5,
                  fontWeight: 700,
                  background: index === 0 ? palette.brand : 'transparent',
                  color: index === 0 ? palette.onBrand : palette.inkMuted,
                }}
              >
                {tab}
              </span>
            ))}
          </div>
          <div>
            <p style={{ margin: 0, fontSize: 21, fontWeight: 700, fontFamily: 'Georgia, serif' }}>Riya&apos;s progress</p>
            <small style={{ color: palette.inkMuted, fontSize: 11 }}>This week · Class 10 · CBSE</small>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {[
              ['Attendance', '96%'],
              ['Avg score', '78%'],
              ['Goals done', '12/15'],
              ['Homework', '4 due'],
            ].map(([label, value]) => (
              <Card key={label} palette={palette}>
                <small style={{ color: palette.inkMuted, fontSize: 10.5 }}>{label}</small>
                <strong style={{ fontSize: 19 }}>{value}</strong>
              </Card>
            ))}
          </div>
          <Card palette={palette}>
            <strong style={{ fontSize: 12.5 }}>Latest test · Science</strong>
            <div style={{ height: 7, borderRadius: 99, background: palette.brandSoft, overflow: 'hidden' }}>
              <div style={{ width: '82%', height: '100%', background: palette.brand }} />
            </div>
            <small style={{ color: palette.inkMuted, fontSize: 10.5 }}>82/100 · +6 vs last test</small>
          </Card>
        </div>
        <StudentBottomBar palette={palette} active="home" />
      </>
    );
  }

  if (role === 'teacher') {
    return (
      <>
        <Header palette={palette} viewTitle="Faculty Desk" role={role} />
        <div style={{ flex: 1, overflow: 'hidden', padding: '12px', display: 'grid', gap: 9, alignContent: 'start' }}>
          <div
            style={{
              padding: '12px 10px 10px 12px',
              borderLeft: `2px solid ${palette.brand}`,
              background: `repeating-linear-gradient(to bottom, transparent 0 23px, ${palette.line} 23px 24px)`,
            }}
          >
            <p style={{ margin: 0, fontFamily: 'Georgia, serif', fontSize: 17, fontWeight: 600 }}>Good morning, sir</p>
            <small style={{ fontSize: 10.5, color: palette.inkMuted }}>3 batches · 2 papers to grade</small>
          </div>
          {[
            ['Grade Physics · Unit 4', '18 answers waiting', 'Grade'],
            ['Class X-A · weekly test', 'Draft · publish today', 'Publish'],
            ['Doubt thread · Optics', '2 unread replies', 'Reply'],
          ].map(([title, meta, action]) => (
            <Card key={title} palette={palette}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong style={{ fontSize: 11.5 }}>{title}</strong>
                <span
                  style={{
                    fontSize: 9.5,
                    fontWeight: 800,
                    padding: '3px 7px',
                    borderRadius: 99,
                    background: palette.brandSoft,
                    color: palette.brand,
                    alignSelf: 'start',
                  }}
                >
                  {action}
                </span>
              </div>
              <small style={{ color: palette.inkMuted, fontSize: 10.5 }}>{meta}</small>
            </Card>
          ))}
        </div>
        <DeskBar
          palette={palette}
          active="overview"
          brandText={palette.brand}
          tabs={[
            { id: 'overview', label: 'Desk', icon: <LayoutDashboard size={20} /> },
            { id: 'batches', label: 'Batches', icon: <Users size={20} /> },
            { id: 'create-test', label: 'New paper', icon: <Award size={20} /> },
            { id: 'library', label: 'Library', icon: <Library size={20} /> },
            { id: 'store', label: 'Store', icon: <BookOpen size={20} /> },
          ]}
        />
      </>
    );
  }

  if (role === 'institution_admin') {
    return (
      <>
        <Header palette={palette} viewTitle="Campus" role={role} />
        <div style={{ flex: 1, overflow: 'hidden', padding: '12px', display: 'grid', gap: 9, alignContent: 'start' }}>
          <Card palette={palette}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 34, height: 34, borderRadius: 10, display: 'grid', placeItems: 'center', background: palette.brandSoft, color: palette.brand }}>
                <Building2 size={18} />
              </span>
              <span>
                <strong style={{ display: 'block', fontSize: 12 }}>Sunrise Public School</strong>
                <small style={{ color: palette.inkMuted, fontSize: 10 }}>CBSE · CBSE-1042 · Owner</small>
              </span>
            </div>
          </Card>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {[
              ['Students', '412'],
              ['Faculty', '28'],
              ['Batches', '14'],
              ['Fees due', '₹1.8L'],
            ].map(([label, value]) => (
              <Card key={label} palette={palette}>
                <small style={{ color: palette.inkMuted, fontSize: 10.5 }}>{label}</small>
                <strong style={{ fontSize: 19 }}>{value}</strong>
              </Card>
            ))}
          </div>
          <Card palette={palette}>
            <strong style={{ fontSize: 12 }}>Attendance today</strong>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <div style={{ flex: 1, height: 7, borderRadius: 99, background: palette.brandSoft }}>
                <div style={{ width: '91%', height: '100%', borderRadius: 99, background: palette.brand }} />
              </div>
              <small style={{ color: palette.brand, fontWeight: 800, fontSize: 11 }}>91%</small>
            </div>
          </Card>
        </div>
        <DeskBar
          palette={palette}
          active="overview"
          brandText={palette.brand}
          tabs={[
            { id: 'overview', label: 'Campus', icon: <LayoutDashboard size={20} /> },
            { id: 'students', label: 'Students', icon: <Users size={20} /> },
            { id: 'attendance', label: 'Register', icon: <ClipboardCheck size={20} /> },
            { id: 'timetable', label: 'Week', icon: <CalendarDays size={20} /> },
            { id: 'tests', label: 'Tests', icon: <Award size={20} /> },
          ]}
        />
      </>
    );
  }

  // student
  return (
    <>
      <Header palette={palette} viewTitle="Dashboard" role={role} />
      <div style={{ flex: 1, overflow: 'hidden', padding: '12px', display: 'grid', gap: 9, alignContent: 'start' }}>
        <div>
          <p style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>Welcome back, Aarav</p>
          <small style={{ color: palette.inkMuted, fontSize: 11 }}>Keep learning. Keep winning. 🚀</small>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Card palette={palette}>
            <small style={{ color: palette.inkMuted, fontSize: 10 }}>Target exam</small>
            <strong style={{ fontSize: 12.5 }}>JEE Main · 2y</strong>
          </Card>
          <Card palette={palette}>
            <small style={{ color: palette.inkMuted, fontSize: 10 }}>Streak</small>
            <strong style={{ fontSize: 12.5, color: palette.accent }}>12 days 🔥</strong>
          </Card>
        </div>
        <Card palette={palette}>
          <small style={{ color: palette.inkMuted, fontSize: 10 }}>Syllabus progress</small>
          <div style={{ height: 7, borderRadius: 99, background: '#0b2036', overflow: 'hidden' }}>
            <div style={{ width: '58%', height: '100%', background: palette.brand }} />
          </div>
          <small style={{ color: palette.inkMuted, fontSize: 10.5 }}>58% · 146 topics done</small>
        </Card>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {['Physics', 'Chemistry', 'Maths'].map((subject) => (
            <span
              key={subject}
              style={{
                textAlign: 'center',
                padding: '9px 4px',
                fontSize: 10.5,
                fontWeight: 700,
                borderRadius: 10,
                border: `1px solid ${palette.lineStrong}`,
                background: palette.brandSoft,
                color: palette.ink,
              }}
            >
              {subject}
            </span>
          ))}
        </div>
      </div>
      <StudentBottomBar palette={palette} active="home" />
    </>
  );
}

export default function RoleMobilePreview() {
  const [mode, setMode] = useState<RoleMobileMode>('dark');
  const paletteFor = (role: UserRole) => ROLE_MOBILE_THEME[mode][role];

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#020617',
        color: '#e2e8f0',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
        padding: '24px 20px 80px',
      }}
    >
      <header style={{ maxWidth: 1340, margin: '0 auto 26px' }}>
        <p style={{ margin: 0, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: '#fbbf24', fontWeight: 800 }}>
          School-Connect · Design preview
        </p>
        <h1 style={{ margin: '8px 0 6px', fontSize: 30, letterSpacing: '-0.02em' }}>
          Mobile mode — all four roles, one shared theme system
        </h1>
        <p style={{ margin: 0, color: '#94a3b8', fontSize: 13.5, maxWidth: 780, lineHeight: 1.6 }}>
          Colours below are the <strong>exact palette</strong> the app publishes from{' '}
          <code style={{ color: '#7dd3fc' }}>src/lib/mobileRoleTheme.ts</code> and spends in{' '}
          <code style={{ color: '#7dd3fc' }}>src/styles/roleMobileTheme.css</code>. The header, tab bars
          and section strips are the real chrome shapes (phone widths only — the desktop layouts are untouched).
        </p>
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          {(['dark', 'light'] as RoleMobileMode[]).map((value) => (
            <button
              key={value}
              onClick={() => setMode(value)}
              style={{
                padding: '9px 18px',
                borderRadius: 10,
                border: `1px solid ${mode === value ? '#38bdf8' : '#334155'}`,
                background: mode === value ? '#0c4a6e' : '#0f172a',
                color: mode === value ? '#e0f2fe' : '#94a3b8',
                fontWeight: 700,
                cursor: 'pointer',
                fontSize: 13,
                textTransform: 'capitalize',
              }}
            >
              {value === 'dark' ? 'Dark mode' : 'Light mode'}
            </button>
          ))}
        </div>
      </header>

      <div style={{ maxWidth: 1340, margin: '0 auto', display: 'grid', gap: 24, gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        {ROLES.map(({ role, title, blurb, accentNote }) => {
          const palette = paletteFor(role);
          return (
            <section
              key={role}
              style={{
                border: '1px solid #1e293b',
                borderRadius: 20,
                padding: 18,
                background: '#0b1220',
                display: 'grid',
                gap: 14,
                justifyItems: 'center',
              }}
            >
              <div style={{ width: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 99, background: palette.brand }} />
                  <h2 style={{ margin: 0, fontSize: 16 }}>{title}</h2>
                  <span style={{ marginLeft: 'auto', fontSize: 10.5, color: '#64748b', fontFamily: 'monospace' }}>
                    {palette.brand}
                  </span>
                </div>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#94a3b8' }}>{blurb}</p>
              </div>
              <Phone palette={palette} label={`${title} · ${mode} · home: ${home(role)}`}>
                <Screen role={role} palette={palette} mode={mode} />
              </Phone>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
                {[
                  ['surface', palette.surface],
                  ['brand', palette.brand],
                  ['soft', palette.brandSoft],
                  ['accent', palette.accent],
                  ['ink', palette.ink],
                  ['canvas', palette.canvas],
                ].map(([name, value]) => (
                  <span
                    key={name}
                    title={`${name}: ${value}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '3px 7px',
                      borderRadius: 99,
                      border: '1px solid #1e293b',
                      fontSize: 10,
                      color: '#94a3b8',
                    }}
                  >
                    <i style={{ width: 10, height: 10, borderRadius: 99, background: value }} />
                    {name}
                  </span>
                ))}
              </div>
              <p style={{ margin: 0, fontSize: 11, color: '#64748b', textAlign: 'center' }}>{accentNote}</p>
            </section>
          );
        })}
      </div>

      <footer style={{ maxWidth: 1340, margin: '30px auto 0', fontSize: 12, color: '#64748b', lineHeight: 1.7 }}>
        <strong style={{ color: '#94a3b8' }}>What the phone keeps from desktop:</strong> role palette, brand colour, on-brand ink contrast
        and the role&apos;s own voice (parent serif greeting, teacher letterhead, campus crest).{' '}
        <strong style={{ color: '#94a3b8' }}>What it changes:</strong> compact header, thumb-sized tabs, section strips instead of a
        rail, and safe-area padding — the desktop layouts are not modified.
      </footer>
    </div>
  );
}

function home(role: UserRole) {
  return ROLE_MOBILE_HOME[role].view;
}


/**
 * Entry point. This is an `.html` page, so nothing else mounts the component —
 * without this the page would serve and stay blank, which reads as "the design
 * preview is broken" rather than "the preview has no root".
 */
const mount = document.getElementById('role-mobile-preview-root');
if (mount) createRoot(mount).render(<RoleMobilePreview />);
