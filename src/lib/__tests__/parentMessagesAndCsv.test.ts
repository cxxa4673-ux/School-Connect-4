import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from '../csv';
import { absenceMessage, feeReminderMessage, whatsappLink } from '../parentMessages';

describe('csvCell', () => {
  it('defuses text a spreadsheet would run as a formula', () => {
    for (const text of ['=HYPERLINK("x")', '+1', '-1', '@cmd', ' \t=1']) {
      expect(csvCell(text).startsWith(`"'`)).toBe(true);
    }
  });

  it('keeps numbers, including negative balances, as numbers', () => {
    expect(csvCell(-250)).toBe('"-250"');
  });

  it('quotes commas, quotes and empty values', () => {
    expect(toCsv(['Name', 'Note'], [['Rao, A', 'said "ok"'], [null, undefined]])).toBe(
      '"Name","Note"\r\n"Rao, A","said ""ok"""\r\n"",""',
    );
  });
});

describe('parent messages', () => {
  it('names the one child, the batch and the day', () => {
    const text = absenceMessage({ studentName: 'Aarav Sharma', batchName: 'Alpha', date: '2026-12-23', note: '  ' });
    expect(text).toBe('Dear Parent,\nAarav Sharma was marked absent on 23 Dec 2026 in Alpha.');
  });

  it('states the balance and who is asking', () => {
    const text = feeReminderMessage({ studentName: 'Diya Kapoor', institutionName: 'Apex', balanceInr: 1500 });
    expect(text).toContain('Diya Kapoor');
    expect(text).toContain('1,500');
    expect(text).toContain('Apex');
  });

  it('survives the trip through a WhatsApp link', () => {
    const text = 'Fees & dues #1\nनमस्ते';
    expect(new URL(whatsappLink(text)).searchParams.get('text')).toBe(text);
  });
});
