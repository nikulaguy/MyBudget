import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { PageTitle, usePageEntry } from '@/app/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/domain/dates';
import { expensesOfMonth, filterEntries, type ExpenseEntry } from '@/domain/search';
import { DeleteDialog } from './DeleteDialog';
import { EditExpenseDialog } from './EditExpenseDialog';
import { ExpenseCard, ExpenseTotals } from './ExpenseCard';
import { ResultCount, SearchField } from './SearchField';

export function AllExpensesPage() {
  const { state, dispatch } = useApp();
  const [query, setQuery] = useState('');
  const [entryToEdit, setEntryToEdit] = useState<ExpenseEntry | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<ExpenseEntry | null>(null);
  usePageEntry('Dépenses');

  const entries = filterEntries(
    state,
    expensesOfMonth(state.monthlyBudgets, state.currentMonth),
    query,
    formatDate,
  );

  const deleteExpense = () => {
    if (!entryToDelete) return;
    dispatch({
      type: 'DELETE_EXPENSES',
      payload: {
        expenseIds: [entryToDelete.expense.id],
        budgetReferenceId: entryToDelete.budgetId,
        month: entryToDelete.month,
      },
    });
  };

  return (
    <div className="min-h-screen bg-background pb-6">
      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-full">
        <div className="space-y-2">
          <PageTitle className="text-2xl sm:text-3xl">Toutes les dépenses</PageTitle>
        </div>

        <SearchField value={query} onChange={setQuery} />
        <ExpenseTotals entries={entries} />
        <ResultCount query={query} count={entries.length} />

        {entries.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">
                {query
                  ? 'Aucune dépense ne correspond à votre recherche.'
                  : 'Aucune dépense enregistrée ce mois-ci.'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <ul className="space-y-3">
            {entries.map((entry) => (
              <li key={`${entry.budgetId}-${entry.month}-${entry.expense.id}`}>
                <ExpenseCard entry={entry}>
                  <div className="flex items-start gap-2 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setEntryToEdit(entry)}
                      className="h-8 w-8 hover:bg-blue-50"
                      aria-label={`Modifier la dépense ${entry.expense.description}`}
                    >
                      <Pencil className="h-4 w-4 text-blue-600" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setEntryToDelete(entry)}
                      className="h-8 w-8 hover:bg-red-50"
                      aria-label={`Supprimer la dépense ${entry.expense.description}`}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </ExpenseCard>
              </li>
            ))}
          </ul>
        )}
      </div>

      <EditExpenseDialog target={entryToEdit} onClose={() => setEntryToEdit(null)} />
      <DeleteDialog
        open={!!entryToDelete}
        description="Cette action est irréversible. La dépense sera supprimée de votre budget."
        onConfirm={deleteExpense}
        onClose={() => setEntryToDelete(null)}
      />
    </div>
  );
}
