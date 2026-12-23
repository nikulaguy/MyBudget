import type { ServerData } from '@/api';
import { activeOnly } from './budget';
import type { BudgetData, MonthlyBudget } from './types';

/** Lit un export JSON de l'app, ancien ou nouveau format. */
export function parseBackup(text: string): ServerData {
  let content;
  try {
    content = JSON.parse(text);
  } catch {
    throw new Error("Ce fichier n'est pas une sauvegarde MyBudget.");
  }
  const data = content?.data && content.metadata && content.timestamp ? content.data : content;
  if (!Array.isArray(data?.budgetReferences) || !Array.isArray(data.monthlyBudgets)) {
    throw new Error("Ce fichier n'est pas une sauvegarde MyBudget.");
  }
  return {
    ...data,
    budgetCategories: data.budgetCategories ?? [],
    monthlyBudgets: data.monthlyBudgets.map((budget: MonthlyBudget) => ({
      ...budget,
      expenses: budget.expenses ?? [],
    })),
  };
}

/** Budgets et dépenses visibles dans l'app, éléments supprimés exclus. */
export function countActive(data: Partial<BudgetData>) {
  return {
    budgets: activeOnly(data.budgetReferences ?? []).length,
    expenses: (data.monthlyBudgets ?? []).reduce(
      (sum, budget) => sum + activeOnly(budget.expenses ?? []).length,
      0,
    ),
  };
}
