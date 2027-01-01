import { Lock } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RequiredNote } from '@/components/ui/required-note';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { activeOnly, linkedAmount } from '@/domain/budget';
import { BUDGET_TYPES, LINKED_TYPE_LABELS } from '@/domain/labels';
import type { BudgetReference, BudgetType } from '@/domain/types';
import { isSavingsBudget } from '@/domain/transfers';
import { FIELD } from '@/features/expenses/fields';
import { SwitchField } from './SwitchField';

export interface BudgetForm {
  name: string;
  amount: string;
  categoryId: string;
  isSavings: boolean;
  linkedBudgetType: BudgetType | '';
}

export const EMPTY_BUDGET: BudgetForm = {
  name: '',
  amount: '',
  categoryId: '',
  isSavings: false,
  linkedBudgetType: '',
};

/** Textes propres à l'ajout et à la modification. */
export interface BudgetFormTexts {
  name: string;
  namePlaceholder?: string;
  nameHelp?: string;
  category: string;
  amount: string;
  amountHelp?: string;
  linkedType: string;
}

export function BudgetReferenceFields({
  form,
  onChange,
  budgetId,
  texts,
}: {
  form: BudgetForm;
  onChange: (form: BudgetForm) => void;
  /** Budget modifié, exclu de la somme de sa propre poche. */
  budgetId?: string;
  texts: BudgetFormTexts;
}) {
  const { state } = useApp();
  const categories = activeOnly(state.budgetCategories);
  const { isSavings, linkedBudgetType: linkedType } = form;
  const amountHelp = isSavings ? undefined : texts.amountHelp;

  return (
    <>
      <RequiredNote />
      <div className="space-y-2">
        <Label htmlFor="budget-name">{texts.name}</Label>
        <Input
          id="budget-name"
          value={form.name}
          onChange={(event) => onChange({ ...form, name: event.target.value })}
          placeholder={texts.namePlaceholder}
          required
          aria-describedby={texts.nameHelp ? 'budget-name-help' : undefined}
          className={FIELD}
        />
        {texts.nameHelp && (
          <p id="budget-name-help" className="text-xs text-muted-foreground">
            {texts.nameHelp}
          </p>
        )}
      </div>

      <div className="space-y-2 min-w-0">
        <Label htmlFor="budget-category">{texts.category}</Label>
        <Select
          value={form.categoryId}
          onValueChange={(value) => onChange({ ...form, categoryId: value })}
          required
        >
          <SelectTrigger id="budget-category" className={FIELD}>
            <SelectValue placeholder="Sélectionner une catégorie" />
          </SelectTrigger>
          <SelectContent>
            {categories.map((category) => {
              const parent = categories.find((item) => item.id === category.parentId);
              return (
                <SelectItem key={category.id} value={category.id}>
                  {category.parentId ? '  ↳ ' : ''}
                  {category.name}
                  {category.type ? ` (${category.type})` : ''}
                  {parent ? ` - ${parent.name}` : ''}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </div>

      <SwitchField
        id="budget-savings"
        label="Ce budget est un livret"
        help="Activez cette option si ce compte met de côté l'argent d'autres budgets, par exemple tous les budgets mensuels."
        checked={isSavings}
        onChange={(checked) => onChange({ ...form, isSavings: checked, linkedBudgetType: '' })}
      >
        {isSavings && (
          <div className="space-y-2 min-w-0">
            <Label htmlFor="budget-linked-type">{texts.linkedType}</Label>
            <Select
              value={linkedType}
              onValueChange={(value) =>
                onChange({ ...form, linkedBudgetType: value as BudgetType })
              }
              required
            >
              <SelectTrigger
                id="budget-linked-type"
                aria-describedby={linkedType ? 'budget-linked-type-help' : undefined}
                className={FIELD}
              >
                <SelectValue placeholder="Sélectionner les budgets" />
              </SelectTrigger>
              <SelectContent>
                {BUDGET_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    Budgets {LINKED_TYPE_LABELS[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {linkedType && (
              <p id="budget-linked-type-help" className="text-sm text-muted-foreground">
                Le montant du livret est la somme de tous les budgets{' '}
                {LINKED_TYPE_LABELS[linkedType]}. Il suit leurs changements.
                {isSavingsBudget({ linkedBudgetType: linkedType }) &&
                  ' Leurs dépenses sont aussi déduites du livret.'}
              </p>
            )}
          </div>
        )}
      </SwitchField>

      <div className="space-y-2">
        <Label htmlFor="budget-amount" className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {texts.amount}
          {isSavings && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Lock className="h-3 w-3" /> Calculé automatiquement
            </span>
          )}
        </Label>
        <Input
          id="budget-amount"
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          value={
            linkedType
              ? linkedAmount(state, linkedType, budgetId).toFixed(2)
              : isSavings
                ? ''
                : form.amount
          }
          onChange={(event) => onChange({ ...form, amount: event.target.value })}
          placeholder="0.00"
          required={!isSavings}
          disabled={isSavings}
          aria-describedby={amountHelp ? 'budget-amount-help' : undefined}
          className={`${FIELD} ${isSavings ? 'bg-muted cursor-not-allowed' : ''}`}
        />
        {amountHelp && (
          <p id="budget-amount-help" className="text-xs text-muted-foreground">
            {amountHelp}
          </p>
        )}
      </div>
    </>
  );
}

/** Budget prêt à enregistrer, ou `null` si le formulaire est incomplet. */
export function useBudgetFromForm() {
  const { state } = useApp();
  return (form: BudgetForm, base: Pick<BudgetReference, 'id'> & Partial<BudgetReference>) => {
    const { isSavings, linkedBudgetType, categoryId } = form;
    const name = form.name.trim();
    if (!name || !categoryId || !(isSavings ? linkedBudgetType : form.amount)) return null;
    const budget: BudgetReference = {
      ...base,
      name,
      categoryId,
      amount: linkedBudgetType
        ? linkedAmount(state, linkedBudgetType, base.id)
        : parseFloat(form.amount),
      linkedBudgetType: linkedBudgetType || undefined,
    };
    return budget;
  };
}
