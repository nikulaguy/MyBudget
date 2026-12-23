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
  const { reference, currentAmount, annual } = entry;
  const listButtonId = `expenses-of-${reference.id}`;

  const showExpenses = () => {
    leaveForDetail(listButtonId);
    dispatch({ type: 'SET_VIEW', payload: { view: 'expense-list', budgetId: reference.id } });
  };

  return (
    <>
      <Card className="h-full gap-0 sm:gap-6">
        <CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6 sm:pb-3">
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
        <CardContent className="space-y-2 px-3 pb-3 sm:px-6 sm:pb-6 sm:space-y-4">
          <div className="flex justify-between items-baseline">
            <span className="text-sm">Reste :</span>
            <span className={currentAmount >= 0 ? 'text-green-700' : 'text-red-600'}>
              {formatAmount(currentAmount)}
            </span>
          </div>
          {annual && (
            <div className="flex flex-wrap justify-between items-baseline gap-x-2 text-sm text-muted-foreground">
              <span>Reste sur l'année :</span>
              <span>
                <span className={annual.remaining >= 0 ? 'text-green-700' : 'text-red-600'}>
                  {formatAmount(annual.remaining)}
                </span>{' '}
                sur {formatAmount(annual.total)}
              </span>
            </div>
          )}
        </CardContent>
      </Card>
      <AddExpenseDialog open={isAddOpen} onOpenChange={setIsAddOpen} budgetReference={reference} />
    </>
  );
}
