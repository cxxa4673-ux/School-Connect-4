import { TemplateButton } from '../ui/TemplateButton';
import React, { useState } from 'react';
import { Menu, Wallet } from 'lucide-react';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { useApp } from '../../context/AppContext';
import { BookStore } from './BookStore';
import { StoreSellerDesk } from './StoreSellerDesk';
import { canUserAccessView } from '../../lib/viewRoute';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';
import './studentBookStore.css';
import './SharedBookStore.css';

export function StudentBookStore({ embedded = false }: { embedded?: boolean }) {
  const { currentUser } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  /**
   * Phone: the supplied Book Store design, not this desktop shell.
   *
   * `.th-page bs-shell` carries the wallet sidebar and `.bs-workspace`; the
   * store inside it (`BookStore`) already switches to `BookStoreMobile` on a
   * phone, so wrapping it in the desktop shell hid the supplied design.
   */
  const mobilePortal = useIsMobilePortal();
  if (mobilePortal && !embedded) return <BookStore studentDesign />;
  return <div className={`th-page bs-shell ${embedded ? `bs-shared bs-role-${currentUser.role}` : ''} ${collapsed ? 'collapsed' : ''}`}>{!embedded && menuOpen && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    {!embedded && <StudentHistorySidebar active="book-store" menuOpen={menuOpen} close={() => setMenuOpen(false)} onCollapse={() => setCollapsed(true)} footer={<div className="bs-wallet-side"><h2>My Wallet</h2><div><Wallet size={40}/><span>Wallet unavailable<small>Balance not available</small></span></div><TemplateButton disabled title="Wallet top-up is not available">+ Add Money</TemplateButton></div>}/>}
    <main className="bs-workspace">{!embedded && <TemplateButton className="bs-menu" aria-label="Open navigation" onClick={() => { setCollapsed(false); setMenuOpen(true); }}><Menu size={24}/></TemplateButton>}<BookStore studentDesign embedded={embedded} />{embedded && (currentUser.role === 'teacher' || currentUser.role === 'institution_admin') && canUserAccessView(currentUser, 'seller-panel') && <StoreSellerDesk />}</main>
  </div>;
}
