import { Calendar, Coins, Receipt, User } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { PageTitle, usePageEntry } from '@/app/navigation';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { activeOnly, findCategory, formatAmount, roundCents } from '@/domain/budget';
import { formatDateLong } from '@/domain/dates';
import { BudgetBadge } from '@/features/expenses/badges';
import { plural } from '@/features/expenses/SearchField';

export function PendingDebtsPage() {
  const { state, dispatch } = useApp();
  usePageEntry('Dettes');

  const debts = state.monthlyBudgets
    .flatMap((budget) => {
      const reference = state.budgetReferences.find((item) => item.id === budget.budgetReferenceId);
      return activeOnly(budget.expenses)
        .filter((expense) => expense.isGrouped)
        .flatMap((expense) =>
          (expense.reimbursements ?? [])
            .filter((reimbursement) => !reimbursement.isPaid)
            .map((reimbursement) => ({
              expense,
              reimbursement,
              id: `debt-${budget.id}-${expense.id}-${reimbursement.id}`,
              month: budget.month,
              budgetId: budget.budgetReferenceId,
              budgetName: reference?.name ?? 'Budget inconnu',
              category: findCategory(state.budgetCategories, reference),
            })),
        );
    })
    .sort((a, b) => new Date(b.expense.date).getTime() - new Date(a.expense.date).getTime());

  const total = roundCents(debts.reduce((sum, debt) => sum + debt.reimbursement.amountDue, 0));

  return (
    <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-6">
      <div className="space-y-2">
        <PageTitle className="text-2xl sm:text-3xl">Dettes en attente</PageTitle>
        <p className="text-muted-foreground">Suivez les remboursements de vos dépenses groupées</p>
      </div>

      {debts.length > 0 && (
        <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Total à recevoir</p>
                <p className="text-3xl font-bold text-orange-700">{formatAmount(total)}</p>
              </div>
              <Coins className="h-12 w-12 text-orange-600/50" />
            </div>
            <p className="text-sm text-muted-foreground mt-3" role="status">
              {debts.length} remboursement{plural(debts.length)} en attente
            </p>
          </CardContent>
        </Card>
      )}

      {debts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Coins className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
            <p className="text-muted-foreground">
              Aucune dette en attente. Tous vos remboursements sont à jour !
            </p>
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {debts.map(({ id, expense, reimbursement, month, budgetId, budgetName, category }) => (
            <li key={id}>
              <Card className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id={id}
                      checked={false}
                      aria-describedby={`${id}-expense`}
                      onCheckedChange={() =>
                        dispatch({
                          type: 'MARK_PARTICIPANT_PAID',
                          payload: {
                            expenseId: expense.id,
                            month,
                            budgetReferenceId: budgetId,
                            participantId: reimbursement.id,
                          },
                        })
                      }
                      className="mt-1"
                    />
                    <div className="flex-1 space-y-2 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <label
                          htmlFor={id}
                          className="font-medium cursor-pointer hover:underline min-w-0 break-words"
                        >
                          {reimbursement.debtorUserName}
                        </label>
                        <Badge variant="secondary" className="text-base font-semibold shrink-0">
                          {formatAmount(reimbursement.amountDue)}
                        </Badge>
                      </div>
                      <p id={`${id}-expense`} className="text-sm text-muted-foreground break-words">
                        {expense.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          <span>{formatDateLong(expense.date)}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          <span>{expense.userName}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Receipt className="h-3 w-3" />
                          <BudgetBadge name={budgetName} category={category} />
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
