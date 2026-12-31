import { useState, type FormEvent } from 'react';
import { useApp } from '@/app/AppContext';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { RequiredNote } from '@/components/ui/required-note';
import { formatAmount, referenceAmount, sortByUsage } from '@/domain/budget';
import { todayInput } from '@/domain/dates';
import type { BudgetReference } from '@/domain/types';
import { AdditionSwitch, AmountField, BudgetSelect, DateField, DescriptionField } from './fields';
import { useAddExpense } from './useAddExpense';

/** Sans date choisie, la date du jour est relue à chaque ouverture. */
const EMPTY = {
  amount: '',
  description: '',
  budgetId: '',
  isAddition: false,
  day: null as string | null,
};

export function AddExpenseDialog({
  open,
  onOpenChange,
  budgetReference,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  budgetReference?: BudgetReference;
}) {
  const { state } = useApp();
  const [form, setForm] = useState(EMPTY);
  const update = (change: Partial<typeof EMPTY>) => setForm({ ...form, ...change });
  const close = () => {
    setForm(EMPTY);
    onOpenChange(false);
  };
  const { submit, warning } = useAddExpense(close);

  const { amount, description, isAddition } = form;
  const budgetId = budgetReference?.id ?? form.budgetId;
  const day = form.day ?? todayInput();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!open || !amount || !description.trim() || !budgetId || !day) return;
    submit({
      budgetReferenceId: budgetId,
      description,
      amount: parseFloat(amount),
      isAddition,
      day,
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[calc(100vw-2rem)]">
          <DialogHeader>
            <DialogTitle>{isAddition ? "Ajouter de l'argent" : 'Ajouter une dépense'}</DialogTitle>
            <DialogDescription>
              {isAddition
                ? "Ajoutez de l'argent à votre budget."
                : 'Ajoutez une dépense à votre budget.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 min-w-0">
            <RequiredNote />
            {!budgetReference && (
              <BudgetSelect
                id="budget"
                budgets={open ? sortByUsage(state) : []}
                value={form.budgetId}
                onChange={(value) => update({ budgetId: value })}
                describe={(budget, category) =>
                  `${budget.name} - ${formatAmount(referenceAmount(state, budget))} (${category})`
                }
              />
            )}
            <AmountField
              value={amount}
              onChange={(value) => update({ amount: value })}
              help="Entrez le montant de la dépense en euros"
            />
            <DescriptionField
              value={description}
              onChange={(value) => update({ description: value })}
              help="Décrivez brièvement cette dépense"
            />
            <AdditionSwitch
              checked={isAddition}
              onCheckedChange={(checked) => update({ isAddition: checked })}
            />
            <DateField
              value={day}
              onChange={(value) => update({ day: value })}
              help="Par défaut : aujourd'hui"
            />
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={close} size="touch">
                Annuler
              </Button>
              <Button type="submit" disabled={!budgetId} size="touch">
                Ajouter la dépense
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {warning}
    </>
  );
}
