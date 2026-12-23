import { Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatAmount } from '@/domain/budget';
import type { BudgetCategory, Expense } from '@/domain/types';

export function BudgetBadge({
  name,
  category,
  className = '',
}: {
  name: string;
  category?: BudgetCategory;
  className?: string;
}) {
  const color = category?.color;
  return (
    <Badge
      variant="outline"
      className={`text-xs text-primary ${className}`}
      style={color ? { backgroundColor: `${color}15`, borderColor: color } : undefined}
    >
      {name}
    </Badge>
  );
}

export function AmountBadge({ expense, className = '' }: { expense: Expense; className?: string }) {
  return (
    <Badge
      variant={expense.isAddition ? 'default' : 'secondary'}
      className={`${expense.isAddition ? 'bg-green-700' : ''} ${className}`}
    >
      {expense.isAddition && '+'}
      {formatAmount(expense.amount)}
    </Badge>
  );
}

export function AdditionBadge({ children }: { children: string }) {
  return (
    <Badge variant="outline" className="ml-2 text-xs text-green-700 border-green-700">
      {children}
    </Badge>
  );
}

export function GroupedExpenseBadge({ expense }: { expense: Expense }) {
  if (!expense.isGrouped) return null;
  const isReimbursed = expense.groupedStatus === 'remboursee';
  return (
    <Badge
      variant={isReimbursed ? 'default' : 'secondary'}
      className={`gap-1 text-xs ${
        isReimbursed ? 'bg-green-700 hover:bg-green-800 text-white border-transparent' : ''
      }`}
    >
      <Users className="h-3 w-3" />
      Groupée
    </Badge>
  );
}
