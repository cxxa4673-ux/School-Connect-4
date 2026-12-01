import { TemplateButton } from '../ui/TemplateButton';
import React from 'react';
import './Pagination.css';

/** Numbered pagination with a compact window for long lists. */
export function Pagination({label, page, total, pageSize, onPageChange}: {label:string; page:number; total:number; pageSize:number; onPageChange:(page:number)=>void}) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  const current = Math.min(Math.max(page, 1), pages);
  const numbers = Array.from({length:pages}, (_,i)=>i+1).filter(n => n === 1 || n === pages || Math.abs(n-current) <= 1);
  return <nav className="list-pagination" aria-label={`${label} pagination`}>
    <span className="list-pagination-count">{(current-1)*pageSize+1}–{Math.min(current*pageSize,total)} of {total}</span>
    <div className="list-pagination-buttons"><TemplateButton type="button" aria-label={`Previous ${label} page`} disabled={current===1} onClick={()=>onPageChange(current-1)}>Previous</TemplateButton>
      {numbers.map((n,i)=><React.Fragment key={n}>{i>0 && n-numbers[i-1]>1 && <span aria-hidden="true">…</span>}<TemplateButton type="button" aria-label={`${label} page ${n}`} aria-current={n===current?'page':undefined} onClick={()=>onPageChange(n)}>{n}</TemplateButton></React.Fragment>)}
      <TemplateButton type="button" aria-label={`Next ${label} page`} disabled={current===pages} onClick={()=>onPageChange(current+1)}>Next</TemplateButton></div>
  </nav>;
}
