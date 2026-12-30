import { useState } from 'react';
import { ArrowLeft, Pencil, Plus, Trash2, User } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/app/AppContext';
import { PageTitle, returnFromDetail, usePageEntry } from '@/app/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { activeOnly, findCategory, findMonthlyBudget, formatAmount } from '@/domain/budget';
import { formatDate } from '@/domain/dates';
import { filterEntries, matchesExpense, sortExpenses } from '@/domain/search';
import { isSavingsBudget } from '@/domain/transfers';
import type { Expense } from '@/domain/types';
import { AddExpenseDialog } from './AddExpenseDialog';
import { AdditionBadge, AmountBadge, GroupedExpenseBadge } from './badges';
import { DeleteDialog } from './DeleteDialog';
import { EditExpenseDialog } from './EditExpenseDialog';
import { TransferList, TransferTotal, useSavingsTransfers } from './SavingsTransfers';
import { plural, ResultCount, SearchField } from './SearchField';

export function ExpenseListPage() {
  const { state, dispatch } = useApp();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [expenseToEdit, setExpenseToEdit] = useState<Expense | null>(null);
  const [idsToDelete, setIdsToDelete] = useState<string[]>([]);
  const [query, setQuery] = useState('');

  const reference = state.budgetReferences.find((item) => item.id === state.currentBudgetId);
  usePageEntry(reference?.name ?? 'Dépenses');

  const category = findCategory(state.budgetCategories, reference);
  const monthlyBudget =
    reference && findMonthlyBudget(state.monthlyBudgets, reference.id, state.currentMonth);
  const allExpenses = activeOnly(monthlyBudget?.expenses ?? []);
  const expenses = sortExpenses(
    allExpenses.filter((expense) => matchesExpense(expense, query, [formatDate(expense.date)])),
  );

  const isSavings = isSavingsBudget(reference);
  const transfers = useSavingsTransfers(reference);
  const transferEntries = filterEntries(state, transfers.entries, query, formatDate);

  const search = (value: string) => {
    setQuery(value);
    window.scrollTo(0, 0);
  };

  const goBack = () => {
    returnFromDetail();
    dispatch({ type: 'SET_VIEW', payload: { view: 'home' } });
  };

  const deleteExpenses = () => {
    dispatch({
      type: 'DELETE_EXPENSES',
      payload: {
        expenseIds: idsToDelete,
        budgetReferenceId: reference!.id,
        month: state.currentMonth,
      },
    });
    const count = idsToDelete.length;
    toast.success(
      count === 1
        ? 'Dépense supprimée avec succès'
        : `${count} dépense${plural(count)} supprimée${plural(count)}`,
    );
  };

  return (
    <div className="min-h-screen bg-page-background pb-20">
      {/* Non fixe sur un écran très bas ou très zoomé, où il masquerait la liste. */}
      <div
        data-sticky-header=""
        className="[@media(min-height:20rem)]:sticky top-0 z-10 bg-background border-b"
      >
        <div className="container mx-auto px-3 sm:px-4 py-3 sm:py-4 space-y-3 max-w-full">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <Button
                variant="ghost"
                size="icon"
                onClick={goBack}
                className="h-10 w-10 shrink-0"
                aria-label="Retour"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="flex-1 min-w-0">
                <PageTitle className="break-words">{reference?.name}</PageTitle>
                {category && <p className="text-muted-foreground capitalize">{category.name}</p>}
              </div>
            </div>
            <Button
              size="icon"
              onClick={() => setIsAddOpen(true)}
              className="h-10 w-10 shrink-0"
              aria-label="Ajouter une dépense"
            >
              <Plus className="h-5 w-5" />
            </Button>
          </div>
          <SearchField value={query} onChange={search} />
        </div>
      </div>
      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-full">
        {isSavings && <TransferTotal transfers={transfers} />}

        <ResultCount query={query} count={expenses.length + transferEntries.length} />

        {isSavings && (
          <section aria-labelledby="transfers-title" className="space-y-3">
            <h2 id="transfers-title" className="text-lg sm:text-xl font-medium">
              Dépenses et ajouts liés à ce livret
            </h2>
            {transferEntries.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">
                    {query
                      ? 'Aucun mouvement ne correspond à votre recherche.'
                      : 'Aucun virement à faire ce mois-ci.'}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <TransferList entries={transferEntries} onToggle={transfers.remember} />
            )}
          </section>
        )}

        <div className="space-y-3">
          {isSavings && (
            <h2 className="text-lg sm:text-xl font-medium">Mouvements saisis sur ce budget</h2>
          )}
          {expenses.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">
                  {query
                    ? 'Aucune dépense ne correspond à votre recherche.'
                    : 'Aucune dépense enregistrée pour ce budget ce mois-ci.'}
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex justify-end">
                <Button
                  variant="outline"
                  onClick={() => setIdsToDelete(allExpenses.map((expense) => expense.id))}
                  className="text-red-600 border-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Supprimer toutes les dépenses ({allExpenses.length})
                </Button>
              </div>
              <ul className="space-y-3">
                {expenses.map((expense) => (
                  <li key={expense.id}>
                    <Card>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="min-w-0 break-words">{expense.description}</p>
                              {expense.isAddition && <AdditionBadge>+</AdditionBadge>}
                              <GroupedExpenseBadge expense={expense} />
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                              <div className="flex items-center space-x-1">
                                <User className="h-3 w-3" />
                                <span>{expense.userName}</span>
                              </div>
                              <span>{formatDate(expense.date)}</span>
                            </div>
                            {expense.isGrouped && !!expense.originalAmount && (
                              <div className="text-xs text-muted-foreground">
                                Total avancé: {formatAmount(expense.originalAmount)} | Reste:{' '}
                                {formatAmount(expense.remainingAmount ?? 0)}
                              </div>
                            )}
                          </div>
                          <AmountBadge expense={expense} className="shrink-0" />
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setExpenseToEdit(expense)}
                            className="h-8 w-8 shrink-0 hover:bg-blue-50"
                            aria-label={`Modifier la dépense ${expense.description}`}
                          >
                            <Pencil className="h-4 w-4 text-blue-600" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setIdsToDelete([expense.id])}
                            className="h-8 w-8 shrink-0 hover:bg-red-50"
                            aria-label={`Supprimer la dépense ${expense.description}`}
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      <AddExpenseDialog open={isAddOpen} onOpenChange={setIsAddOpen} budgetReference={reference} />
      <EditExpenseDialog
        target={
          expenseToEdit && reference
            ? { expense: expenseToEdit, budgetId: reference.id, month: state.currentMonth }
            : null
        }
        onClose={() => setExpenseToEdit(null)}
      />
      <DeleteDialog
        open={idsToDelete.length > 0}
        description={
          idsToDelete.length > 1
            ? `Cette action est irréversible. ${idsToDelete.length} dépenses seront supprimées de votre budget.`
            : 'Cette action est irréversible. La dépense sera supprimée de votre budget.'
        }
        onConfirm={deleteExpenses}
        onClose={() => setIdsToDelete([])}
      />
    </div>
  );
}
