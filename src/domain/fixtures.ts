import type { AppState, BudgetCategory, BudgetReference, Expense, MonthlyBudget } from './types';

/** Données fictives pour les tests. */
export const category = (over: Partial<BudgetCategory> = {}): BudgetCategory => ({
  id: 'cat_courant',
  name: 'Frais Fixes',
  type: 'courant',
  ...over,
});

export const reference = (over: Partial<BudgetReference> = {}): BudgetReference => ({
  id: 'b1',
  name: 'Courses',
  amount: 100,
  categoryId: 'cat_courant',
  ...over,
});

export const expense = (over: Partial<Expense> = {}): Expense => ({
  id: 'e1',
  budgetReferenceId: 'b1',
  description: 'Marché',
  amount: 10,
  date: '2026-01-15T00:00:00.000Z',
  userId: 'u1',
  userName: 'Test Un',
  isAddition: false,
  lastModified: 1,
  ...over,
});

export const monthly = (
  month: string,
  initialAmount: number,
  expenses: Expense[] = [],
  budgetReferenceId = 'b1',
): MonthlyBudget => ({
  id: `${budgetReferenceId}-${month}`,
  budgetReferenceId,
  month,
  initialAmount,
  currentAmount: expenses
    .filter((item) => !item.deletedAt)
    .reduce((sum, item) => sum + (item.isAddition ? item.amount : -item.amount), initialAmount),
  expenses,
});

export const appState = (over: Partial<AppState> = {}): AppState => ({
  user: null,
  budgetCategories: [category()],
  budgetReferences: [reference()],
  monthlyBudgets: [],
  currentMonth: '2026-01',
  currentView: 'home',
  isLoaded: true,
  ...over,
});
