import {
  activeOnly,
  findMonthlyBudget,
  hasCarryover,
  referenceAmount,
  referenceType,
  roundCents,
} from './budget';
import { shiftMonth } from './dates';
import { sortEntries, type ExpenseEntry } from './search';
import type { BudgetData, BudgetReference, Expense } from './types';

/**
 * Virements des livrets vers le compte commun.
 *
 * Un budget lié aux frais mensuels ou annuels représente un livret. Une dépense de ces catégories
 * n'est écrite qu'une fois, dans son budget. Elle est déduite du livret par calcul, donc jamais
 * comptée deux fois.
 */

/** Premier mois suivi. Les mois d'avant sont déjà soldés dans les budgets. */
export const FIRST_TRACKED_MONTH = '2027-01';

/** Écritures d'ajustement, sans mouvement d'argent. */
const isAdjustment = (expense: Expense) => /^\s*(raz\b|solde de départ)/i.test(expense.description);

export const isSavingsBudget = (reference?: BudgetReference) =>
  !reference?.deletedAt &&
  (reference?.linkedBudgetType === 'mensuel' || reference?.linkedBudgetType === 'annuel');

/** Part de la dépense qui reste à virer : son montant a pu augmenter après le virement. */
export const amountToTransfer = (expense: Expense) =>
  Math.max(0, roundCents(expense.amount - (expense.transferredAmount ?? 0)));

const sumToTransfer = (entries: ExpenseEntry[]) =>
  roundCents(entries.reduce((sum, { expense }) => sum + amountToTransfer(expense), 0));

/** Dépenses payées par ce livret, du premier mois suivi au mois donné. */
export function savingsExpenses(
  data: BudgetData,
  savings: BudgetReference,
  month: string,
): ExpenseEntry[] {
  if (!isSavingsBudget(savings)) return [];
  const sourceIds = new Set(
    data.budgetReferences
      .filter(
        (item) =>
          !item.linkedBudgetType &&
          referenceType(data.budgetCategories, item) === savings.linkedBudgetType,
      )
      .map((item) => item.id),
  );
  return data.monthlyBudgets
    .filter(
      (budget) =>
        sourceIds.has(budget.budgetReferenceId) &&
        budget.month >= FIRST_TRACKED_MONTH &&
        budget.month <= month,
    )
    .flatMap((budget) =>
      activeOnly(budget.expenses)
        .filter((expense) => !expense.isAddition && expense.amount > 0 && !isAdjustment(expense))
        .map((expense) => ({ expense, budgetId: budget.budgetReferenceId, month: budget.month })),
    );
}

/** Dépenses payées par ce livret, les plus récentes d'abord, et total encore à virer. */
export function transferList(data: BudgetData, savings: BudgetReference, month: string) {
  const all = savingsExpenses(data, savings, month);
  return { entries: sortEntries(all), total: sumToTransfer(all) };
}

export interface DisplayedAmounts {
  initialAmount: number;
  currentAmount: number;
  /** Total à virer vers le compte commun. Absent si le budget n'est pas un livret. */
  toTransfer?: number;
}

/** Montants affichés d'un budget. Un livret est diminué des dépenses qu'il paie. */
export function displayedAmounts(
  data: BudgetData,
  reference: BudgetReference,
  month: string,
): DisplayedAmounts {
  const monthly = findMonthlyBudget(data.monthlyBudgets, reference.id, month);
  const amount = referenceAmount(data, reference);
  const initialAmount = monthly?.initialAmount ?? amount;
  const currentAmount = monthly?.currentAmount ?? amount;
  if (!isSavingsBudget(reference)) return { initialAmount, currentAmount };

  const entries = savingsExpenses(data, reference, month);
  const sum = (items: ExpenseEntry[]) =>
    items.reduce((total, { expense }) => total + expense.amount, 0);
  // Le solde enregistré ignore ces dépenses : celles des mois précédents pèsent sur le report.
  const isCarried =
    hasCarryover(data, reference.id) &&
    !!findMonthlyBudget(data.monthlyBudgets, reference.id, shiftMonth(month, -1));
  const before = isCarried ? sum(entries.filter((entry) => entry.month < month)) : 0;
  const during = sum(entries.filter((entry) => entry.month === month));
  return {
    initialAmount: roundCents(initialAmount - before),
    currentAmount: roundCents(currentAmount - before - during),
    toTransfer: sumToTransfer(entries),
  };
}
