import { balance, findCategory, findMonthlyBudget, referenceAmount, roundCents } from './budget';
import type { BudgetData, BudgetReference } from './types';

/**
 * Reste à dépenser jusqu'à la fin de l'année d'un budget mensuel ou annuel : le reste du mois
 * affiché, plus le montant des mois suivants, moins les dépenses déjà saisies sur ces mois.
 */
export function annualRemaining(
  data: BudgetData,
  reference: BudgetReference,
  month: string,
): number | undefined {
  const category = findCategory(data.budgetCategories, reference);
  const parent = data.budgetCategories.find((item) => item.id === category?.parentId);
  const type = category?.type ?? parent?.type;
  const amount = referenceAmount(data, reference);
  if ((type !== 'mensuel' && type !== 'annuel') || amount <= 0) return undefined;

  const [year, monthNumber] = month.split('-');
  const current = findMonthlyBudget(data.monthlyBudgets, reference.id, month);
  const laterImpact = data.monthlyBudgets
    .filter(
      (budget) =>
        budget.budgetReferenceId === reference.id &&
        budget.month > month &&
        budget.month.startsWith(year),
    )
    .reduce((sum, budget) => sum + balance(0, budget.expenses), 0);
  return roundCents(
    (current?.currentAmount ?? amount) + amount * (12 - Number(monthNumber)) + laterImpact,
  );
}
