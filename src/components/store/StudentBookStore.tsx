
import { TemplateButton } from '../ui/TemplateButton';
import React, { useState } from 'react';
import { Menu, Wallet } from 'lucide-react';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { useApp } from '../../context/AppContext';
import { BookStore } from './BookStore';
import { StoreSellerDesk } from './StoreSellerDesk';
import { canUserAccessView } from '../../lib/viewRoute';

import { DesktopShell } from '../layout/DesktopShell';
import './studentBookStore.css';
import './SharedBookStore.css';

export function StudentBookStore({ embedded = false }: { embedded?: boolean }) {
  const { currentUser } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return <><DesktopShell className="h-full"><div className={`th-page bs-shell ${embedded ? `bs-shared bs-role-${currentUser.role}` : ''} ${collapsed ? 'collapsed' : ''}`}>{!embedded && menuOpen && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    {!embedded && <StudentHistorySidebar active="book-store" menuOpen={menuOpen} close={() => setMenuOpen(false)} onCollapse={() => setCollapsed(true)} footer={<div className="bs-wallet-side"><h2>My Wallet</h2><div><Wallet size={40}/><span>Wallet unavailable<small>Balance not available</small></span></div><TemplateButton disabled title="Wallet top-up is not available">+ Add Money</TemplateButton></div>}/>}
    <main className="bs-workspace">{!embedded && <TemplateButton className="bs-menu" aria-label="Open navigation" onClick={() => { setCollapsed(false); setMenuOpen(true); }}><Menu size={24}/></TemplateButton>}<BookStore studentDesign embedded={embedded} />{embedded && (currentUser.role === 'teacher' || currentUser.role === 'institution_admin') && canUserAccessView(currentUser, 'seller-panel') && <StoreSellerDesk />}</main>
  </div></DesktopShell></>;
}
