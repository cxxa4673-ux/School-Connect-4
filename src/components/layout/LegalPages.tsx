import React from 'react';
import { useApp } from '../../context/AppContext';
import { ArrowLeft, ShieldCheck, FileText } from 'lucide-react';
import { Button } from '../ui/Button';

interface LegalProps {
  kind: 'terms' | 'privacy';
}

/**
 * Static Terms of Service and Privacy Policy pages.
 * These give the product basic legal coverage (no TOS / no privacy policy were
 * present before). They reference the real data practices of this app.
 */
export const LegalPage: React.FC<LegalProps> = ({ kind }) => {
  const { setCurrentView, isAuthenticated, currentUser } = useApp();
  const isTerms = kind === 'terms';

  const back = () => setCurrentView(!isAuthenticated ? 'dashboard' : currentUser.role === 'parent' ? 'parent-mirror' : currentUser.role === 'teacher' ? 'teacher-portal' : currentUser.role === 'institution_admin' ? 'institution-portal' : 'dashboard');

  const heading = isTerms ? 'Terms of Service' : 'Privacy Policy';
  const blurb = isTerms
    ? 'Please read these terms carefully. By using School-Connect you agree to the following.'
    : 'Your privacy matters. This page explains what data we collect and how we handle it.';

  const sections: { title: string; body: string }[] = isTerms
    ? [
        {
          title: '1. Acceptance of Terms',
          body: 'By accessing or using School-Connect, you agree to be bound by these Terms of Service. If you do not agree, please do not use the platform.',
        },
        {
          title: '2. Accounts & Eligibility',
          body: 'You must provide accurate information when creating an account. Accounts are for personal, non-commercial educational use in preparing for exams.',
        },
        {
          title: '3. User Content',
          body: 'You retain ownership of content you create (e.g. questions, tests, notes). You grant School-Connect a license to host and display this content to enable the platform.',
        },
        {
          title: '4. Acceptable Use',
          body: 'You agree not to misuse the platform, attempt to access other users’ data, bypass security, or upload unlawful content.',
        },
        {
          title: '5. AI-Generated Guidance',
          body: 'AI mentor responses are guidance only and should be reviewed against official curricula and teachers. School-Connect is not liable for exam outcomes.',
        },
        {
          title: '6. Termination',
          body: 'We may suspend or terminate accounts that violate these terms. You may stop using the service at any time and request deletion of your data.',
        },
      ]
    : [
        {
          title: '1. Information We Collect',
          body: 'Account details (name, email, role), your school-connect ID, and the educational data you generate: test attempts, bookmarks, daily goals, syllabus progress, and chat messages.',
        },
        {
          title: '2. How We Use It',
          body: 'To provide the platform’s features — running mock tests, generating AI weakness analysis and revision plans, and enabling parent/teacher/institution views.',
        },
        {
          title: '3. Data Storage & Security',
          body: 'Data is stored on our secured backend with row-level access control, so only you and the people you link (family, teachers, institution) can see it. We never store your password in plain text.',
        },
        {
          title: '4. Sharing',
          body: 'We do not sell your personal data. Limited data is shared within a linked family/institution so parents, teachers, and admins can view relevant progress.',
        },
        {
          title: '5. Your Rights',
          body: 'You can access, correct, or delete your data. Use the delete-account flow or contact us to exercise these rights.',
        },
        {
          title: '6. Cookies & Local Storage',
          body: 'We use browser local storage to keep you signed in and to cache data. You can clear it at any time in your browser settings.',
        },
      ];

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-10">
      <Button variant="ghost"
        onClick={back}
        className="flex items-center gap-2 text-xs text-slate-400 hover:text-white transition"
      >
        <ArrowLeft className="w-4 h-4" /> {isAuthenticated ? 'Back to dashboard' : 'Back to sign in'}
      </Button>

      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
          {isTerms ? <FileText className="w-6 h-6 text-blue-400" /> : <ShieldCheck className="w-6 h-6 text-blue-400" />}
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">{heading}</h1>
          <p className="text-xs text-slate-400">School-Connect</p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-blue-600/10 border border-blue-500/20 text-blue-200 text-xs">
        {blurb}
      </div>

      <div className="space-y-4">
        {sections.map((s) => (
          <section key={s.title} className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <h2 className="text-sm font-bold text-white">{s.title}</h2>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{s.body}</p>
          </section>
        ))}
      </div>

      <p className="text-[11px] text-slate-500 text-center">
        Last updated: <time dateTime="2026-09-09">September 9, 2026</time> · School-Connect
      </p>
    </div>
  );
};
