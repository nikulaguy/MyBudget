import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatAmount } from '@/domain/budget';
import { formatDateNumeric } from '@/domain/dates';
import type { BudgetReference, Expense } from '@/domain/types';
import { plural } from './SearchField';

export function DuplicateWarningDialog({
  open,
  onClose,
  onConfirm,
  duplicates,
  budgetReferences,
  amount,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  duplicates: Expense[];
  budgetReferences: BudgetReference[];
  amount: number;
}) {
  const count = duplicates.length;
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-[600px] max-w-[calc(100vw-2rem)]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            Dépense similaire détectée
          </DialogTitle>
          <DialogDescription>
            Une ou plusieurs dépenses du mois en cours ont le même montant ({formatAmount(amount)}
            ).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Alert variant="default" className="border-orange-200 bg-orange-50">
            <AlertTriangle className="h-4 w-4 text-orange-500" />
            <AlertDescription className="text-sm text-orange-900">
              {count === 1
                ? 'Une dépense existante a été trouvée avec le même montant.'
                : `${count} dépenses existantes ont été trouvées avec le même montant.`}
            </AlertDescription>
          </Alert>
          <div className="space-y-2">
            <p className="text-sm">
              Dépense{plural(count)} existante{plural(count)} :
            </p>
            <ul
              className="space-y-2 max-h-[300px] overflow-y-auto"
              tabIndex={0}
              aria-label={`Dépense${plural(count)} existante${plural(count)}`}
            >
              {duplicates.map((expense) => (
                <li
                  key={`${expense.budgetReferenceId}-${expense.id}`}
                  className="p-3 bg-muted rounded-lg border border-border space-y-1"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{expense.description}</p>
                      <p className="text-sm text-muted-foreground">
                        Budget :{' '}
                        {budgetReferences.find((item) => item.id === expense.budgetReferenceId)
                          ?.name ?? 'Budget inconnu'}
                      </p>
                    </div>
                    <div className="ml-2 text-right flex-shrink-0">
                      <p className={expense.isAddition ? 'text-green-800' : ''}>
                        {expense.isAddition ? '+' : ''}
                        {formatAmount(expense.amount)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{formatDateNumeric(expense.date)}</span>
                    <span aria-hidden="true">•</span>
                    <span>{expense.userName}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-muted-foreground">
            Voulez-vous tout de même ajouter cette nouvelle dépense ?
          </p>
        </div>
        <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="w-full sm:w-auto order-2 sm:order-1 min-h-[48px]"
          >
            Annuler
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            className="w-full sm:w-auto order-1 sm:order-2 min-h-[48px]"
          >
            Confirmer l'ajout
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
