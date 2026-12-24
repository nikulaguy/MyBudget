import type { ReactNode } from 'react';
import { Calendar, User } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { Card, CardContent } from '@/components/ui/card';
import { findCategory, formatAmount } from '@/domain/budget';
import { formatDate, formatDayMonth } from '@/domain/dates';
import { totals, type ExpenseEntry } from '@/domain/search';
import { AdditionBadge, AmountBadge, BudgetBadge } from './badges';

/** Dépense avec son budget, dans la page Dépenses et la recherche. */
export function ExpenseCard({
  entry: { expense, budgetId },
  className = '',
  descriptionClassName = '',
  onClick,
  children,
  footer,
}: {
  entry: ExpenseEntry;
  className?: string;
  descriptionClassName?: string;
  onClick?: () => void;
  children?: ReactNode;
  /** Pied de carte, sous le contenu. */
  footer?: ReactNode;
}) {
  const { state } = useApp();
  const reference = state.budgetReferences.find((item) => item.id === budgetId);
  const category = findCategory(state.budgetCategories, reference);

  return (
    <Card
      className={`hover:shadow-md transition-shadow ${footer ? 'gap-0' : ''} ${className}`}
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 space-y-2 min-w-0">
            <div className="flex items-start gap-2 flex-wrap">
              <p className={`flex-1 min-w-0 break-words ${descriptionClassName}`}>
                {expense.description}
                {expense.isAddition && <AdditionBadge>Ajout</AdditionBadge>}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {reference && (
                <BudgetBadge name={reference.name} category={category} className="shrink-0" />
              )}
              <AmountBadge expense={expense} />
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <div className="flex items-center space-x-1">
                <Calendar className="h-3 w-3" />
                <span className="hidden sm:inline">{formatDate(expense.date)}</span>
                <span className="sm:hidden">{formatDayMonth(expense.date)}</span>
              </div>
              <div className="flex items-center space-x-1">
                <User className="h-3 w-3" />
                <span>{expense.userName}</span>
              </div>
            </div>
          </div>
          {children}
        </div>
      </CardContent>
      {footer}
    </Card>
  );
}

export function ExpenseTotals({ entries }: { entries: ExpenseEntry[] }) {
  const { expenses, additions } = totals(entries);
  return (
    <div className="grid grid-cols-2 gap-3">
      <Card>
        <CardContent className="p-4">
          <p className="text-sm text-muted-foreground mb-1">Dépenses</p>
          <p className="text-xl sm:text-2xl text-red-600">{formatAmount(expenses)}</p>
        </CardContent>
      </Card>
      {additions > 0 && (
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground mb-1">Ajouts</p>
            <p className="text-xl sm:text-2xl text-green-700">+{formatAmount(additions)}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
