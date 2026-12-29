import { CornerDownRight } from 'lucide-react';
import type { BudgetCategory, BudgetReference } from '@/domain/types';
import { BudgetCard } from './BudgetCard';

export interface BudgetEntry {
  reference: BudgetReference;
  currentAmount: number;
  /** Absent hors frais mensuels et annuels. */
  annualRemaining?: number;
  /** Absent hors livrets. */
  toTransfer?: number;
  /** Absent hors livrets. */
  toDeposit?: number;
}

export interface CategoryGroup {
  category: BudgetCategory;
  budgets: BudgetEntry[];
  subCategories: { category: BudgetCategory; budgets: BudgetEntry[] }[];
}

const GRID = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4';

export function BudgetCategoryBlock({ category, budgets, subCategories }: CategoryGroup) {
  return (
    <div className="space-y-3 sm:space-y-4">
      <h2 className="text-xl sm:text-2xl capitalize px-1 font-semibold">{category.name}</h2>

      {budgets.length > 0 && (
        <div className={GRID}>
          {budgets.map((entry) => (
            <BudgetCard key={entry.reference.id} entry={entry} as="h3" />
          ))}
        </div>
      )}

      {subCategories.map((group) => (
        <div key={group.category.id} className="space-y-3 ml-4 sm:ml-6">
          <div className="flex items-center gap-2 px-1">
            <CornerDownRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            <h3 className="text-lg sm:text-xl capitalize font-medium text-muted-foreground">
              {group.category.name}
            </h3>
          </div>
          <div className={GRID}>
            {group.budgets.map((entry) => (
              <BudgetCard key={entry.reference.id} entry={entry} as="h4" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
