import { useState } from 'react';
import { List, Plus } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { leaveForDetail } from '@/app/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatAmount } from '@/domain/budget';
import { AddExpenseDialog } from '@/features/expenses/AddExpenseDialog';
import type { BudgetEntry } from './BudgetCategoryBlock';

export function BudgetCard({ entry, as }: { entry: BudgetEntry; as: 'h3' | 'h4' }) {
  const { dispatch } = useApp();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const { reference, currentAmount, annualRemaining } = entry;
  const listButtonId = `expenses-of-${reference.id}`;

  const showExpenses = () => {
    leaveForDetail(listButtonId);
    dispatch({ type: 'SET_VIEW', payload: { view: 'expense-list', budgetId: reference.id } });
  };

  return (
    <>
      <Card className="h-full gap-3.5 overflow-hidden sm:gap-6">
        <CardHeader className="gap-0 px-3 pt-3 sm:gap-1.5 sm:px-6 sm:pt-6 sm:pb-3">
          <div className="flex items-start justify-between gap-2">
            <CardTitle as={as} className="flex-1 min-w-0 break-words text-[1.25rem] leading-[1.3]">
              {reference.name}
            </CardTitle>
            <div className="flex gap-1.5 shrink-0">
              <Button
                size="icon"
                onClick={() => setIsAddOpen(true)}
                className="h-9 w-9 sm:h-10 sm:w-10"
                aria-label={`Ajouter une dépense à ${reference.name}`}
              >
                <Plus className="h-4 w-4" />
              </Button>
              <Button
                id={listButtonId}
                size="icon"
                variant="outline"
                onClick={showExpenses}
                className="h-9 w-9 sm:h-10 sm:w-10"
                aria-label={`Voir les dépenses de ${reference.name}`}
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-0 [&:last-child]:pb-0 sm:px-6 sm:[&:last-child]:pb-6 sm:space-y-4">
          <div className="flex justify-between items-baseline p-3 sm:p-0">
            <span className="text-sm">Reste :</span>
            <span className={currentAmount >= 0 ? 'text-green-700' : 'text-red-600'}>
              {formatAmount(currentAmount)}
            </span>
          </div>
          {annualRemaining !== undefined && (
            <div className="flex justify-between items-baseline bg-secondary p-3 text-sm sm:bg-transparent sm:p-0">
              <span className="text-muted-foreground">Reste sur l'année :</span>
              <span
                className={
                  annualRemaining >= 0
                    ? 'text-green-800 sm:text-green-700'
                    : 'text-red-700 sm:text-red-600'
                }
              >
                {formatAmount(annualRemaining)}
              </span>
            </div>
          )}
        </CardContent>
      </Card>
      <AddExpenseDialog open={isAddOpen} onOpenChange={setIsAddOpen} budgetReference={reference} />
    </>
  );
}
