import { balance, findCategory, findMonthlyBudget, referenceAmount, roundCents } from './budget';
import { thisMonth } from './dates';
import type { BudgetData, BudgetReference } from './types';

/**
 * Reste à dépenser sur l'année d'un budget mensuel ou annuel. Il ne dépend pas du mois affiché :
 * reste du mois en cours (janvier pour une année à venir, décembre pour une année passée), plus le
 * montant des mois suivants, moins les dépenses déjà saisies sur ces mois.
 */
export function annualRemaining(
  data: BudgetData,
  reference: BudgetReference,
  displayedMonth: string,
): number | undefined {
  const category = findCategory(data.budgetCategories, reference);
  const parent = data.budgetCategories.find((item) => item.id === category?.parentId);
  const type = category?.type ?? parent?.type;
  const amount = referenceAmount(data, reference);
  if ((type !== 'mensuel' && type !== 'annuel') || amount <= 0) return undefined;

  const year = displayedMonth.slice(0, 4);
  const today = thisMonth();
  const start = today < year ? `${year}-01` : today > `${year}-12` ? `${year}-12` : today;
  const budgets = data.monthlyBudgets.filter(
    (budget) => budget.budgetReferenceId === reference.id && budget.month.startsWith(year),
  );
  const current = findMonthlyBudget(budgets, reference.id, start);
  const laterImpact = budgets
    .filter((budget) => budget.month > start)
    .reduce((sum, budget) => sum + balance(0, budget.expenses), 0);
  return roundCents(
    (current?.currentAmount ?? amount) + amount * (12 - Number(start.slice(5))) + laterImpact,
  );
}
