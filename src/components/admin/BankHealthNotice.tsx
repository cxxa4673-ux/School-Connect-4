/**
 * "Bank khali kyun dikh raha hai?" — the answer, in the empty state itself.
 *
 * WHY THIS EXISTS (live report, 2026-10):
 *   The owner deleted the Gmail that held platform-admin access, signed up
 *   again with the same address, got admin access back — and 📚 Question Bank
 *   and 🧪 Test Composer were empty. The screen said only "Is filter mein abhi
 *   questions nahi hain", which is the same sentence it shows for a typo in a
 *   filter. There was no way to tell apart:
 *     (a) the table really has 0 rows (the deleted account took its uploads
 *         with it — the bug fixed in server.ts' delete-account handover),
 *     (b) every row is WITHDRAWN (soft-deleted) and therefore hidden,
 *     (c) the filters / "My uploads" are hiding live rows,
 *     (d) the read failed.
 *
 *   `/api/platform-content/bank-health` answers with raw table counts (rows
 *   this admin does not own included), and this notice turns them into the
 *   one sentence the admin actually needs — plus a Restore button when the
 *   rows are merely withdrawn.
 */
import React from 'react';
import { AlertCircle, Database, Info, RotateCcw, UserX } from 'lucide-react';
import { Button } from '../ui/Button';
import type { QuestionBankHealth } from '../../services/platformContentService';

export interface BankHealthNoticeProps {
  health: QuestionBankHealth | null;
  /** Filters currently narrowing the list (0 = nothing is being hidden by you). */
  activeFilters: number;
  onlyMine: boolean;
  onRestore?: () => void;
  restoring?: boolean;
}

/**
 * Standalone strip: content left behind by an account that no longer exists.
 * Shown ABOVE the list (not only in the empty state), because inherited rows
 * are visible but behave as if a stranger owned them until they are adopted.
 */
export const OrphanContentNotice: React.FC<{
  health: QuestionBankHealth | null;
  onReclaim: () => void;
  reclaiming?: boolean;
}> = ({ health, onReclaim, reclaiming }) => {
  if (!health || health.orphaned <= 0) return null;
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 flex items-start gap-2 flex-wrap">
      <UserX className="w-4 h-4 text-amber-300 flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-[220px]">
        <p className="text-xs font-bold text-amber-200">
          {health.orphaned} questions ka author account ab maujood nahi hai.
        </p>
        <p className="text-[11px] text-amber-100/80 mt-0.5 leading-relaxed">
          Ye content delete hue admin account(s) ({health.orphanAuthors}) ka hai. Platform ke naam par le lein — phir har
          admin inhe bina "dusre admin ka hai" wale confirmation ke edit/withdraw kar sakega.
        </p>
      </div>
      <Button variant="secondary" size="sm" onClick={onReclaim} disabled={reclaiming} className="inline-flex items-center gap-1.5">
        <UserX className="w-3.5 h-3.5" />
        {reclaiming ? 'Transfer ho raha…' : 'Platform ke naam karein'}
      </Button>
    </div>
  );
};

export const BankHealthNotice: React.FC<BankHealthNoticeProps> = ({
  health,
  activeFilters,
  onlyMine,
  onRestore,
  restoring,
}) => {
  if (!health) {
    return (
      <p className="text-xs text-slate-500 mt-1">
        {activeFilters > 0
          ? 'Filters thode dheele karein ya Clear dabayein — dropdown me sirf wahi values aati hain jo bank me hain.'
          : 'Bulk Import se shuruaat karein — ek baar me 50-100 questions aa sakte hain.'}
      </p>
    );
  }

  // (b) Nothing live, but the rows are still there — withdrawn, not deleted.
  if (health.live === 0 && health.withdrawn > 0) {
    return (
      <div className="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-left">
        <p className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5" /> Bank khali nahi hai — sab {health.withdrawn} questions withdrawn hain.
        </p>
        <p className="text-[11px] text-amber-100/80 mt-1 leading-relaxed">
          Withdraw sirf chhupata hai, delete nahi karta. Ek click me sab wapas aa sakte hain.
        </p>
        {onRestore && (
          <Button variant="secondary" size="sm" onClick={onRestore} disabled={restoring} className="mt-2 inline-flex items-center gap-1.5">
            <RotateCcw className={`w-3.5 h-3.5 ${restoring ? 'animate-spin' : ''}`} />
            {restoring ? 'Restore ho raha…' : `${health.withdrawn} questions restore karein`}
          </Button>
        )}
      </div>
    );
  }

  // (a) The table is genuinely empty.
  if (health.total === 0) {
    return (
      <div className="mt-2 rounded-xl border border-slate-700 bg-slate-950/60 p-3 text-left">
        <p className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
          <Database className="w-3.5 h-3.5 text-indigo-400" /> Database me 0 questions hain — ye filter ka issue nahi hai.
        </p>
        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
          Bulk Import ya Single Add se bank bharna shuru karein. Bank platform-wide hai: jo bhi yahan add hoga wo har admin
          ko dikhega, chahe wo kisi bhi Gmail se login kare.
        </p>
        <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
          Note: pehle account delete karne par us account ke upload kiye questions bhi delete ho jate the. Ab aisa nahi hota —
          platform content account ke saath nahi jata, platform ke paas transfer ho jata hai.
        </p>
      </div>
    );
  }

  // (c) Live rows exist; something on this screen is hiding them.
  return (
    <div className="mt-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-left">
      <p className="text-xs font-bold text-indigo-200 flex items-center gap-1.5">
        <Info className="w-3.5 h-3.5" /> Bank me {health.live} questions hain — filters inhe chhupa rahe hain.
      </p>
      <p className="text-[11px] text-indigo-100/80 mt-1 leading-relaxed">
        {onlyMine
          ? `"My uploads" on hai aur is account ke ${health.mine} uploads hain. "All" pe jayein — purane admin ke ${health.platformOwned + health.others} questions bhi aapke manage karne ke liye hain.`
          : 'Filters Clear karein — dropdown me sirf wahi values hoti hain jo bank me hain, lekin do filters ka combination khali ho sakta hai.'}
        {health.withdrawn > 0 ? ` (${health.withdrawn} withdrawn bhi hain.)` : ''}
      </p>
    </div>
  );
};
