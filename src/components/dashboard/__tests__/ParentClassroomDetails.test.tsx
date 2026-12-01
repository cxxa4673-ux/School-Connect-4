/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dateInAppZone } from '../../../lib/appDate';
import type { LearnerCampusPayload } from '../../../lib/learnerCampus';
import { ParentClassroomDetails, type ParentClassroomPage } from '../ParentClassroomDetails';
const setCurrentView = vi.fn();
vi.mock('../../../context/AppContext', () => ({ useApp: () => ({ setCurrentView }) }));
vi.mock('../../features/ContactSupportForm', () => ({ ContactSupportForm: () => <div>Support form</div> }));
const today = dateInAppZone();
const payload: LearnerCampusPayload = { student:{id:'child-a',name:'Asha'}, campus:{code:'SC-INS-123',name:'School'}, batch:{id:'b',name:'Class A'}, attendance:[{date:today,status:'present'}], timetable:[{id:'slot',dayOfWeek:1,periodNo:1,subject:'Physics',teacherName:'Teacher',room:'Lab',startTime:'09:00',endTime:'10:00'}], assignments:[{id:'hw',title:'Actual homework',subject:'Physics',type:'homework',instructions:'',setOn:today,dueDate:null,criteria:[],createdAt:today}], marks:[], submissions:[] };
const back = vi.fn(), retry = vi.fn(), tests = vi.fn(), result = vi.fn();
function mount(page:ParentClassroomPage, extra:Record<string,unknown> = {}) { return render(<ParentClassroomDetails page={page} onBack={back} linkedId="SC-STU-1234" childName="Asha" data={payload} loading={false} error="" onRetry={retry} attempts={[]} onTests={tests} onResult={result} {...extra} />); }
afterEach(()=>{ cleanup(); vi.clearAllMocks(); });
describe('parent classroom details', () => {
 it('uses real attendance and month navigation without inventing weekends or times', () => { mount('attendance'); expect(screen.getByLabelText(`${today}: present`)).toBeTruthy(); expect(screen.getByText('100%')).toBeTruthy(); expect(screen.getByText('Class A')).toBeTruthy(); fireEvent.click(screen.getByRole('button',{name:'Previous month'})); expect(screen.getByText('No attendance records available for this month.')).toBeTruthy(); fireEvent.click(screen.getByRole('button',{name:'Next month'})); expect(screen.getByLabelText(`${today}: present`)).toBeTruthy(); });
 it('does not claim zero attendance or display a calendar on a failed fetch', () => { mount('attendance',{data:null,error:'Class unavailable'}); expect(screen.getByRole('alert').textContent).toContain('Class unavailable'); expect(screen.queryByLabelText(`${today}: not marked`)).toBeNull(); fireEvent.click(screen.getByRole('button',{name:'Try again'})); expect(retry).toHaveBeenCalled(); });
 it('filters real timetable and work, and does not infer missing statuses', () => { mount('timetable'); fireEvent.click(screen.getByRole('button',{name:'Mon'})); expect(screen.getAllByText(/Physics/).length).toBeGreaterThan(0); expect(screen.getByText('Actual homework')).toBeTruthy(); fireEvent.click(screen.getByRole('button',{name:'Submitted'})); expect(screen.queryByText('Actual homework')).toBeNull(); cleanup(); mount('timetable',{data:{...payload,missing:['submissions']}}); expect(screen.getByText('Status unavailable')).toBeTruthy(); expect(screen.queryByRole('button',{name:'Submitted'})).toBeNull(); });
 it('does not claim recorded scorecards are assigned series', () => { mount('assigned'); expect(screen.getByText('Assigned series not available')).toBeTruthy(); expect(screen.getByText(/not assumed to be assigned tests/)).toBeTruthy(); fireEvent.click(screen.getByRole('button',{name:'View all scorecards'})); expect(tests).toHaveBeenCalled(); });
 it('provides the existing support form and navigates to actual policy pages', () => { mount('help'); expect(screen.getByText('Support form')).toBeTruthy(); fireEvent.click(screen.getByRole('button',{name:/Privacy Policy/})); expect(setCurrentView).toHaveBeenCalledWith('privacy'); fireEvent.click(screen.getByRole('button',{name:/Refund & Cancellation Policy/})); expect(setCurrentView).toHaveBeenCalledWith('refund'); });
});
