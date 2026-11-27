/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { isViewAllowedForRole } from '../../../lib/viewRoute';

const state = vi.hoisted(() => ({ currentUser: {id:'me', name:'Student',role:'student',standardClass:'Class 12',targetExam:'JEE Main'}, marketplaceItems: [] as any[], flashcards: [] as any[], cardsHydrated: true, setCurrentView: vi.fn() }));
vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../context/StudyContext', () => ({ useStudy: () => state }));
vi.mock('../MapsWithCards', () => ({ MapsWithCards: (props: any) => <div data-testid="studio">Studio: {props.initialTab} {props.initialMapId} {props.initialDeck}</div> }));
import { MindMapFlashcards } from '../MindMapFlashcards';

beforeEach(() => {state.marketplaceItems=[{id:'map-1',title:'Electricity Map',subject:'Physics',chapter:'Current Electricity',classLevel:'Class 12',contentType:'Concept Map'},{id:'map-2',title:'Chemistry Map',subject:'Chemistry',chapter:'Bonding',classLevel:'Class 12',contentType:'Concept Map'},{id:'hidden',title:'Private map',subject:'Physics',classLevel:'Class 12',contentType:'Concept Map',audience:'school',schoolId:'other'}];state.flashcards=[{id:'f1',deck:'Electricity',subject:'Physics',dueAt:null,mastered:false},{id:'f2',deck:'Electricity',subject:'Physics',dueAt:null,mastered:true},{id:'f3',deck:'English Deck',subject:'English',dueAt:null,mastered:false}];});
afterEach(() => {cleanup();vi.clearAllMocks();});
describe('Mind Map & Flashcards', () => {
  it('derives visible maps, arbitrary subjects, deck counts and schedule from real data', () => {
    render(<MindMapFlashcards/>);
    expect(screen.getByRole('button',{name:'English'})).toBeTruthy(); expect(screen.queryByText('Private map')).toBeNull();
    expect(screen.getByText('2 cards · Physics')).toBeTruthy(); expect(screen.getByText('50%')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Chemistry'})); expect(screen.getByText('Chemistry Map')).toBeTruthy(); expect(screen.queryByText('Electricity Map')).toBeNull();
    fireEvent.change(screen.getByRole('textbox',{name:'Search mind maps and decks'}),{target:{value:'not found'}}); expect(screen.getByText(/No mind maps match/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button',{name:/View All/})[0]); expect(screen.getByText('Electricity Map')).toBeTruthy();
  });
  it('opens selected map and deck inside the same workspace and returns to the overview', () => {
    render(<MindMapFlashcards/>); fireEvent.click(screen.getByRole('button',{name:'Open map Chemistry Map'})); expect(screen.getByTestId('studio').textContent).toContain('map map-2'); expect(state.setCurrentView).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Mind Map & Flashcards'})); fireEvent.click(screen.getByRole('button',{name:'Study deck Electricity'})); expect(screen.getByTestId('studio').textContent).toContain('cards  Electricity');
    expect(isViewAllowedForRole('mind-map-flashcards','student')).toBe(true); expect(isViewAllowedForRole('mind-map-flashcards','teacher')).toBe(false);
  });
  it('shows honest empty states and opens the correct general tool', () => {
    state.marketplaceItems=[]; state.flashcards=[]; render(<MindMapFlashcards/>); expect(screen.getByText(/No mind maps are available/)).toBeTruthy(); expect(screen.getByText(/No flashcard decks yet/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Open Flashcards'})); expect(screen.getByTestId('studio').textContent).toContain('cards');
  });
});
