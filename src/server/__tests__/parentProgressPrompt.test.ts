import { describe, expect, it } from 'vitest';
import { summarizeReportSyllabus } from '../parentProgressPrompt';

describe('parent report syllabus evidence', () => {
  it('counts topics and revision chapters by subject without transmitting all topic names', () => {
    const rows = [
      { subject:'Physics', name:'Light', status:'Needs Revision', topics:[{name:'Secret topic title',completed:true},{name:'Lenses',completed:false}] },
      { subject:'Physics', name:'Waves', topics:[{completed:true}] },
      { subject:'Chemistry', name:'Matter', topics:[] },
    ];
    const result = summarizeReportSyllabus(rows);
    expect(result).toEqual([{subject:'Physics', chapters:2, topics:3, completed:2, revisionChapters:['Light']},{subject:'Chemistry', chapters:1, topics:0, completed:0, revisionChapters:[]}]);
    expect(JSON.stringify(result)).not.toContain('Secret topic title');
    expect(rows[0].topics[0]).toEqual({name:'Secret topic title',completed:true});
  });
});
