import { useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { focusPageTitle } from '@/app/navigation';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { sortByName } from '@/domain/budget';
import { dayOf } from '@/domain/dates';
import { groupedTotals } from '@/domain/grouped';
import type { ExpenseEntry } from '@/domain/search';
import type { Expense } from '@/domain/types';
import { AdditionSwitch, AmountField, BudgetSelect, DateField, DescriptionField } from './fields';
import { ReimbursementStep } from './ReimbursementStep';

function DeleteConfirmation({
  question,
  onConfirm,
  onCancel,
}: {
  question: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      role="group"
      aria-label={question}
      className="rounded-md border border-destructive/40 bg-destructive/5 p-3 space-y-2"
    >
      <div className="flex items-center gap-2 text-destructive">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <p className="text-sm">{question}</p>
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="destructive"
          size="sm"
          autoFocus
          onClick={onConfirm}
          className="flex-1 min-h-[40px]"
        >
          Confirmer
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCancel}
          className="flex-1 min-h-[40px]"
        >
          Annuler
        </Button>
      </div>
    </div>
  );
}

function EditExpenseForm({
  target: { expense, budgetId, month },
  onClose,
}: {
  target: ExpenseEntry;
  onClose: () => void;
}) {
  const { state, dispatch } = useApp();
  const isGrouped = !!expense.isGrouped;
  const [amount, setAmount] = useState(
    String((isGrouped && expense.originalAmount) || expense.amount),
  );
  const [description, setDescription] = useState(expense.description);
  const [day, setDay] = useState(dayOf(expense.date));
  const [isAddition, setIsAddition] = useState(!!expense.isAddition);
  const [selectedBudgetId, setSelectedBudgetId] = useState(budgetId);
  const [reimbursements, setReimbursements] = useState(expense.reimbursements ?? []);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [tab, setTab] = useState('expense');

  const kind = isAddition ? "l'ajout" : 'la dépense';
  const selectedBudget = state.budgetReferences.find((item) => item.id === selectedBudgetId);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!amount || !description.trim() || !day) {
      setTab('expense');
      return;
    }
    const enteredAmount = parseFloat(amount);
    const updated: Expense = {
      ...expense,
      budgetReferenceId: selectedBudgetId,
      description: description.trim(),
      amount: enteredAmount,
      date: day === dayOf(expense.date) ? expense.date : new Date(day).toISOString(),
      isAddition,
      ...(isGrouped && {
        originalAmount: enteredAmount,
        reimbursements,
        ...groupedTotals(enteredAmount, reimbursements),
      }),
    };
    if (selectedBudgetId === budgetId) {
      dispatch({
        type: 'UPDATE_EXPENSE',
        payload: { expense: updated, budgetReferenceId: budgetId, month },
      });
    } else {
      dispatch({
        type: 'MOVE_EXPENSE',
        payload: { expense: updated, fromBudgetId: budgetId, toBudgetId: selectedBudgetId, month },
      });
    }
    onClose();
  };

  const handleDelete = () => {
    dispatch({
      type: 'DELETE_EXPENSES',
      payload: { expenseIds: [expense.id], budgetReferenceId: budgetId, month },
    });
    onClose();
    // Le bouton d'origine disparaît avec la dépense.
    setTimeout(focusPageTitle, 250);
  };

  const fields = (
    <>
      <BudgetSelect
        id="budget"
        budgets={sortByName(state.budgetReferences)}
        value={selectedBudgetId}
        onChange={setSelectedBudgetId}
        describe={(budget, category) => `${budget.name} (${category})`}
      />
      <AmountField
        value={amount}
        onChange={setAmount}
        {...(isGrouped && {
          label: 'Montant total (€) *',
          help: 'Montant initial payé (avant remboursements)',
          isHelpSmall: true,
        })}
      />
      <DescriptionField
        value={description}
        onChange={setDescription}
        placeholder="Description..."
      />
      <DateField value={day} onChange={setDay} />
    </>
  );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{isGrouped ? 'Modifier la dépense groupée' : `Modifier ${kind}`}</DialogTitle>
        <DialogDescription>
          {isGrouped
            ? `Modifiez les détails de la dépense pour ${selectedBudget?.name}.`
            : `Modifiez les détails de ${kind}.`}
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-4 min-w-0">
        {isGrouped ? (
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="expense">Dépense</TabsTrigger>
              <TabsTrigger value="reimbursements">Remboursements</TabsTrigger>
            </TabsList>
            <TabsContent value="expense" className="space-y-4 mt-4">
              {fields}
            </TabsContent>
            <TabsContent value="reimbursements" className="mt-4">
              <ReimbursementStep
                totalAmount={parseFloat(amount) || 0}
                reimbursements={reimbursements}
                onChange={setReimbursements}
              />
            </TabsContent>
          </Tabs>
        ) : (
          <>
            {fields}
            <AdditionSwitch checked={isAddition} onCheckedChange={setIsAddition} />
          </>
        )}

        {isConfirmingDelete && (
          <DeleteConfirmation
            question={
              isGrouped
                ? 'Supprimer définitivement cette dépense groupée ?'
                : 'Supprimer définitivement cette dépense ?'
            }
            onConfirm={handleDelete}
            onCancel={() => setIsConfirmingDelete(false)}
          />
        )}

        <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setIsConfirmingDelete(true)}
            disabled={isConfirmingDelete}
            className="text-destructive hover:text-destructive hover:bg-destructive/10 sm:mr-auto min-h-[48px] w-full sm:w-10"
            aria-label="Supprimer la dépense"
          >
            <Trash2 className="h-4 w-4 sm:mx-auto" />
            <span className="sm:hidden ml-2">Supprimer</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="w-full sm:w-auto order-2 sm:order-1 min-h-[48px]"
          >
            Annuler
          </Button>
          <Button type="submit" className="w-full sm:w-auto order-1 sm:order-2 min-h-[48px]">
            Enregistrer
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

/** Modifie ou supprime une dépense dans le mois où elle a été saisie. */
export function EditExpenseDialog({
  target,
  onClose,
}: {
  target: ExpenseEntry | null;
  onClose: () => void;
}) {
  // Conservée pendant l'animation de fermeture.
  const lastTarget = useRef(target);
  if (target) lastTarget.current = target;
  const shown = lastTarget.current;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={
          shown?.expense.isGrouped
            ? 'sm:max-w-[600px] max-w-[calc(100vw-2rem)]'
            : 'sm:max-w-[calc(100vw-2rem)]'
        }
      >
        {shown && <EditExpenseForm target={shown} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
