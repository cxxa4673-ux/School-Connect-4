import React from 'react';
import { FileText, HelpCircle, IndianRupee, ShieldCheck } from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { LegalPage } from '../layout/LegalPages';
import { Button } from '../ui/Button';
import type { LegalDocId } from '../../data/legalContent';
import './StudentLegalPage.css';

const links: {kind: LegalDocId; view: AppView; label: string; Icon: typeof FileText}[] = [
  {kind:'terms',view:'tos',label:'Terms of service',Icon:FileText},
  {kind:'privacy',view:'privacy',label:'Privacy policy',Icon:ShieldCheck},
  {kind:'contact',view:'contact',label:'Contact support',Icon:HelpCircle},
  {kind:'refund',view:'refund',label:'Refund policy',Icon:IndianRupee},
];
export function StudentLegalPage({kind}: {kind: LegalDocId}) {
  const {setCurrentView} = useApp();
  return <div className="student-legal student-nested"><header className="student-legal-hero"><span>HELP &amp; POLICIES</span><h1>Your questions, answered.</h1><p>Understand how School-Connect works and find help when you need it.</p></header><nav className="student-legal-nav" aria-label="Help and policies">{links.map(({kind: id,view,label,Icon})=><Button key={id} variant="ghost" aria-current={id === kind ? 'page' : undefined} onClick={()=>setCurrentView(view)}><Icon size={17}/>{label}</Button>)}</nav><div className="student-legal-document"><LegalPage kind={kind}/></div></div>;
}
