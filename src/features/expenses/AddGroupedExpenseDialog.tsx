import { useState, type FormEvent } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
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
import { activeOnly, formatAmount, referenceAmount, sortByUsage } from '@/domain/budget';
import { todayInput } from '@/domain/dates';
import { groupedTotals } from '@/domain/grouped';
import type { Reimbursement } from '@/domain/types';
import { AmountField, BudgetSelect, DateField, DescriptionField } from './fields';
import { ReimbursementStep } from './ReimbursementStep';
import { useAddExpense } from './useAddExpense';

const DEFAULT_BUDGET_NAME = 'Spectacles';

const EMPTY = {
  amount: '',
  description: '',
  budgetId: '',
  day: null as string | null,
  reimbursements: [] as Reimbursement[],
  step: 'expense' as 'expense' | 'reimbursements',
};

export function AddGroupedExpenseDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { state } = useApp();
  const [form, setForm] = useState(EMPTY);
  const update = (change: Partial<typeof EMPTY>) =>
    setForm((previous) => ({ ...previous, ...change }));
  const close = () => {
    setForm(EMPTY);
    onOpenChange(false);
  };
  const { submit, warning } = useAddExpense(close);

  const { amount, description, reimbursements, step } = form;
  const references = activeOnly(state.budgetReferences);
  const defaultBudget =
    references.find((reference) => reference.name === DEFAULT_BUDGET_NAME) ?? references[0];
  const budgetId = form.budgetId || (defaultBudget?.id ?? '');
  const day = form.day ?? todayInput();
  const isComplete = !!amount && !!description.trim() && !!budgetId && !!day;

  const goToReimbursements = (event: FormEvent) => {
    event.preventDefault();
    if (isComplete) update({ step: 'reimbursements' });
  };

  const create = () => {
    if (!open || !isComplete) return;
    const originalAmount = parseFloat(amount);
    submit({
      budgetReferenceId: budgetId,
      description,
      isGrouped: true,
      originalAmount,
      reimbursements,
      ...groupedTotals(originalAmount, reimbursements),
      day,
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[600px] max-w-[calc(100vw-2rem)]">
          <DialogHeader>
            <DialogTitle>
              Ajouter une dépense groupée
              {step === 'reimbursements' && ' - Remboursements'}
            </DialogTitle>
            <DialogDescription>
              {step === 'expense'
                ? 'Ajoutez une dépense partagée avec remboursements.'
                : 'Configurez les remboursements pour cette dépense groupée.'}
            </DialogDescription>
          </DialogHeader>

          {step === 'expense' ? (
            <form onSubmit={goToReimbursements} className="space-y-4 min-w-0">
              <BudgetSelect
                id="budget"
                budgets={open ? sortByUsage(state) : []}
                value={budgetId}
                onChange={(value) => update({ budgetId: value })}
                describe={(budget, category) =>
                  `${budget.name} - ${formatAmount(referenceAmount(state, budget))} (${category})`
                }
              />
              <AmountField
                label="Montant total (€) *"
                value={amount}
                onChange={(value) => update({ amount: value })}
                help="Montant total avancé pour cette dépense"
                isHelpSmall
              />
              <DescriptionField
                value={description}
                onChange={(value) => update({ description: value })}
              />
              <DateField value={day} onChange={(value) => update({ day: value })} />
              <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={close}
                  className="w-full sm:w-auto"
                >
                  Annuler
                </Button>
                <Button type="submit" disabled={!budgetId} className="w-full sm:w-auto">
                  Suivant <span aria-hidden="true">→</span>
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <div className="space-y-4 min-w-0">
              <ReimbursementStep
                totalAmount={parseFloat(amount) || 0}
                reimbursements={reimbursements}
                onChange={(items) => update({ reimbursements: items })}
              />
              <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => update({ step: 'expense' })}
                  className="w-full sm:w-auto"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Retour
                </Button>
                <Button type="button" onClick={create} className="w-full sm:w-auto">
                  <Check className="mr-2 h-4 w-4" />
                  Créer la dépense
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
      {warning}
    </>
  );
}
