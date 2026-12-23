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
import { createId } from '@/domain/budget';
import {
  BudgetReferenceFields,
  EMPTY_BUDGET,
  useBudgetFromForm,
  type BudgetFormTexts,
} from './BudgetReferenceFields';

const TEXTS: BudgetFormTexts = {
  name: 'Nom du budget *',
  namePlaceholder: 'Nom du budget...',
  nameHelp: 'Donnez un nom descriptif à ce budget',
  category: 'Catégorie *',
  amount: 'Montant de référence (€) *',
  amountHelp: 'Montant alloué mensuellement à ce budget',
  linkedHelp: (label) =>
    `Le montant initial sera automatiquement la somme de tous les budgets "${label}" au début de chaque mois. Le report de solde fonctionne normalement.`,
  linkedAmountHelp: (label) => `Somme actuelle de tous les budgets "${label}"`,
};

export function AddBudgetReferenceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { state, dispatch } = useApp();
  const [form, setForm] = useState(EMPTY_BUDGET);
  const budgetFromForm = useBudgetFromForm();

  const close = () => {
    setForm(EMPTY_BUDGET);
    onOpenChange(false);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const budget = open && budgetFromForm(form, { id: createId('budget') });
    if (!budget) return;
    dispatch({ type: 'ADD_BUDGET_REFERENCE', payload: budget });
    dispatch({ type: 'INITIALIZE_MONTHLY_BUDGETS', payload: state.currentMonth });
    close();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ajouter un budget de référence</DialogTitle>
          <DialogDescription>
            Ajoutez un nouveau budget de référence pour une catégorie spécifique.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 min-w-0">
          <BudgetReferenceFields form={form} onChange={setForm} texts={TEXTS} />
          <DialogFooter>
            <Button type="button" variant="outline" size="touch" onClick={close}>
              Annuler
            </Button>
            <Button type="submit" size="touch">
              Ajouter le budget
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
