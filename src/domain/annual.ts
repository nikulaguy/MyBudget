import { activeOnly, expenseImpact, findCategory, referenceAmount, roundCents } from './budget';
import type { BudgetData, BudgetReference, Expense } from './types';

/** Écritures qui ajustent un solde : ni une dépense ni un remboursement. */
const isAdjustment = (expense: Expense) =>
  /^\s*(raz|solde de départ)(?![\p{L}\d])/iu.test(expense.description);

export interface AnnualAmounts {
  total: number;
  remaining: number;
}

/**
 * Reste à dépenser sur l'année civile d'un budget mensuel ou annuel : douze fois son montant, moins
 * ses dépenses nettes des remboursements. Le solde reporté d'une année à l'autre n'y entre pas.
 */
export function annualAmounts(
  data: BudgetData,
  reference: BudgetReference,
  month: string,
): AnnualAmounts | undefined {
  const category = findCategory(data.budgetCategories, reference);
  const parent = data.budgetCategories.find((item) => item.id === category?.parentId);
  const type = category?.type ?? parent?.type;
  const amount = referenceAmount(data, reference);
  if ((type !== 'mensuel' && type !== 'annuel') || amount <= 0) return undefined;

  const year = month.slice(0, 4);
  const total = roundCents(amount * 12);
  const impact = data.monthlyBudgets
    .filter((budget) => budget.budgetReferenceId === reference.id && budget.month.startsWith(year))
    .flatMap((budget) => activeOnly(budget.expenses))
    .filter((expense) => !isAdjustment(expense))
    .reduce((sum, expense) => sum + expenseImpact(expense), 0);
  return { total, remaining: roundCents(total + impact) };
}
