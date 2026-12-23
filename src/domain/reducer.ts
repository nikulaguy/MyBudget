import {
  balance,
  createMonthlyBudget,
  expectedInitialAmount,
  findMonthlyBudget,
  isActive,
  propagateDelta,
  referenceAmount,
  roundCents,
} from './budget';
import { markReimbursementPaid } from './grouped';
import { shiftMonth } from './dates';
import type { AppState, BudgetCategory, BudgetReference, Expense, User } from './types';

export type Action =
  | { type: 'SET_USER'; payload: User | null }
  | { type: 'SET_VIEW'; payload: { view: AppState['currentView']; budgetId?: string } }
  | { type: 'NEXT_MONTH' }
  | { type: 'PREV_MONTH' }
  | { type: 'INITIALIZE_MONTHLY_BUDGETS'; payload: string }
  | { type: 'REPAIR_MONTH'; payload: string }
  | { type: 'ADD_EXPENSE'; payload: Expense }
  | {
      type: 'UPDATE_EXPENSE';
      payload: { expense: Expense; budgetReferenceId: string; month: string };
    }
  | {
      type: 'MOVE_EXPENSE';
      payload: { expense: Expense; fromBudgetId: string; toBudgetId: string; month: string };
    }
  | {
      type: 'DELETE_EXPENSES';
      payload: { expenseIds: string[]; budgetReferenceId: string; month: string };
    }
  | {
      type: 'MARK_PARTICIPANT_PAID';
      payload: {
        expenseId: string;
        budgetReferenceId: string;
        month: string;
        participantId: string;
      };
    }
  | {
      type: 'BATCH_ADD_BUDGET_DATA';
      payload: { categories: BudgetCategory[]; budgets: BudgetReference[] };
    }
  | { type: 'ADD_BUDGET_CATEGORY'; payload: BudgetCategory }
  | { type: 'UPDATE_BUDGET_CATEGORY'; payload: BudgetCategory }
  | { type: 'REMOVE_BUDGET_CATEGORY'; payload: string }
  | { type: 'ADD_BUDGET_REFERENCE'; payload: BudgetReference }
  | { type: 'UPDATE_BUDGET_REFERENCE'; payload: BudgetReference }
  | { type: 'DELETE_BUDGET_REFERENCE'; payload: string };

/** Horodate une modification. Toujours plus récent que la version remplacée, même si l'horloge recule. */
function touch<T extends { lastModified?: number }>(item: T, previous?: { lastModified?: number }) {
  return { ...item, lastModified: Math.max(Date.now(), (previous?.lastModified ?? 0) + 1) };
}

function markDeleted<T extends { lastModified?: number; deletedAt?: number }>(item: T): T {
  return item.deletedAt ? item : { ...touch(item, item), deletedAt: Date.now() };
}

function findExpenseIndex(expenses: Expense[], id: string): number {
  const active = expenses.findIndex((expense) => expense.id === id && isActive(expense));
  return active === -1 ? expenses.findIndex((expense) => expense.id === id) : active;
}

/** Remplace les dépenses d'un budget mensuel, recalcule son solde et répercute l'écart. */
function changeExpenses(
  state: AppState,
  referenceId: string,
  month: string,
  change: (expenses: Expense[]) => Expense[],
  createIfMissing = false,
): AppState {
  let monthlyBudgets = state.monthlyBudgets;
  let target = findMonthlyBudget(monthlyBudgets, referenceId, month);
  if (!target) {
    const reference = state.budgetReferences.find((item) => item.id === referenceId);
    if (!createIfMissing || !reference) return state;
    target = createMonthlyBudget(
      referenceId,
      month,
      expectedInitialAmount(state, reference, month),
    );
    monthlyBudgets = [...monthlyBudgets, target];
  }

  const expenses = change(target.expenses);
  if (expenses === target.expenses) return state;
  const initialAmount =
    target.initialAmount ?? roundCents(target.currentAmount - balance(0, target.expenses));
  const updated = {
    ...target,
    initialAmount,
    currentAmount: balance(initialAmount, expenses),
    expenses,
  };
  const delta = updated.currentAmount - target.currentAmount;
  const next = {
    ...state,
    monthlyBudgets: monthlyBudgets.map((budget) => (budget === target ? updated : budget)),
  };
  return { ...next, monthlyBudgets: propagateDelta(next, referenceId, month, delta) };
}

function putExpense(expenses: Expense[], expense: Expense): Expense[] {
  const index = findExpenseIndex(expenses, expense.id);
  if (index === -1) return [...expenses, touch(expense)];
  return expenses.map((item, position) => (position === index ? touch(expense, item) : item));
}

function deleteExpenses(expenses: Expense[], ids: string[]): Expense[] {
  const indexes = new Set(ids.map((id) => findExpenseIndex(expenses, id)));
  indexes.delete(-1);
  if (indexes.size === 0) return expenses;
  return expenses.map((item, position) => (indexes.has(position) ? markDeleted(item) : item));
}

/** Crée les budgets d'un mois qui n'en a aucun. */
function createMonth(
  state: AppState,
  month: string,
  initialAmount: (reference: BudgetReference) => number,
): AppState {
  if (state.monthlyBudgets.some((budget) => budget.month === month)) return state;
  const created = state.budgetReferences
    .filter(isActive)
    .map((reference) => createMonthlyBudget(reference.id, month, initialAmount(reference)));
  if (created.length === 0) return state;
  return { ...state, monthlyBudgets: [...state.monthlyBudgets, ...created] };
}

/** Crée le mois s'il est absent, sinon corrige les montants initiaux devenus faux. */
function initializeMonth(state: AppState, month: string): AppState {
  const created = createMonth(state, month, (reference) =>
    expectedInitialAmount(state, reference, month),
  );
  if (created !== state) return created;

  let next = state;
  for (const reference of state.budgetReferences.filter(isActive)) {
    const budget = findMonthlyBudget(next.monthlyBudgets, reference.id, month);
    if (!budget) continue;
    const initialAmount = expectedInitialAmount(next, reference, month);
    if (Math.abs((budget.initialAmount ?? reference.amount) - initialAmount) <= 0.01) continue;
    const updated = {
      ...budget,
      initialAmount,
      currentAmount: balance(initialAmount, budget.expenses),
    };
    next = {
      ...next,
      monthlyBudgets: next.monthlyBudgets.map((item) => (item === budget ? updated : item)),
    };
    next = {
      ...next,
      monthlyBudgets: propagateDelta(
        next,
        reference.id,
        month,
        updated.currentAmount - budget.currentAmount,
      ),
    };
  }
  return next;
}

/** Recalcule tout le mois et retire les budgets mensuels sans budget de référence. */
function repairMonth(state: AppState, month: string): AppState {
  const referenceIds = new Set(state.budgetReferences.map((reference) => reference.id));
  let next: AppState = {
    ...state,
    monthlyBudgets: state.monthlyBudgets.filter(
      (budget) => budget.month !== month || referenceIds.has(budget.budgetReferenceId),
    ),
  };
  for (const budget of next.monthlyBudgets.filter((item) => item.month === month)) {
    const initialAmount =
      budget.initialAmount ?? roundCents(budget.currentAmount - balance(0, budget.expenses));
    const currentAmount = balance(initialAmount, budget.expenses);
    if (Math.abs(currentAmount - budget.currentAmount) <= 0.01) continue;
    next = {
      ...next,
      monthlyBudgets: next.monthlyBudgets.map((item) =>
        item === budget ? { ...budget, initialAmount, currentAmount } : item,
      ),
    };
    next = {
      ...next,
      monthlyBudgets: propagateDelta(
        next,
        budget.budgetReferenceId,
        month,
        currentAmount - budget.currentAmount,
      ),
    };
  }
  return initializeMonth(next, month);
}

/** Identifiant de la catégorie et de toutes celles qu'elle contient. */
export function categoryTree(categories: BudgetCategory[], categoryId: string): Set<string> {
  const ids = new Set([categoryId]);
  let size = 0;
  while (size !== ids.size) {
    size = ids.size;
    for (const category of categories) {
      if (category.parentId && ids.has(category.parentId)) ids.add(category.id);
    }
  }
  return ids;
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_USER':
      return { ...state, user: action.payload };

    case 'SET_VIEW':
      return {
        ...state,
        currentView: action.payload.view,
        currentBudgetId: action.payload.budgetId,
      };

    case 'NEXT_MONTH': {
      const month = shiftMonth(state.currentMonth, 1);
      return createMonth({ ...state, currentMonth: month }, month, (reference) =>
        expectedInitialAmount(state, reference, month),
      );
    }

    case 'PREV_MONTH': {
      // Un mois passé absent est créé sans report.
      const month = shiftMonth(state.currentMonth, -1);
      return createMonth({ ...state, currentMonth: month }, month, (reference) =>
        referenceAmount(state, reference),
      );
    }

    case 'INITIALIZE_MONTHLY_BUDGETS':
      return initializeMonth(state, action.payload);

    case 'REPAIR_MONTH':
      return repairMonth(state, action.payload);

    case 'ADD_EXPENSE': {
      const month = action.payload.budgetMonth ?? state.currentMonth;
      const expense = { ...action.payload, budgetMonth: month };
      return changeExpenses(
        state,
        expense.budgetReferenceId,
        month,
        (expenses) => putExpense(expenses, expense),
        true,
      );
    }

    case 'UPDATE_EXPENSE': {
      const { expense, budgetReferenceId, month } = action.payload;
      return changeExpenses(state, budgetReferenceId, month, (expenses) =>
        findExpenseIndex(expenses, expense.id) === -1 ? expenses : putExpense(expenses, expense),
      );
    }

    case 'MOVE_EXPENSE': {
      const { expense, fromBudgetId, toBudgetId, month } = action.payload;
      const removed = changeExpenses(state, fromBudgetId, month, (expenses) =>
        deleteExpenses(expenses, [expense.id]),
      );
      if (removed === state) return state;
      return changeExpenses(
        removed,
        toBudgetId,
        month,
        (expenses) =>
          putExpense(expenses, { ...expense, budgetReferenceId: toBudgetId, budgetMonth: month }),
        true,
      );
    }

    case 'DELETE_EXPENSES': {
      const { expenseIds, budgetReferenceId, month } = action.payload;
      return changeExpenses(state, budgetReferenceId, month, (expenses) =>
        deleteExpenses(expenses, expenseIds),
      );
    }

    case 'MARK_PARTICIPANT_PAID': {
      const { expenseId, budgetReferenceId, month, participantId } = action.payload;
      return changeExpenses(state, budgetReferenceId, month, (expenses) => {
        const expense = expenses[findExpenseIndex(expenses, expenseId)];
        if (!expense?.isGrouped) return expenses;
        return putExpense(expenses, markReimbursementPaid(expense, participantId, Date.now()));
      });
    }

    case 'BATCH_ADD_BUDGET_DATA':
      return {
        ...state,
        budgetCategories: [
          ...state.budgetCategories,
          ...action.payload.categories.map((category) => touch(category)),
        ],
        budgetReferences: [
          ...state.budgetReferences,
          ...action.payload.budgets.map((budget) => touch(budget)),
        ],
      };

    case 'ADD_BUDGET_CATEGORY':
      return { ...state, budgetCategories: [...state.budgetCategories, touch(action.payload)] };

    case 'UPDATE_BUDGET_CATEGORY':
      return {
        ...state,
        budgetCategories: state.budgetCategories.map((category) =>
          category.id === action.payload.id ? touch(action.payload, category) : category,
        ),
      };

    case 'REMOVE_BUDGET_CATEGORY': {
      const ids = categoryTree(state.budgetCategories, action.payload);
      return {
        ...state,
        budgetCategories: state.budgetCategories.map((category) =>
          ids.has(category.id) ? markDeleted(category) : category,
        ),
        budgetReferences: state.budgetReferences.map((reference) =>
          ids.has(reference.categoryId) ? markDeleted(reference) : reference,
        ),
      };
    }

    case 'ADD_BUDGET_REFERENCE':
      return { ...state, budgetReferences: [...state.budgetReferences, touch(action.payload)] };

    case 'UPDATE_BUDGET_REFERENCE':
      return {
        ...state,
        budgetReferences: state.budgetReferences.map((reference) =>
          reference.id === action.payload.id ? touch(action.payload, reference) : reference,
        ),
      };

    case 'DELETE_BUDGET_REFERENCE':
      return {
        ...state,
        budgetReferences: state.budgetReferences.map((reference) =>
          reference.id === action.payload ? markDeleted(reference) : reference,
        ),
      };
  }
}
