import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Calendar, Edit2, Search, X } from 'lucide-react';
import { RemoveScroll } from 'react-remove-scroll';
import { useApp } from '@/app/AppContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatDate, formatMonthLong, formatMonthShort, ofMonth } from '@/domain/dates';
import { expensesOfMonth, filterEntries, type ExpenseEntry } from '@/domain/search';
import { EditExpenseDialog } from '@/features/expenses/EditExpenseDialog';
import { ExpenseCard, ExpenseTotals } from '@/features/expenses/ExpenseCard';
import { plural, ResultCount } from '@/features/expenses/SearchField';
import { useVisualViewportFrame } from '@/features/layout/useVisualViewportFrame';

function EmptyCard({ children }: { children: ReactNode }) {
  return (
    <Card>
      <CardContent className="py-10 text-center">{children}</CardContent>
    </Card>
  );
}

function SearchContent({ onSelect }: { onSelect: (entry: ExpenseEntry) => void }) {
  const { state } = useApp();
  const [query, setQuery] = useState('');
  const [month, setMonth] = useState(state.currentMonth);
  const inputRef = useRef<HTMLInputElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);

  useEffect(() => inputRef.current?.focus(), []);
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [month]);

  const months = [...new Set(state.monthlyBudgets.map((budget) => budget.month))].sort().reverse();
  const monthEntries = expensesOfMonth(state.monthlyBudgets, month);
  const entries = filterEntries(state, monthEntries, query, formatDate);

  return (
    <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-5 space-y-4 max-w-full flex-1 min-h-0 overflow-y-auto overscroll-contain">
      <div className="relative">
        <Search
          className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck="false"
          placeholder="Montant, description, budget..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="pl-10 min-h-[48px] text-[max(1rem,16px)] md:text-[max(1rem,16px)]"
          aria-label="Rechercher dans les dépenses du mois sélectionné"
        />
      </div>

      {months.length > 0 && (
        <div className="space-y-1.5" role="group" aria-labelledby="search-months">
          <p id="search-months" className="text-xs text-muted-foreground px-0.5">
            Mois
          </p>
          <div className="flex gap-2 overflow-x-auto p-1 -m-1" style={{ scrollbarWidth: 'none' }}>
            {months.map((item) => {
              const isSelected = item === month;
              return (
                <button
                  key={item}
                  type="button"
                  ref={isSelected ? selectedRef : null}
                  onClick={() => setMonth(item)}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm transition-colors whitespace-nowrap border outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
                    isSelected
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background text-foreground border-border hover:bg-muted'
                  }`}
                  aria-pressed={isSelected}
                >
                  {formatMonthShort(item)}
                  {item === state.currentMonth && !isSelected && (
                    <span
                      role="img"
                      aria-label="Mois actuel"
                      className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-primary align-middle"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">
          <span className="capitalize">{formatMonthLong(month)}</span>
          {month === state.currentMonth && (
            <Badge variant="outline" className="ml-2 text-xs">
              Mois actuel
            </Badge>
          )}
        </p>
        {!query && (
          <p className="text-xs text-muted-foreground">
            {monthEntries.length} dépense{plural(monthEntries.length)}
          </p>
        )}
      </div>

      {query && <ExpenseTotals entries={entries} />}
      <ResultCount query={query} count={entries.length} />

      <div className="pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {!query ? (
          <EmptyCard>
            {monthEntries.length === 0 ? (
              <>
                <Calendar className="h-10 w-10 mx-auto mb-3 text-muted-foreground/40" />
                <p className="text-muted-foreground text-sm">
                  Aucune dépense enregistrée pour {formatMonthLong(month)}.
                </p>
              </>
            ) : (
              <>
                <Search className="h-10 w-10 mx-auto mb-3 text-muted-foreground/40" />
                <p className="text-muted-foreground text-sm">
                  Saisissez un montant, une description ou un nom de budget pour filtrer les
                  dépenses {ofMonth(month)}.
                </p>
              </>
            )}
          </EmptyCard>
        ) : entries.length === 0 ? (
          <EmptyCard>
            <p className="text-muted-foreground text-sm">
              Aucune dépense ne correspond à votre recherche en {formatMonthLong(month)}.
            </p>
          </EmptyCard>
        ) : (
          <ul className="space-y-3">
            {entries.map((entry) => (
              <li key={`${entry.budgetId}-${entry.expense.id}`}>
                <ExpenseCard
                  entry={entry}
                  className="cursor-pointer"
                  descriptionClassName="font-medium"
                  onClick={() => onSelect(entry)}
                >
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground self-start -mt-1 -mr-1"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelect(entry);
                    }}
                    aria-label={`Modifier la dépense ${entry.expense.description}`}
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                </ExpenseCard>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function SearchExpensesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [entryToEdit, setEntryToEdit] = useState<ExpenseEntry | null>(null);

  // Avant les effets du contenu : la fenêtre doit être ouverte quand le champ prend le focus.
  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  useVisualViewportFrame(frameRef, open);

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-labelledby="search-title"
        onClose={onClose}
        className="fixed inset-0 z-50 bg-page-background"
      >
        <RemoveScroll
          ref={frameRef}
          enabled={open}
          allowPinchZoom
          className="absolute inset-x-0 top-0 h-full flex flex-col"
        >
          <div className="shrink-0 bg-white border-b">
            <div className="container mx-auto px-3 sm:px-4 h-14 sm:h-16 flex items-center justify-between">
              <h2 id="search-title" className="text-xl">
                Rechercher une dépense
              </h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                aria-label="Fermer la recherche"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>
          {open && (
            <SearchContent
              onSelect={(entry) => {
                setEntryToEdit(entry);
                onClose();
              }}
            />
          )}
        </RemoveScroll>
      </dialog>
      {/* Hors du dialogue de recherche, qui passe toujours au premier plan. */}
      <EditExpenseDialog target={entryToEdit} onClose={() => setEntryToEdit(null)} />
    </>
  );
}
