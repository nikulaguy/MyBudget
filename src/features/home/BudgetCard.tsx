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
  const { reference, currentAmount, annualRemaining, toTransfer, toDeposit } = entry;
  const listButtonId = `expenses-of-${reference.id}`;

  const showExpenses = () => {
    leaveForDetail(listButtonId);
    dispatch({ type: 'SET_VIEW', payload: { view: 'expense-list', budgetId: reference.id } });
  };

  return (
    <>
      <Card className="h-full justify-between gap-3.5 overflow-hidden sm:gap-12.5">
        <CardHeader className="gap-0 px-3 pt-3">
          <div className="flex items-start justify-between gap-2">
            <CardTitle as={as} className="flex-1 min-w-0 break-words text-[1.25rem] leading-[1.3]">
              {reference.name}
            </CardTitle>
            <div className="flex gap-1.5 shrink-0">
              <Button
                size="icon"
                onClick={() => setIsAddOpen(true)}
                aria-label={`Ajouter une dépense à ${reference.name}`}
              >
                <Plus className="h-4 w-4" />
              </Button>
              <Button
                id={listButtonId}
                size="icon"
                variant="outline"
                onClick={showExpenses}
                aria-label={`Voir les dépenses de ${reference.name}`}
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-0 [&:last-child]:pb-0">
          <div className="flex justify-between items-baseline p-3">
            <span className="text-sm">Reste :</span>
            <span className={currentAmount >= 0 ? 'text-green-700' : 'text-red-600'}>
              {formatAmount(currentAmount)}
            </span>
          </div>
          {annualRemaining !== undefined && (
            <div className="flex justify-between items-baseline bg-input-background p-3 text-sm">
              <span className="text-muted-foreground">Reste sur l'année :</span>
              <span className={annualRemaining >= 0 ? 'text-secondary-foreground' : 'text-red-700'}>
                {formatAmount(annualRemaining)}
              </span>
            </div>
          )}
          {toTransfer !== undefined && (
            <div className="flex justify-between items-baseline bg-input-background p-3 text-sm">
              <span className="text-muted-foreground">À virer :</span>
              <span className="text-secondary-foreground">{formatAmount(toTransfer)}</span>
            </div>
          )}
          {!!toDeposit && (
            <div className="flex justify-between items-baseline bg-input-background p-3 text-sm">
              <span className="text-muted-foreground">À virer vers le livret :</span>
              <span className="text-secondary-foreground">{formatAmount(toDeposit)}</span>
            </div>
          )}
        </CardContent>
      </Card>
      <AddExpenseDialog open={isAddOpen} onOpenChange={setIsAddOpen} budgetReference={reference} />
    </>
  );
}
