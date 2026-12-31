import type { BudgetCategory } from './types';

export interface CategoryGroup<T> {
  category: BudgetCategory;
  budgets: T[];
  subCategories: { category: BudgetCategory; budgets: T[] }[];
}

/** Catégories principales et leurs sous-catégories, sans celles qui n'ont aucun budget. */
export function groupByCategory<T>(
  categories: BudgetCategory[],
  budgetsOf: (categoryId: string) => T[],
): CategoryGroup<T>[] {
  return categories
    .filter((category) => !category.parentId)
    .map((category) => ({
      category,
      budgets: budgetsOf(category.id),
      subCategories: categories
        .filter((item) => item.parentId === category.id)
        .map((item) => ({ category: item, budgets: budgetsOf(item.id) }))
        .filter((group) => group.budgets.length > 0),
    }))
    .filter((group) => group.budgets.length > 0 || group.subCategories.length > 0);
}
