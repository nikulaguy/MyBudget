import { useState } from 'react';
import { useApp } from '@/app/AppContext';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { formatAmount } from '@/domain/budget';
import { ofMonth } from '@/domain/dates';
import type { ExpenseEntry } from '@/domain/search';
import { amountToTransfer, transferList } from '@/domain/transfers';
import type { BudgetReference } from '@/domain/types';
import { ExpenseCard } from './ExpenseCard';
import { plural } from './SearchField';

const keyOf = ({ budgetId, month, expense }: ExpenseEntry) => `${budgetId}-${month}-${expense.id}`;

/** Dépenses payées par un livret, avec l'état de leur virement vers le compte commun. */
export function useSavingsTransfers(savings?: BudgetReference) {
  const { state } = useApp();
  // Une dépense d'un mois précédent reste affichée après avoir été cochée, pour pouvoir annuler.
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set());
  const { entries, total } = savings
    ? transferList(state, savings, state.currentMonth)
    : { entries: [], total: 0 };
  return {
    total,
    pendingCount: entries.filter(({ expense }) => amountToTransfer(expense) > 0).length,
    entries: entries.filter(
      (entry) =>
        entry.month === state.currentMonth ||
        amountToTransfer(entry.expense) > 0 ||
        toggled.has(keyOf(entry)),
    ),
    remember: (entry: ExpenseEntry) => setToggled(new Set([...toggled, keyOf(entry)])),
  };
}

export function TransferTotal({ total, count }: { total: number; count: number }) {
  return (
    <Card>
      <CardContent className="p-4 [&:last-child]:pb-4" role="status">
        <p className="text-sm text-muted-foreground mb-1">À virer vers le compte commun</p>
        <p className="text-xl sm:text-2xl">{formatAmount(total)}</p>
        <p className="text-sm text-muted-foreground mt-1">
          {count === 0
            ? 'Tous les virements sont faits.'
            : `${count} dépense${plural(count)} en attente de virement`}
        </p>
      </CardContent>
    </Card>
  );
}

export function TransferList({
  entries,
  onToggle,
}: {
  entries: ExpenseEntry[];
  onToggle: (entry: ExpenseEntry) => void;
}) {
  const { state, dispatch } = useApp();
  return (
    <ul className="space-y-3">
      {entries.map((entry) => {
        const { expense, budgetId, month } = entry;
        const id = `transfer-${keyOf(entry)}`;
        const remaining = amountToTransfer(expense);
        const isPartial = remaining > 0 && remaining < expense.amount;
        return (
          <li key={id}>
            <ExpenseCard
              entry={entry}
              footer={
                <div className="flex flex-wrap items-center justify-between gap-x-3 border-t px-4 text-sm">
                  <label htmlFor={id} className="flex min-h-12 cursor-pointer items-center gap-3">
                    <Checkbox
                      id={id}
                      checked={remaining === 0}
                      onCheckedChange={(checked) => {
                        onToggle(entry);
                        dispatch({
                          type: 'SET_TRANSFERRED',
                          payload: {
                            expenseId: expense.id,
                            budgetReferenceId: budgetId,
                            month,
                            isTransferred: checked === true,
                          },
                        });
                      }}
                      className="size-5"
                    />
                    <span>
                      Virement fait
                      <span className="sr-only"> pour {expense.description}</span>
                    </span>
                  </label>
                  {isPartial && <span>Reste {formatAmount(remaining)} à virer</span>}
                  {month !== state.currentMonth && (
                    <span className="text-muted-foreground">Budget {ofMonth(month)}</span>
                  )}
                </div>
              }
            />
          </li>
        );
      })}
    </ul>
  );
}
