/**
 * WhatsApp share for School-Connect-4.
 *
 * Builds a formatted, emoji-rich message for each milestone (achievements, test
 * results, streaks, goals, leaderboard rank, invites, etc.) and opens
 * WhatsApp's share sheet via wa.me — no backend/API key required.
 */

import { logger } from '../lib/logger';
import { getAppUrl } from '../lib/appUrl';

export type ShareType =
  | 'achievement'
  | 'test_result'
  | 'streak'
  | 'leaderboard'
  | 'goal'
  | 'challenge'
  | 'invite'
  | 'level'
  | 'study_time'
  | 'progress';

export interface ShareData {
  type: ShareType;
  studentName: string;
  data?: Record<string, unknown>;
  customMessage?: string;
}

/**
 * Har share/invite message ke end me yahi link jaata hai — isliye ye wo origin
 * hona chahiye jis par app sach me chal rahi hai, na ki ek hardcoded domain.
 * (Custom domain par deploy karne ke baad purane link 404 dete.)
 */
const appUrl = (): string => getAppUrl();

const str = (v: unknown, fallback = ''): string => (v === undefined || v === null ? fallback : String(v));

function generateShareMessage({ type, studentName, data = {}, customMessage }: ShareData): string {
  if (customMessage) return customMessage;
  const name = studentName || 'Ek School-Connect student';

  switch (type) {
    case 'achievement':
      return `🏆 *Achievement Unlocked!*\n\n${name} ne earn kiya:\n✨ *${str(data.title, 'New Badge')}*\n${str(data.description, '')}\n\n🎯 School-Connect-4 par padhai ab aur bhi mazedaar!\n👉 ${appUrl()}`;

    case 'test_result':
      return `📝 *Test Result*\n\n${name} ne *${str(data.subject || data.testTitle, 'mock test')}* complete kiya!\n\n📊 Score: *${str(data.score, '--')}/${str(data.maxScore, '--')}*\n🎯 Accuracy: *${str(data.accuracy, '--')}%*\n🏆 Percentile: *${str(data.percentile, '--')}*\n\n💪 Consistent practice se top rank pakka!\n👉 ${appUrl()}`;

    case 'streak':
      return `🔥 *Streak Alert!* 🎉\n\n${name} ne *${str(data.days, 'X')} din* ki continuous study streak bana li! 🔥\n\nRoz thodi padhai = bada result. 💪\nTu bhi apni streak start kar 👇\n👉 ${appUrl()}`;

    case 'leaderboard':
      return `🏅 *Leaderboard Update!*\n\n${name} abhi *Rank #${str(data.rank, '--')}* par hai! 🚀\n${data.points ? `⭐ ${str(data.points)} points ke saath\n` : ''}\nTop tak ka safar jaari hai!\n👉 ${appUrl()}`;

    case 'goal':
      return `✅ *Daily Goal Complete!*\n\n${name} ne aaj ka goal pura kiya: *${str(data.title, 'study target')}* 📚\n\nEk aur kadam success ki taraf! 🎯\n👉 ${appUrl()}`;

    case 'challenge':
      return `🎯 *Daily Challenge Complete!*\n\n${name} ne aaj ka challenge jeet liya! 🏆\n${data.title ? `Challenge: *${str(data.title)}*\n` : ''}${data.xp ? `+${str(data.xp)} XP earned! ⚡\n` : ''}\nChallenge accept kar? 👇\n👉 ${appUrl()}`;

    case 'level':
      return `⚡ *Level Up!*\n\n${name} *Level ${str(data.level, '--')}* par pahunch gaya! 🎉\n${data.title ? `*${str(data.title)}*\n` : ''}Mehnat rang la rahi hai! 💪\n👉 ${appUrl()}`;

    case 'study_time':
      return `⏰ *Study Session Complete!*\n\n${name} ne aaj *${str(data.minutes, '--')} minute* focused padhai ki! 📖\n${data.subject ? `Subject: *${str(data.subject)}*\n` : ''}\nDiscipline = dreams ka shortcut. 🔥\n👉 ${appUrl()}`;

    case 'progress':
      return `📊 *Progress Report*\n\n${name} ka School-Connect progress:\n✅ Syllabus: *${str(data.syllabusPercent, '--')}%*\n🎯 Tests: *${str(data.totalTests, '--')}*\n📈 Avg Accuracy: *${str(data.avgAccuracy, '--')}%*\n🔥 Streak: *${str(data.streakDays, '--')} days*\n\nFull report dekho 👇\n👉 ${appUrl()}`;

    case 'invite':
    default:
      return `👋 *School-Connect-4* par padhai ka naya tareeka!\n\n${name} ne tujhe invite kiya hai. 🚀\nCBT mock tests, AI mentor, PYQ bank, daily goals aur streaks — sab ek jagah.\n\nAbhi join kar 👇\n${appUrl()}`;
  }
}

/**
 * Open WhatsApp with a pre-filled share message.
 * @param number optional international phone number (digits only) to target a chat.
 */
export function shareToWhatsApp(shareData: ShareData, number?: string): void {
  try {
    const message = generateShareMessage(shareData);
    const target = number ? `https://wa.me/${number}` : 'https://wa.me/';
    const url = `${target}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  } catch (err) {
    logger.error('[whatsappShare] failed:', err);
  }
}

/** Plain message string (useful for copying or other share channels). */
export function buildShareMessage(shareData: ShareData): string {
  return generateShareMessage(shareData);
}
