import { TemplateButton } from '../ui/TemplateButton';
import React, { useState } from 'react';
import { Menu, Wallet } from 'lucide-react';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { BookStore } from './BookStore';
import './studentBookStore.css';

export function StudentBookStore() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  return <div className={`th-page bs-shell ${collapsed ? 'collapsed' : ''}`}>{menuOpen && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <StudentHistorySidebar active="book-store" menuOpen={menuOpen} close={() => setMenuOpen(false)} onCollapse={() => setCollapsed(true)} footer={<div className="bs-wallet-side"><h2>My Wallet</h2><div><Wallet size={40}/><span>Wallet unavailable<small>Balance not available</small></span></div><TemplateButton disabled title="Wallet top-up is not available">+ Add Money</TemplateButton></div>}/>
    <main className="bs-workspace"><TemplateButton className="bs-menu" aria-label="Open navigation" onClick={() => { setCollapsed(false); setMenuOpen(true); }}><Menu size={24}/></TemplateButton><BookStore studentDesign /></main>
  </div>;
}
