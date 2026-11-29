import { describe, expect, it } from 'vitest';
import { mergeChapterProgress } from '../syllabusProgress';
import type { SyllabusChapter } from '../../types';

const published: SyllabusChapter = { id:'chapter', name:'Chapter', subject:'Physics', standardClass:'Class 12', weightagePercent:0, status:'Not Started', isHighYield:false, formulaSheetAvailable:false, topics:[{id:'new-id',name:'First',completed:false},{id:'second',name:'Second',completed:false}] };
describe('published topics with personal progress', () => {
  it('retains newly published topics and matches re-keyed old ticks by name', () => {
    const mine = {...published, status:'Completed' as const, topics:[{id:'old-id',name:' first ',completed:true,lastRevisedDate:'2026-01-01'}]};
    const result = mergeChapterProgress(published, mine);
    expect(result.topics).toMatchObject([{id:'new-id',completed:true,lastRevisedDate:'2026-01-01'},{id:'second',completed:false}]);
    expect(result.status).toBe('In Progress');
  });
  it('does not inherit completion from an unmatched shared topic', () => {
    expect(mergeChapterProgress({...published,topics:[{id:'new',name:'New',completed:true}]}, {...published,topics:[]}).topics[0].completed).toBe(false);
  });
});
