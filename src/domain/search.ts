import { activeOnly, findCategory } from './budget';
import type { BudgetData, Expense, MonthlyBudget } from './types';

export interface ExpenseEntry {
  expense: Expense;
  budgetId: string;
  month: string;
}

const byDateDesc = (a: Expense, b: Expense) =>
  new Date(b.date).getTime() - new Date(a.date).getTime();

export const sortExpenses = (expenses: Expense[]) => [...expenses].sort(byDateDesc);

export const sortEntries = (entries: ExpenseEntry[]) =>
  [...entries].sort((a, b) => byDateDesc(a.expense, b.expense));

export function expensesOfMonth(monthlyBudgets: MonthlyBudget[], month: string): ExpenseEntry[] {
  return monthlyBudgets
    .filter((budget) => budget.month === month)
    .flatMap((budget) =>
      activeOnly(budget.expenses).map((expense) => ({
        expense,
        budgetId: budget.budgetReferenceId,
        month: budget.month,
      })),
    )
    .sort((a, b) => byDateDesc(a.expense, b.expense));
}

/** Cherche dans la description, le montant, l'auteur, la date affichée et les textes fournis. */
export function matchesExpense(expense: Expense, query: string, extraTexts: string[]): boolean {
  const text = query.trim().toLowerCase();
  if (!text) return true;
  return (
    expense.amount.toFixed(2).includes(text.replace(/,/g, '.')) ||
    [expense.description, expense.userName, ...extraTexts].some((value) =>
      (value ?? '').toLowerCase().includes(text),
    )
  );
}

export function filterEntries(
  data: BudgetData,
  entries: ExpenseEntry[],
  query: string,
  formatDate: (date: string) => string,
): ExpenseEntry[] {
  if (!query.trim()) return entries;
  const references = new Map(data.budgetReferences.map((item) => [item.id, item]));
  return entries.filter(({ expense, budgetId }) => {
    const reference = references.get(budgetId);
    const category = findCategory(data.budgetCategories, reference);
    return matchesExpense(expense, query, [
      reference?.name ?? '',
      category?.name ?? '',
      formatDate(expense.date),
    ]);
  });
}

export function totals(entries: ExpenseEntry[]) {
  let expenses = 0;
  let additions = 0;
  for (const { expense } of entries) {
    if (expense.isAddition) additions += expense.amount;
    else expenses += expense.amount;
  }
  return { expenses, additions };
}
