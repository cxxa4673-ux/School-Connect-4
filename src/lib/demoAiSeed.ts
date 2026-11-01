/**
 * Offline AI fixtures for demo personas.
 *
 * AI history is intentionally browser-local rather than part of the demo table
 * map. These entries make the AI conversation archive and AI Study Tools' Recent
 * shelf useful without making a network request, consuming quota, or pretending
 * a live model generated the sample. Every fixture is scoped to a generated
 * `demo_` persona id and is removed with the demo school.
 */
import type { AIChatMessage, AIChatThread } from '../types';
import type { DemoBuiltSchool, DemoPersona } from './demoSchool';
import type { StudyResult } from '../services/freeaiStudyService';

interface StudyHistoryEntry {
  id: string;
  task: StudyResult['task'];
  topic: string;
  subject: string;
  level: string;
  at: string;
  result: StudyResult;
}

const CHAT_KEY = (id: string) => `aiChatHistory_${id}`;
const STUDY_KEY = (id: string) => `sc_ai_study_history_${id}`;
const ago = (now: number, days: number) => now - days * 24 * 60 * 60 * 1000;
const stamp = (at: number) => new Date(at).toISOString();

interface ChatSpec {
  title: string;
  prompt: string;
  answer: string;
}

function chatSpecs(persona: DemoPersona, school: DemoBuiltSchool): ChatSpec[] {
  if (persona.role === 'student') {
    return [
      {
        title: 'Ray Optics: sign convention',
        prompt: 'Convex lens me object focal length ke andar ho to image virtual kyun banti hai?',
        answer: 'Lens formula 1/f = 1/v − 1/u use karo. Jab object focus ke andar ho, refracted rays diverge karti hain; unki backward extensions milti hain, isliye image virtual aur erect hoti hai. Sign convention me v negative aata hai.',
      },
      {
        title: 'Integrals: integration by parts',
        prompt: '∫x eˣ dx ko step by step solve karwa do.',
        answer: 'Parts formula ∫u dv = uv − ∫v du. Lo u = x, dv = eˣdx; tab du = dx aur v = eˣ. Isliye ∫xeˣdx = xeˣ − ∫eˣdx = eˣ(x − 1) + C. Differentiate karke check bhi kar sakte ho.',
      },
      {
        title: 'SQL: WHERE versus HAVING',
        prompt: 'SQL query me WHERE aur HAVING ka simple difference kya hai?',
        answer: 'WHERE rows ko GROUP BY se pehle filter karta hai; HAVING grouped results ko baad me filter karta hai. Example: WHERE class = 11 GROUP BY subject HAVING COUNT(*) > 5. Yaad rakho: row condition → WHERE, aggregate condition → HAVING.',
      },
    ];
  }
  if (persona.role === 'parent') {
    const child = school.personas.student.name;
    return [
      {
        title: `${child} ka weekly study plan`,
        prompt: 'Mere bachche ke liye padhai aur revision ka balanced weekly plan kaise banayein?',
        answer: 'Har din 2 focused blocks rakhein: pehle 40 minute weak concept, phir 30 minute practice. Hafte ke aakhir me ek short test aur galtiyon ka review karein. Breaks aur sleep ko schedule ka hissa banayein; sirf hours nahi, completed topics track karein.',
      },
      {
        title: 'Test score ko kaise samjhein',
        prompt: 'Ek test me marks kam aaye hain. Improvement ke liye kya dekhna chahiye?',
        answer: 'Pehle subject-wise split aur question review dekhein: concept gap, calculation error, ya time management? Har galti ko ek category dein, phir agle hafte us category ke 5–10 practice questions karein. Ek result ko final judgement na samjhein; trend dekhein.',
      },
      {
        title: 'Revision me parent ka role',
        prompt: 'Revision ke dauran main ghar par kaise support kar sakta/sakti hoon?',
        answer: 'Bachche se har din ek chhota goal choose karwayein, phir end me poochhein ki kya complete hua aur kahan madad chahiye. Ready-made answers dene ke bajay unse apni method samjhane ko kahein. Chhoti, consistent encouragement zyada kaam aati hai.',
      },
    ];
  }
  if (persona.role === 'teacher') {
    return [
      {
        title: 'Ray Optics lesson warm-up',
        prompt: 'Class 11 ke Ray Optics lesson ke liye 5-minute warm-up suggest karo.',
        answer: 'Board par ek convex lens aur principal axis banayein. Students se teen predictions lein: parallel ray kahan jayegi, object focus ke andar ho to image kaisi hogi, aur virtual image screen par kyun nahi milti? Phir answers ko lesson ke learning objectives se jodein.',
      },
      {
        title: 'Mixed-ability practice',
        prompt: 'Ek hi topic ke liye mixed-ability class ko practice kaise du?',
        answer: 'Ek core question sabko dein, phir teen paths: support card me formula aur worked example; standard path me 3 numericals; extension path me ek PYQ aur explanation. Exit ticket sabke liye same rakhein, jisse progress compare ho sake.',
      },
      {
        title: 'Feedback ko actionable banana',
        prompt: 'Test ke baad feedback ko students ke liye actionable kaise banau?',
        answer: 'Feedback ko “kya sahi hua” + “agla ek step” me likhein. Jaise: “Free-body diagram sahi hai; ab friction ki direction annotate karo.” Class trend ke liye sabse common misconception chun kar next lesson ke opening 5 minutes me address karein.',
      },
    ];
  }
  return [
    {
      title: 'Attendance trends ka review',
      prompt: 'School attendance report me improvement ke liye kaun se patterns dekhne chahiye?',
      answer: 'Section-wise weekly trend, repeated absences, aur late arrivals ko alag dekhein. Aggregate percentage ke saath individual follow-up bhi zaroori hai. Demo register sample data hai; real decisions hamesha verified records par hi lein.',
    },
    {
      title: 'Faculty timetable coordination',
      prompt: 'Timetable me teacher clashes ko systematically kaise rokein?',
      answer: 'Pehle room aur teacher availability ko period-wise block karein, phir lab constraints aur subject frequency lagayein. Final timetable me teacher, section aur room ke teenon dimensions par duplicate slot check karein. Changes ke baad affected sections ko versioned notice dein.',
    },
    {
      title: 'School progress dashboard',
      prompt: 'Academic dashboard ko staff meeting me kaise use karein?',
      answer: 'Attendance, assessment aur syllabus progress ko ek saath dekhein, lekin kisi ek metric ko student ki poori performance na maanein. Section trend se support needs identify karein, phir teacher observations ke saath verify karke next action assign karein.',
    },
  ];
}

function createMessages(spec: ChatSpec, threadId: string, firstAt: number): AIChatMessage[] {
  const make = (id: string, sender: 'user' | 'ai', text: string, at: number): AIChatMessage => ({
    id: `${threadId}_${id}`,
    sender,
    text,
    timestamp: new Date(at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    createdAt: at,
    source: 'demo',
    note: 'Offline demo sample — not generated live.',
  });
  return [
    make('user', 'user', spec.prompt, firstAt),
    make('answer', 'ai', spec.answer, firstAt + 45_000),
  ];
}

function buildChatThreads(persona: DemoPersona, school: DemoBuiltSchool, now: number): AIChatThread[] {
  return chatSpecs(persona, school).map((spec, index) => {
    const createdAt = ago(now, 2 - index * 0.4);
    const id = `demo_${school.prefix}_ai_chat_${persona.role}_${index + 1}`;
    return {
      id,
      title: spec.title,
      messages: createMessages(spec, id, createdAt),
      createdAt,
      updatedAt: createdAt + 45_000,
    };
  });
}

function buildStudyHistory(school: DemoBuiltSchool, now: number): StudyHistoryEntry[] {
  const user = school.personas.student;
  const cards: StudyHistoryEntry = {
    id: `demo_${school.prefix}_ai_study_cards`,
    task: 'flashcards',
    topic: 'Current Electricity — Kirchhoff laws',
    subject: 'Physics',
    level: 'Class 11 · JEE Main',
    at: stamp(ago(now, 1)),
    result: {
      task: 'flashcards',
      kind: 'flashcards',
      subject: 'Physics',
      level: 'Class 11 · JEE Main',
      model: 'Demo sample',
      provider: 'freeai',
      flashcards: [
        { front: 'Kirchhoff’s Current Law (KCL)', back: 'Kisi junction par aane wali currents ka sum, bahar jaane wali currents ke sum ke barabar hota hai. Charge conservation par based.', difficulty: 'Frequently Asked' },
        { front: 'Kirchhoff’s Voltage Law (KVL)', back: 'Closed loop me potential differences ka algebraic sum zero hota hai. Energy conservation par based.', difficulty: 'High Yield' },
        { front: 'Resistors in series', back: 'Equivalent resistance: Rₑq = R₁ + R₂ + …; har resistor me current same hota hai.', formula: 'Rₑq = ΣRᵢ', difficulty: 'Frequently Asked' },
        { front: 'Resistors in parallel', back: 'Reciprocal equivalent resistance reciprocals ke sum ke barabar; har branch me potential difference same hota hai.', formula: '1/Rₑq = Σ(1/Rᵢ)', difficulty: 'Tricky Concept' },
      ],
    },
  };
  const quiz: StudyHistoryEntry = {
    id: `demo_${school.prefix}_ai_study_quiz`,
    task: 'quiz',
    topic: 'Electrochemistry — Nernst equation',
    subject: 'Chemistry',
    level: 'Class 11 · JEE Main',
    at: stamp(ago(now, 0.5)),
    result: {
      task: 'quiz',
      kind: 'quiz',
      subject: 'Chemistry',
      level: 'Class 11 · JEE Main',
      model: 'Demo sample',
      provider: 'freeai',
      questions: [
        { question: 'At 298 K, which form of the Nernst equation is correct?', options: ['E = E° + (0.0591/n) log Q', 'E = E° − (0.0591/n) log Q', 'E = E° − n log Q', 'E = (0.0591/n) − E°'], answerIndex: 1, explanation: 'For a cell reaction at 298 K, E = E° − (0.0591/n) log₁₀Q.' },
        { question: 'If Ecell is positive for the reaction as written, ΔG is…', options: ['positive', 'zero', 'negative', 'undefined'], answerIndex: 2, explanation: 'ΔG = −nFEcell, so a positive cell potential gives negative ΔG.' },
        { question: 'At equilibrium, the cell reaction quotient Q equals…', options: ['0', 'K', '1/K', 'nF'], answerIndex: 1, explanation: 'At equilibrium the reaction quotient reaches the equilibrium constant, Q = K, and Ecell = 0.' },
      ],
    },
  };
  return [cards, quiz];
}

function readArray<T>(key: string): T[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed as T[] : [];
  } catch {
    return [];
  }
}

function writeUnique<T extends { id: string }>(key: string, seeded: T[]): void {
  const existing = readArray<T>(key);
  const byId = new Map(existing.map((row) => [row.id, row]));
  for (const row of seeded) if (!byId.has(row.id)) byId.set(row.id, row);
  try {
    localStorage.setItem(key, JSON.stringify([...byId.values()]));
  } catch {
    // Storage is optional; the rest of the demo remains usable.
  }
}

/** Plant AI chat archives for each viewable persona and two student tool runs. */
export function plantDemoAiSeed(school: DemoBuiltSchool): void {
  if (typeof localStorage === 'undefined') return;
  const now = Date.now();
  for (const persona of Object.values(school.personas)) {
    if (!persona.id.startsWith('demo_')) continue;
    writeUnique(CHAT_KEY(persona.id), buildChatThreads(persona, school, now));
  }
  const student = school.personas.student;
  if (student.id.startsWith('demo_')) writeUnique(STUDY_KEY(student.id), buildStudyHistory(school, now));
}

/** Remove only local AI history belonging to the generated demo personas. */
export function clearDemoAiSeed(school?: DemoBuiltSchool): void {
  if (typeof localStorage === 'undefined' || !school) return;
  for (const persona of Object.values(school.personas)) {
    if (!persona.id.startsWith('demo_')) continue;
    for (const key of [CHAT_KEY(persona.id), STUDY_KEY(persona.id)]) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) continue;
        const kept = parsed.filter((row) => !String((row as { id?: string })?.id || '').startsWith(`demo_${school.prefix}_`));
        if (kept.length) localStorage.setItem(key, JSON.stringify(kept));
        else localStorage.removeItem(key);
      } catch {
        // Leave an unreadable value intact rather than risk deleting user data.
      }
    }
  }
}
