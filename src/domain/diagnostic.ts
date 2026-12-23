import {
  activeOnly,
  balance,
  carryoverInto,
  correctInitialAmount,
  findCategory,
  isActive,
  storedInitialAmount,
} from './budget';
import { dayOf, monthOf } from './dates';
import type { BudgetCategory, BudgetData, Expense } from './types';

export type Issue =
  | { type: 'orphan'; budgetId: string }
  | {
      type: 'misplaced-expense';
      expense: Expense;
      day: string;
      budgetMonth: string;
      budgetName: string;
    }
  | {
      type: 'initial-amount';
      budgetName: string;
      category?: BudgetCategory;
      current: number;
      expected: number;
      carryover: number;
    }
  | { type: 'balance'; budgetName: string; current: number; expected: number };

const isDifferent = (a: number, b: number) => Math.abs(a - b) > 0.01;

/** Écarts entre les budgets de référence, les reports et les dépenses d'un mois. */
export function diagnoseMonth(data: BudgetData, month: string): Issue[] {
  const issues: Issue[] = [];
  for (const budget of data.monthlyBudgets.filter((item) => item.month === month)) {
    const reference = data.budgetReferences.find((item) => item.id === budget.budgetReferenceId);
    if (!reference) {
      issues.push({ type: 'orphan', budgetId: budget.id });
      continue;
    }
    for (const expense of activeOnly(budget.expenses)) {
      if (expense.budgetMonth && monthOf(expense.date) !== expense.budgetMonth) {
        issues.push({
          type: 'misplaced-expense',
          expense,
          day: dayOf(expense.date),
          budgetMonth: expense.budgetMonth,
          budgetName: reference.name,
        });
      }
    }
    const initialAmount = storedInitialAmount(budget);
    // Un budget supprimé garde le montant de son dernier mois.
    if (isActive(reference)) {
      const expected = correctInitialAmount(data, reference, budget);
      if (isDifferent(initialAmount, expected)) {
        issues.push({
          type: 'initial-amount',
          budgetName: reference.name,
          category: findCategory(data.budgetCategories, reference),
          current: initialAmount,
          expected,
          carryover: carryoverInto(data, reference.id, month),
        });
      }
    }
    const expectedBalance = balance(initialAmount, budget.expenses);
    if (isDifferent(budget.currentAmount, expectedBalance)) {
      issues.push({
        type: 'balance',
        budgetName: reference.name,
        current: budget.currentAmount,
        expected: expectedBalance,
      });
    }
  }
  return issues;
}
