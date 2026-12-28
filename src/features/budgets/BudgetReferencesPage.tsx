import { useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, CornerDownRight, Edit2, Link2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/app/AppContext';
import { focusPageTitle, PageTitle, usePageEntry } from '@/app/navigation';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  activeOnly,
  formatAmount,
  receivesCarryover,
  referenceAmount,
  roundCents,
} from '@/domain/budget';
import { shiftMonth } from '@/domain/dates';
import { LINKED_TYPE_LABELS } from '@/domain/labels';
import { categoryTree } from '@/domain/reducer';
import type { BudgetCategory, BudgetReference, BudgetType } from '@/domain/types';
import { FIELD } from '@/features/expenses/fields';
import { plural } from '@/features/expenses/SearchField';
import {
  BudgetReferenceFields,
  EMPTY_BUDGET,
  useBudgetFromForm,
  type BudgetFormTexts,
} from './BudgetReferenceFields';
import { CarryoverStart } from './CarryoverStart';
import { CarryoverSwitch } from './CarryoverSwitch';

const TYPE_COLORS: Record<BudgetType, string> = {
  courant: 'bg-blue-100 text-blue-800 border-blue-200',
  mensuel: 'bg-green-100 text-green-800 border-green-200',
  annuel: 'bg-purple-100 text-purple-800 border-purple-200',
  epargne: 'bg-orange-100 text-orange-800 border-orange-200',
};
const categoryColor = (type?: BudgetType) =>
  type ? TYPE_COLORS[type] : 'bg-gray-100 text-gray-800 border-gray-200';

const EDIT_TEXTS: BudgetFormTexts = {
  name: 'Nom du budget',
  category: 'Catégorie',
  amount: 'Montant (€)',
  linkedType: 'Budgets financés par ce livret',
};

function BudgetReferenceCard({
  budget,
  as,
  onEdit,
  onDelete,
}: {
  budget: BudgetReference;
  as: 'h3' | 'h4';
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { state } = useApp();
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="text-lg flex items-start justify-between">
          <CardTitle as={as} className="text-lg leading-none flex-1 min-w-0 break-words">
            {budget.name}
          </CardTitle>
          <div className="flex space-x-1 ml-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={onEdit}
              aria-label={`Modifier ${budget.name}`}
            >
              <Edit2 className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onDelete}
              aria-label={`Supprimer ${budget.name}`}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-center">
          <p className="text-3xl font-bold text-primary">
            {formatAmount(referenceAmount(state, budget))}
          </p>
          {budget.linkedBudgetType ? (
            <p className="text-xs text-muted-foreground flex items-center justify-center gap-1 mt-1">
              <Link2 className="h-3 w-3" />
              Livret des budgets {LINKED_TYPE_LABELS[budget.linkedBudgetType]}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">par mois</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function EditBudgetForm({ budget, onClose }: { budget: BudgetReference; onClose: () => void }) {
  const { dispatch } = useApp();
  const budgetFromForm = useBudgetFromForm();
  const [form, setForm] = useState({
    ...EMPTY_BUDGET,
    name: budget.name,
    amount: String(budget.amount),
    categoryId: budget.categoryId,
    isSavings: !!budget.linkedBudgetType,
    linkedBudgetType: budget.linkedBudgetType ?? ('' as const),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const updated = budgetFromForm(form, budget);
    if (!updated) return;
    dispatch({ type: 'UPDATE_BUDGET_REFERENCE', payload: updated });
    toast.success(`Budget "${updated.name}" mis à jour`);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 min-w-0">
      <BudgetReferenceFields
        form={form}
        onChange={(next) => setForm(next as typeof form)}
        budgetId={budget.id}
        texts={EDIT_TEXTS}
      />
      <DialogFooter className="pt-4">
        <Button type="button" variant="outline" size="touch" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" size="touch">
          Enregistrer
        </Button>
      </DialogFooter>
    </form>
  );
}

function EditCategoryForm({
  category,
  onClose,
}: {
  category: BudgetCategory;
  onClose: () => void;
}) {
  const { state, dispatch } = useApp();
  const { currentMonth } = state;
  const isCarried = receivesCarryover(category, currentMonth);
  const savedStart = isCarried
    ? currentMonth
    : (category.allowCarryover && category.carryoverFrom) || shiftMonth(currentMonth, 1);
  const [name, setName] = useState(category.name);
  const [allowCarryover, setAllowCarryover] = useState(!!category.allowCarryover);
  const [start, setStart] = useState(savedStart);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    const isStartChanged = !category.allowCarryover || start !== savedStart;
    const { carryoverFrom, ...rest } = category;
    const from = isStartChanged ? start : carryoverFrom;
    dispatch({
      type: 'UPDATE_BUDGET_CATEGORY',
      payload: {
        ...rest,
        name: name.trim(),
        allowCarryover,
        ...(allowCarryover && from && { carryoverFrom: from }),
      },
    });
    toast.success('Catégorie modifiée: ' + name.trim());
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="edit-category-name">Nom de la catégorie *</Label>
        <Input
          id="edit-category-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          autoFocus
          className={FIELD}
        />
      </div>
      <CarryoverSwitch checked={allowCarryover} onChange={setAllowCarryover}>
        {allowCarryover && (
          <CarryoverStart
            month={currentMonth}
            isCarried={isCarried}
            savedStart={savedStart}
            value={start}
            onChange={setStart}
          />
        )}
      </CarryoverSwitch>
      <DialogFooter className="pt-4">
        <Button type="button" variant="outline" size="touch" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" size="touch">
          Enregistrer
        </Button>
      </DialogFooter>
    </form>
  );
}

function CategoryDeletionDetails({ category }: { category: BudgetCategory }) {
  const { state } = useApp();
  const categories = activeOnly(state.budgetCategories);
  const ids = categoryTree(categories, category.id);
  const budgetCount = activeOnly(state.budgetReferences).filter((item) =>
    ids.has(item.categoryId),
  ).length;
  const subCount = ids.size - 1;

  if (budgetCount === 0 && subCount === 0) {
    return (
      <p>
        Êtes-vous sûr de vouloir supprimer la catégorie "{category.name}" ? Cette action est
        irréversible.
      </p>
    );
  }
  return (
    <>
      <p className="font-semibold text-foreground">
        ⚠️ Attention : Cette catégorie contient des éléments !
      </p>
      {budgetCount > 0 && (
        <p>
          • {budgetCount} budget{plural(budgetCount)} {budgetCount > 1 ? 'seront' : 'sera'}{' '}
          également supprimé{plural(budgetCount)}
        </p>
      )}
      {subCount > 0 && (
        <p>
          • {subCount} sous-catégorie{plural(subCount)} {subCount > 1 ? 'seront' : 'sera'} également
          supprimée{plural(subCount)}
        </p>
      )}
      <p className="pt-2">Cette action est irréversible. Voulez-vous vraiment continuer ?</p>
    </>
  );
}

type OpenDialog =
  | { kind: 'edit-budget' | 'delete-budget'; budget: BudgetReference }
  | { kind: 'edit-category' | 'delete-category'; category: BudgetCategory };

export function BudgetReferencesPage() {
  const { state, dispatch } = useApp();
  usePageEntry('Budgets');
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const close = () => setDialog(null);

  const references = activeOnly(state.budgetReferences);
  const categories = activeOnly(state.budgetCategories);
  const budgetsOf = (categoryId: string) =>
    references.filter((reference) => reference.categoryId === categoryId);
  const totalOf = (budgets: BudgetReference[]) =>
    roundCents(budgets.reduce((sum, budget) => sum + referenceAmount(state, budget), 0));

  const groups = categories
    .filter((category) => !category.parentId)
    .map((category) => ({
      category,
      budgets: budgetsOf(category.id),
      subCategories: categories
        .filter((item) => item.parentId === category.id)
        .map((item) => ({ category: item, budgets: budgetsOf(item.id) }))
        .filter((group) => group.budgets.length > 0),
    }))
    .filter((group) => group.budgets.length > 0 || group.subCategories.length > 0);
  const shownIds = new Set(
    groups.flatMap((group) => [
      group.category.id,
      ...group.subCategories.map((item) => item.category.id),
    ]),
  );
  const emptyCategories = categories.filter((category) => !shownIds.has(category.id));

  /** La carte ou la ligne supprimée emporte le bouton d'origine. */
  const closeAfterDeletion = () => {
    close();
    setTimeout(focusPageTitle, 250);
  };

  const deleteBudget = (budget: BudgetReference) => {
    dispatch({ type: 'DELETE_BUDGET_REFERENCE', payload: budget.id });
    toast.success(`Budget "${budget.name}" supprimé`);
    closeAfterDeletion();
  };

  const deleteCategory = (category: BudgetCategory) => {
    dispatch({ type: 'REMOVE_BUDGET_CATEGORY', payload: category.id });
    toast.success(`Catégorie "${category.name}" supprimée`);
    closeAfterDeletion();
  };

  const categoryActions = (category: BudgetCategory, className = 'flex gap-2') => (
    <div className={className}>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setDialog({ kind: 'edit-category', category })}
        aria-label={`Modifier la catégorie ${category.name}`}
      >
        <Edit2 className="h-4 w-4" />
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setDialog({ kind: 'delete-category', category })}
        aria-label={`Supprimer la catégorie ${category.name}`}
      >
        <Trash2 className="h-4 w-4 text-destructive" />
      </Button>
    </div>
  );

  const categoryHeader = (category: BudgetCategory, count: number) => (
    <div className="flex items-center justify-between">
      <h2 className="text-2xl font-semibold capitalize flex items-center space-x-2 min-w-0">
        <span className="min-w-0 break-words">{category.name}</span>
        <Badge className={categoryColor(category.type)}>{count}</Badge>
      </h2>
      {categoryActions(category)}
    </div>
  );

  const budgetGrid = (budgets: BudgetReference[], as: 'h3' | 'h4'): ReactNode => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {budgets.map((budget) => (
        <BudgetReferenceCard
          key={budget.id}
          budget={budget}
          as={as}
          onEdit={() => setDialog({ kind: 'edit-budget', budget })}
          onDelete={() => setDialog({ kind: 'delete-budget', budget })}
        />
      ))}
    </div>
  );

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <PageTitle>Budgets de référence</PageTitle>
          <p className="text-muted-foreground">Gérez vos budgets de référence par catégorie</p>
        </div>
        <div className="text-right space-y-1">
          <p className="text-sm text-muted-foreground">Total des budgets</p>
          <p className="text-2xl font-bold">{formatAmount(totalOf(references))}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {categories.map((category) => {
          const budgets = budgetsOf(category.id);
          return (
            <Card key={category.id} className="relative group">
              <CardContent className="pt-6">
                <div className="text-center space-y-2">
                  <div className="flex items-center justify-center gap-2">
                    <Badge
                      className={`${categoryColor(category.type)} min-w-0 shrink whitespace-normal`}
                    >
                      {category.name}
                    </Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDialog({ kind: 'edit-category', category })}
                      aria-label={`Modifier la catégorie ${category.name}`}
                      className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity"
                    >
                      <Edit2 className="h-3 w-3" />
                    </Button>
                  </div>
                  <p className="text-2xl font-bold">{formatAmount(totalOf(budgets))}</p>
                  <p className="text-xs text-muted-foreground">
                    {budgets.length} budget{plural(budgets.length)}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="space-y-8">
        {groups.map(({ category, budgets, subCategories }) => (
          <div key={category.id} className="space-y-4">
            {categoryHeader(category, budgets.length)}
            {budgets.length > 0 && budgetGrid(budgets, 'h3')}
            {subCategories.map((group) => (
              <div key={group.category.id} className="space-y-3 ml-6 pl-4 border-l-2 border-muted">
                <div className="flex items-center gap-2">
                  <CornerDownRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <h3 className="text-xl font-medium capitalize text-muted-foreground flex items-center space-x-2">
                    <span>{group.category.name}</span>
                    <Badge className={categoryColor(group.category.type)} variant="outline">
                      {group.budgets.length}
                    </Badge>
                  </h3>
                  {categoryActions(group.category, 'flex gap-2 ml-auto')}
                </div>
                {budgetGrid(group.budgets, 'h4')}
              </div>
            ))}
          </div>
        ))}

        {emptyCategories.map((category) => (
          <div key={category.id} className="space-y-4">
            {categoryHeader(category, 0)}
            <Card>
              <CardContent className="py-8 text-center">
                <p className="text-muted-foreground">Aucun budget dans cette catégorie</p>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>

      {groups.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <Plus className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-lg font-semibold mb-2">Aucun budget de référence</h2>
            <p className="text-muted-foreground">
              Utilisez le bouton flottant pour ajouter vos premiers budgets de référence.
            </p>
          </CardContent>
        </Card>
      )}

      <Dialog open={dialog?.kind === 'edit-budget'} onOpenChange={close}>
        <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Modifier le budget de référence</DialogTitle>
          </DialogHeader>
          {dialog?.kind === 'edit-budget' && (
            <EditBudgetForm budget={dialog.budget} onClose={close} />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={dialog?.kind === 'delete-budget'} onOpenChange={close}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer le budget de référence</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer ce budget de référence ? Cette action est
              irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => dialog?.kind === 'delete-budget' && deleteBudget(dialog.budget)}
              className="bg-destructive text-destructive-foreground"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={dialog?.kind === 'delete-category'} onOpenChange={close}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Supprimer la catégorie
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                {dialog?.kind === 'delete-category' && (
                  <CategoryDeletionDetails category={dialog.category} />
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => dialog?.kind === 'delete-category' && deleteCategory(dialog.category)}
              className="bg-destructive text-destructive-foreground"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={dialog?.kind === 'edit-category'} onOpenChange={close}>
        <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Modifier la catégorie</DialogTitle>
          </DialogHeader>
          {dialog?.kind === 'edit-category' && (
            <EditCategoryForm category={dialog.category} onClose={close} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
