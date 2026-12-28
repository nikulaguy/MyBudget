import {
  activeOnly,
  findCategory,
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

/** Début du suivi. Les virements des dépenses saisies avant sont déjà faits. */
const TRACKING_START = Date.parse('2026-12-24T12:19:44Z');

/**
 * L'identifiant porte l'instant de saisie, dans cette app comme dans l'ancienne. La date de la
 * dépense, elle, est choisie librement, et `lastModified` change à chaque modification.
 */
const isTracked = (expense: Expense) =>
  Number(/^exp-(\d{13})-/.exec(expense.id)?.[1] ?? 0) >= TRACKING_START;

/** Écritures d'ajustement, sans mouvement d'argent. */
const isAdjustment = (expense: Expense) => /^\s*(raz\b|solde de départ)/i.test(expense.description);

export const isSavingsBudget = (
  reference?: Pick<BudgetReference, 'linkedBudgetType' | 'deletedAt'>,
) =>
  !reference?.deletedAt &&
  (reference?.linkedBudgetType === 'mensuel' || reference?.linkedBudgetType === 'annuel');

/** Part de la dépense qui reste à virer : son montant a pu augmenter après le virement. */
export const amountToTransfer = (expense: Expense) =>
  Math.max(0, roundCents(expense.amount - (expense.transferredAmount ?? 0)));

const sumToTransfer = (entries: ExpenseEntry[]) =>
  roundCents(entries.reduce((sum, { expense }) => sum + amountToTransfer(expense), 0));

/** Dépenses payées par ce livret depuis le début du suivi, jusqu'au mois donné. */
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
    .filter((budget) => sourceIds.has(budget.budgetReferenceId) && budget.month <= month)
    .flatMap((budget) =>
      activeOnly(budget.expenses)
        .filter(
          (expense) =>
            isTracked(expense) &&
            !expense.isAddition &&
            expense.amount > 0 &&
            !isAdjustment(expense),
        )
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
  const category = findCategory(data.budgetCategories, reference);
  const start = category?.allowCarryover ? category.carryoverFrom : undefined;
  const isBeforeStart = !!start && month < start;
  // Un mois antérieur au début choisi garde le report qu'il avait déjà reçu.
  const isCarried = isBeforeStart
    ? monthly?.baseAmount !== undefined
    : hasCarryover(data, reference.id, month) &&
      !!findMonthlyBudget(data.monthlyBudgets, reference.id, shiftMonth(month, -1));
  const firstCarried = start && !isBeforeStart ? shiftMonth(start, -1) : '';
  const before = isCarried
    ? sum(entries.filter((entry) => entry.month >= firstCarried && entry.month < month))
    : 0;
  const during = sum(entries.filter((entry) => entry.month === month));
  return {
    initialAmount: roundCents(initialAmount - before),
    currentAmount: roundCents(currentAmount - before - during),
    toTransfer: sumToTransfer(entries),
  };
}
