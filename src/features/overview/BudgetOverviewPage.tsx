import { List } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { leaveForDetail, PageTitle, usePageEntry } from '@/app/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  activeOnly,
  findMonthlyBudget,
  formatAmount,
  referenceAmount,
  roundCents,
} from '@/domain/budget';
import { BUDGET_TYPES, TYPE_LABELS } from '@/domain/labels';
import { categoryTree } from '@/domain/reducer';
import { expensesOfMonth } from '@/domain/search';
import { displayedAmounts, savingsMovements } from '@/domain/transfers';
import { BudgetGauge } from './BudgetGauge';

export function BudgetOverviewPage() {
  const { state, dispatch } = useApp();
  usePageEntry("Vue d'ensemble");

  const categories = activeOnly(state.budgetCategories);

  const groupOf = (id: string, label: string, categoryIds: Set<string>) => {
    const budgets = activeOnly(state.budgetReferences)
      .filter((reference) => categoryIds.has(reference.categoryId))
      .map((reference) => {
        const monthly = findMonthlyBudget(state.monthlyBudgets, reference.id, state.currentMonth);
        const amount = referenceAmount(state, reference);
        return {
          reference,
          amount,
          ...displayedAmounts(state, reference, state.currentMonth),
          hasExpenses:
            activeOnly(monthly?.expenses ?? []).length > 0 ||
            savingsMovements(state, reference, state.currentMonth).length > 0,
        };
      });
    return {
      id,
      label,
      budgets,
      total: roundCents(budgets.reduce((sum, budget) => sum + budget.amount, 0)),
      remaining: roundCents(budgets.reduce((sum, budget) => sum + budget.currentAmount, 0)),
    };
  };

  const groups = [
    ...BUDGET_TYPES.map((type) =>
      groupOf(
        type,
        TYPE_LABELS[type],
        new Set(categories.filter((item) => item.type === type).map((item) => item.id)),
      ),
    ),
    // Une catégorie principale créée dans l'app n'a pas de type : elle est affichée sous son nom.
    ...categories
      .filter((category) => !category.type && !category.parentId)
      .map((category) => {
        const ids = categoryTree(categories, category.id);
        const untyped = categories.filter((item) => ids.has(item.id) && !item.type);
        return groupOf(category.id, category.name, new Set(untyped.map((item) => item.id)));
      }),
  ].filter((group) => group.budgets.length > 0);

  const showExpenses = (budgetId: string, buttonId: string) => {
    leaveForDetail(buttonId);
    dispatch({ type: 'SET_VIEW', payload: { view: 'expense-list', budgetId } });
  };

  return (
    <div className="min-h-screen bg-page-background pb-6">
      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-full">
        <div className="space-y-3 sm:space-y-4">
          <PageTitle>Vue d'ensemble</PageTitle>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {groups.map(({ id, label, total, remaining }) => (
            <Card key={id}>
              <CardContent className="p-4">
                <p className="text-sm mb-2 capitalize">{label}</p>
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-muted-foreground">Total:</span>
                    <span className="text-sm">{formatAmount(total)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-muted-foreground">Restant:</span>
                    <span
                      className={`text-sm ${remaining >= 0 ? 'text-green-700' : 'text-red-600'}`}
                    >
                      {formatAmount(remaining)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <List className="h-4 w-4" />
                <span>Dépenses</span>
              </div>
              <p className="text-xl sm:text-2xl">
                {expensesOfMonth(state.monthlyBudgets, state.currentMonth).length}
              </p>
            </CardContent>
          </Card>
        </div>

        {groups.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">Aucun budget de référence n'a été créé.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6 sm:space-y-8">
            {groups.map(({ id, label, budgets }) => (
              <div key={id} className="space-y-3 sm:space-y-4">
                <div className="flex items-center gap-2">
                  <h2 className="text-xl sm:text-2xl capitalize">{label}</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {budgets.map(({ reference, currentAmount, initialAmount, hasExpenses }) => {
                    const buttonId = `overview-of-${reference.id}`;
                    return (
                      <Card key={reference.id} className="hover:shadow-lg transition-shadow">
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <h3 className="text-sm flex-1 line-clamp-1">{reference.name}</h3>
                            {hasExpenses && (
                              <Button
                                id={buttonId}
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 shrink-0"
                                onClick={() => showExpenses(reference.id, buttonId)}
                                aria-label={`Voir les dépenses de ${reference.name}`}
                              >
                                <List className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                          <BudgetGauge
                            name={reference.name}
                            current={currentAmount}
                            total={initialAmount}
                          />
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
