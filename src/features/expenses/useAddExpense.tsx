import { useState } from 'react';
import { useApp } from '@/app/AppContext';
import { createId, findDuplicates } from '@/domain/budget';
import { monthOf } from '@/domain/dates';
import type { Expense } from '@/domain/types';
import { DuplicateWarningDialog } from './DuplicateWarningDialog';

export type ExpenseDraft = Pick<Expense, 'budgetReferenceId' | 'description' | 'amount'> &
  Partial<Expense> & {
    /** AAAA-MM-JJ */
    day: string;
  };

/** Ajoute une dépense, après confirmation si le mois en contient déjà une du même montant. */
export function useAddExpense(onAdded: () => void) {
  const { state, dispatch } = useApp();
  const [pending, setPending] = useState<Expense | null>(null);
  const [duplicates, setDuplicates] = useState<Expense[]>([]);
  const [isWarningOpen, setIsWarningOpen] = useState(false);

  const add = (expense: Expense) => {
    dispatch({ type: 'ADD_EXPENSE', payload: expense });
    onAdded();
  };

  const submit = ({ day, ...draft }: ExpenseDraft) => {
    if (!state.user) return;
    const expense: Expense = {
      ...draft,
      id: createId('exp'),
      description: draft.description.trim(),
      date: new Date(day).toISOString(),
      userId: state.user.id,
      userName: `${state.user.firstName} ${state.user.lastName}`,
      isAddition: draft.isAddition ?? false,
      budgetMonth: state.currentMonth,
    };
    const found = findDuplicates(state.monthlyBudgets, expense.amount, monthOf(day));
    if (found.length === 0) {
      add(expense);
      return;
    }
    setPending(expense);
    setDuplicates(found);
    setIsWarningOpen(true);
  };

  const warning = (
    <DuplicateWarningDialog
      open={isWarningOpen}
      onClose={() => setIsWarningOpen(false)}
      onConfirm={() => {
        setIsWarningOpen(false);
        if (pending) add(pending);
        setPending(null);
      }}
      duplicates={duplicates}
      budgetReferences={state.budgetReferences}
      amount={duplicates[0]?.amount ?? 0}
    />
  );

  return { submit, warning };
}
