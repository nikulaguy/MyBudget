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

/** Dépenses et ajouts liés à un livret, avec l'état de leur virement. */
export function useSavingsTransfers(savings?: BudgetReference) {
  const { state } = useApp();
  // Une dépense d'un mois précédent reste affichée après avoir été cochée, pour pouvoir annuler.
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set());
  const { entries, toTransfer, toDeposit } = savings
    ? transferList(state, savings, state.currentMonth)
    : { entries: [], toTransfer: 0, toDeposit: 0 };
  const pending = entries.filter(({ expense }) => amountToTransfer(expense) > 0);
  const additionCount = pending.filter(({ expense }) => expense.isAddition).length;
  return {
    toTransfer,
    toDeposit,
    expenseCount: pending.length - additionCount,
    additionCount,
    entries: entries.filter(
      (entry) =>
        entry.month === state.currentMonth ||
        amountToTransfer(entry.expense) > 0 ||
        toggled.has(keyOf(entry)),
    ),
    remember: (entry: ExpenseEntry) => setToggled(new Set([...toggled, keyOf(entry)])),
  };
}

function TotalCard({ label, amount, status }: { label: string; amount: number; status: string }) {
  return (
    <Card>
      <CardContent className="p-4 [&:last-child]:pb-4">
        <p className="text-sm text-muted-foreground mb-1">{label}</p>
        <p className="text-xl sm:text-2xl">{formatAmount(amount)}</p>
        <p className="text-sm text-muted-foreground mt-1">{status}</p>
      </CardContent>
    </Card>
  );
}

export function TransferTotal({
  transfers: { toTransfer, toDeposit, expenseCount, additionCount },
}: {
  transfers: ReturnType<typeof useSavingsTransfers>;
}) {
  return (
    <div role="status" className={`grid gap-3 ${additionCount > 0 ? 'sm:grid-cols-2' : ''}`}>
      <TotalCard
        label="À virer vers le compte commun"
        amount={toTransfer}
        status={
          expenseCount + additionCount === 0
            ? 'Tous les virements sont faits.'
            : `${expenseCount} dépense${plural(expenseCount)} en attente de virement`
        }
      />
      {additionCount > 0 && (
        <TotalCard
          label="À virer vers le livret"
          amount={toDeposit}
          status={`${additionCount} ajout${plural(additionCount)} en attente de virement`}
        />
      )}
    </div>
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
                    />
                    <span>
                      {expense.isAddition ? 'Virement vers le livret fait' : 'Virement fait'}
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
