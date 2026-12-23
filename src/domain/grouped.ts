import { roundCents } from './budget';
import type { Expense, Reimbursement } from './types';

export function groupedTotals(originalAmount: number, reimbursements: Reimbursement[]) {
  const paid = reimbursements
    .filter((item) => item.isPaid)
    .reduce((sum, item) => sum + item.amountDue, 0);
  const remaining = roundCents(originalAmount - paid);
  const allPaid = reimbursements.length > 0 && reimbursements.every((item) => item.isPaid);
  return {
    amount: remaining,
    remainingAmount: remaining,
    groupedStatus: allPaid ? ('remboursee' as const) : ('en_cours' as const),
  };
}

/** Part de chacun, la personne qui a payé comprise. */
export function splitEvenly(total: number, participants: number): number {
  return roundCents(total / (participants + 1));
}

export function markReimbursementPaid(expense: Expense, reimbursementId: string, now: number) {
  const reimbursements = (expense.reimbursements ?? []).map((item) =>
    item.id === reimbursementId ? { ...item, isPaid: true, paidAt: now, lastModified: now } : item,
  );
  const originalAmount = expense.originalAmount ?? expense.amount;
  return {
    ...expense,
    originalAmount,
    reimbursements,
    ...groupedTotals(originalAmount, reimbursements),
  };
}
