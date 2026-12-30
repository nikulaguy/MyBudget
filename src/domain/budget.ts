import { monthOf, shiftMonth, thisMonth } from './dates';
import type {
  BudgetCategory,
  BudgetData,
  BudgetReference,
  BudgetType,
  Expense,
  MonthlyBudget,
} from './types';

export const isActive = (item: { deletedAt?: number }) => !item.deletedAt;

export const activeOnly = <T extends { deletedAt?: number }>(items: T[]) => items.filter(isActive);

/** Arrondi au centime, sans zéro négatif. */
export const roundCents = (amount: number) => Math.round(amount * 100) / 100 + 0;

export const formatAmount = (amount: number) => `${roundCents(amount).toFixed(2)}€`;

export const expenseImpact = (expense: Expense) =>
  expense.isAddition ? expense.amount : -expense.amount;

export function balance(initialAmount: number, expenses: Expense[]): number {
  return roundCents(
    activeOnly(expenses).reduce((sum, expense) => sum + expenseImpact(expense), initialAmount),
  );
}

/** Somme des budgets actifs d'une poche, hors le budget lié lui même. */
export function linkedAmount(
  data: Pick<BudgetData, 'budgetCategories' | 'budgetReferences'>,
  type: BudgetType,
  excludeId?: string,
): number {
  const categoryIds = new Set(
    activeOnly(data.budgetCategories)
      .filter((category) => category.type === type)
      .map((category) => category.id),
  );
  return roundCents(
    activeOnly(data.budgetReferences)
      .filter((reference) => reference.id !== excludeId && categoryIds.has(reference.categoryId))
      .reduce((sum, reference) => sum + reference.amount, 0),
  );
}

/** Montant mensuel d'un budget, hors report. */
export function referenceAmount(
  data: Pick<BudgetData, 'budgetCategories' | 'budgetReferences'>,
  reference: BudgetReference,
): number {
  return reference.linkedBudgetType
    ? linkedAmount(data, reference.linkedBudgetType, reference.id)
    : reference.amount;
}

export function findCategory(
  categories: BudgetCategory[],
  reference?: BudgetReference,
): BudgetCategory | undefined {
  return reference && categories.find((category) => category.id === reference.categoryId);
}

/** Type de la catégorie d'un budget, à défaut celui de la catégorie qui la contient. */
export function referenceType(
  categories: BudgetCategory[],
  reference?: BudgetReference,
): BudgetType | undefined {
  const category = findCategory(categories, reference);
  return category?.type ?? categories.find((item) => item.id === category?.parentId)?.type;
}

/** Vrai si les budgets de la catégorie reçoivent, ce mois là, le reste du mois précédent. */
export const receivesCarryover = (category: BudgetCategory | undefined, month: string): boolean =>
  !!category?.allowCarryover && month >= (category.carryoverFrom ?? '');

export function hasCarryover(
  data: Pick<BudgetData, 'budgetCategories' | 'budgetReferences'>,
  referenceId: string,
  month: string,
): boolean {
  const reference = data.budgetReferences.find((item) => item.id === referenceId);
  return receivesCarryover(findCategory(data.budgetCategories, reference), month);
}

export function findMonthlyBudget(
  monthlyBudgets: MonthlyBudget[],
  referenceId: string,
  month: string,
): MonthlyBudget | undefined {
  return monthlyBudgets.find(
    (budget) => budget.budgetReferenceId === referenceId && budget.month === month,
  );
}

/** Report attendu depuis le mois précédent. Zéro si le report est inactif ou le mois absent. */
export function carryoverInto(data: BudgetData, referenceId: string, month: string): number {
  if (!hasCarryover(data, referenceId, month)) return 0;
  const previous = findMonthlyBudget(data.monthlyBudgets, referenceId, shiftMonth(month, -1));
  return previous?.currentAmount ?? 0;
}

export function expectedInitialAmount(
  data: BudgetData,
  reference: BudgetReference,
  month: string,
): number {
  return roundCents(referenceAmount(data, reference) + carryoverInto(data, reference.id, month));
}

export const storedInitialAmount = (budget: MonthlyBudget) =>
  budget.initialAmount ?? roundCents(budget.currentAmount - balance(0, budget.expenses));

/** Montant mensuel à mémoriser, si le mois reçoit le report d'un mois existant. */
export function trackedBase(
  data: BudgetData,
  reference: BudgetReference,
  month: string,
): Pick<MonthlyBudget, 'baseAmount'> {
  const isLinkedToPrevious =
    hasCarryover(data, reference.id, month) &&
    !!findMonthlyBudget(data.monthlyBudgets, reference.id, shiftMonth(month, -1));
  return isLinkedToPrevious ? { baseAmount: referenceAmount(data, reference) } : {};
}

/**
 * Montant initial correct d'un mois existant.
 *
 * Un mois à venir suit toujours le montant actuel du budget. Le mois en cours et les mois passés
 * gardent celui qu'ils avaient : seul un report périmé y est corrigé, si leur montant est connu.
 */
export function correctInitialAmount(
  data: BudgetData,
  reference: BudgetReference,
  budget: MonthlyBudget,
): number {
  const initialAmount = storedInitialAmount(budget);
  const { month, baseAmount } = budget;
  const current = expectedInitialAmount(data, reference, month);
  if (Math.abs(initialAmount - current) <= 0.01) return initialAmount;
  if (month > thisMonth()) return current;
  if (baseAmount === undefined) return initialAmount;
  // Choisir le premier mois du report ne réécrit pas les mois qui le précèdent.
  const category = findCategory(data.budgetCategories, reference);
  if (category?.allowCarryover && !receivesCarryover(category, month)) return initialAmount;
  const expected = roundCents(baseAmount + carryoverInto(data, reference.id, month));
  return Math.abs(initialAmount - expected) <= 0.01 ? initialAmount : expected;
}

export function createMonthlyBudget(
  referenceId: string,
  month: string,
  initialAmount: number,
): MonthlyBudget {
  return {
    id: `${referenceId}-${month}`,
    budgetReferenceId: referenceId,
    month,
    initialAmount,
    currentAmount: initialAmount,
    expenses: [],
  };
}

/** Répercute un écart de solde sur les mois suivants, jusqu'au premier mois absent ou sans report. */
export function propagateDelta(
  data: BudgetData,
  referenceId: string,
  fromMonth: string,
  delta: number,
): MonthlyBudget[] {
  if (roundCents(delta) === 0) return data.monthlyBudgets;
  const months = new Set<string>();
  let month = shiftMonth(fromMonth, 1);
  while (
    hasCarryover(data, referenceId, month) &&
    findMonthlyBudget(data.monthlyBudgets, referenceId, month)
  ) {
    months.add(month);
    month = shiftMonth(month, 1);
  }
  if (months.size === 0) return data.monthlyBudgets;
  return data.monthlyBudgets.map((budget) =>
    budget.budgetReferenceId === referenceId && months.has(budget.month)
      ? {
          ...budget,
          initialAmount: roundCents(
            (budget.initialAmount ?? budget.currentAmount - balance(0, budget.expenses)) + delta,
          ),
          currentAmount: roundCents(budget.currentAmount + delta),
        }
      : budget,
  );
}

/** Montant saisi, avant déduction des remboursements. */
export const enteredAmount = (expense: Expense) =>
  (expense.isGrouped && expense.originalAmount) || expense.amount;

/**
 * Dépenses de même montant dans les mois donnés et ceux qui les précèdent, les plus récentes d'abord.
 * Une dépense compte pour le mois de son budget et pour celui de sa date, qui peuvent différer.
 */
export function findDuplicates(
  monthlyBudgets: MonthlyBudget[],
  amount: number,
  months: string[],
): Expense[] {
  const compared = new Set(months.flatMap((month) => [month, shiftMonth(month, -1)]));
  return monthlyBudgets
    .flatMap((budget) =>
      activeOnly(budget.expenses).filter(
        (expense) =>
          enteredAmount(expense) === amount &&
          (compared.has(budget.month) || compared.has(monthOf(expense.date))),
      ),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Budgets actifs, les plus utilisés d'abord, puis par nom. */
export function sortByUsage(data: BudgetData): BudgetReference[] {
  const usage = new Map<string, number>();
  for (const budget of data.monthlyBudgets) {
    const count = activeOnly(budget.expenses).length;
    usage.set(budget.budgetReferenceId, (usage.get(budget.budgetReferenceId) ?? 0) + count);
  }
  return activeOnly(data.budgetReferences).sort(
    (a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0) || a.name.localeCompare(b.name, 'fr'),
  );
}

export function sortByName(references: BudgetReference[]): BudgetReference[] {
  return activeOnly(references).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

export function createId(prefix: 'exp' | 'cat' | 'budget' | 'reimb'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}
