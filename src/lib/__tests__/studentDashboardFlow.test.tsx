/** @vitest-environment jsdom */
import React from 'react';
import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {AppProvider,useApp} from '../../context/AppContext';
import {StudyProvider} from '../../context/StudyContext';
import {StudentDashboardOverview} from '../../components/dashboard/StudentDashboardOverview';
import {createLocalDevSession} from '../../services/authService';
import {localDayKey} from '../dailyGoals';
vi.stubEnv('VITE_SUPABASE_URL','');vi.stubEnv('VITE_SUPABASE_ANON_KEY','');
vi.mock('../../services/analytics',()=>({trackEvent:vi.fn(),initAnalytics:vi.fn()}));
function AddGoal(){const {addDailyGoal}=useApp();return <button onClick={()=>addDailyGoal({date:localDayKey(),title:'Real goal',category:'Revision',targetCount:1,completedCount:0,unit:'chapter',isDone:false})}>Add a goal</button>}
async function mount(){await act(async()=>{render(<AppProvider><StudyProvider><AddGoal/><StudentDashboardOverview/></StudyProvider></AppProvider>)});}
beforeEach(()=>{localStorage.clear();sessionStorage.clear();createLocalDevSession({id:'dashboard_flow',name:'Dashboard Student',email:'dash@example.com',role:'student',accountType:'independent',standardClass:'Class 12',targetExam:'JEE Main'} as never)});afterEach(cleanup);
it('shows and persists real completed goals across reloads',async()=>{
  await mount();
  fireEvent.click(screen.getByRole('button',{name:'Add a goal'}));
  const mobile = () => within(screen.getByTestId('student-mobile-home'));
  const desktop = () => within(document.querySelector('.student-desktop-dashboard') as HTMLElement);
  fireEvent.click(await mobile().findByRole('button',{name:'Mark complete: Real goal'}));
  expect(desktop().getByRole('heading',{name:'Daily Goals'}).parentElement?.textContent).toContain('1/1 Completed');
  expect(mobile().getByText('1 of 1 done')).toBeTruthy();
  await waitFor(()=>expect(localStorage.getItem('sc_dailyGoals_dashboard_flow')).toContain('"isDone":true'));
  cleanup(); await mount();
  expect(await mobile().findByRole('button',{name:'Mark incomplete: Real goal'})).toBeTruthy();
  expect(desktop().getByRole('heading',{name:'Daily Goals'}).parentElement?.textContent).toContain('1/1 Completed');
},30000);
