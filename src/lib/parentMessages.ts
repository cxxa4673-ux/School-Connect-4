/**
 * Messages the school sends a family by hand (copied, or opened in WhatsApp).
 *
 * Every message is about ONE child. A batch-wide text would hand each parent the
 * names, absences or balances of other people's children.
 */
import { formatInr } from './studentFeeLedger';

const readableDate = (iso: string): string => {
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};

export function absenceMessage(input: { studentName: string; batchName: string; date: string; note?: string }): string {
  const lines = [
    'Dear Parent,',
    `${input.studentName} was marked absent on ${readableDate(input.date)} in ${input.batchName}.`,
  ];
  if (input.note?.trim()) lines.push(input.note.trim());
  return lines.join('\n');
}

export function feeReminderMessage(input: { studentName: string; institutionName: string; balanceInr: number }): string {
  return [
    'Dear Parent,',
    `As per our records, a fee balance of ${formatInr(input.balanceInr)} is pending for ${input.studentName}.`,
    'Please contact the school office to pay, or to correct this if you have already paid.',
    `— ${input.institutionName}`,
  ].join('\n');
}

/** With no stored number, WhatsApp asks the sender to pick the contact. */
export function whatsappLink(message: string, phone = ''): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
