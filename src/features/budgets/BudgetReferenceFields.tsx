import { Link2, Lock } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { FIELD } from '@/features/expenses/fields';

const NOT_LINKED = '_none';

export interface BudgetForm {
  name: string;
  amount: string;
  categoryId: string;
  linkedBudgetType: BudgetType | '';
}

export const EMPTY_BUDGET: BudgetForm = {
  name: '',
  amount: '',
  categoryId: '',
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
  /** Choix de la poche financée. Absent à l'ajout : un livret se déclare en modifiant le budget. */
  linked?: {
    help: (label: string) => string;
    amountHelp: (label: string) => string;
  };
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
  const linkedType = form.linkedBudgetType;
  const linkedLabel = linkedType && LINKED_TYPE_LABELS[linkedType];
  const amountHelp = (linkedLabel && texts.linked?.amountHelp(linkedLabel)) || texts.amountHelp;

  return (
    <>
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

      {texts.linked && (
        <div className="space-y-2 min-w-0">
          <Label htmlFor="budget-linked-type" className="flex items-center gap-1">
            <Link2 className="h-4 w-4" />
            Ce budget est un livret qui finance :
          </Label>
          <Select
            value={linkedType || NOT_LINKED}
            onValueChange={(value) =>
              onChange({
                ...form,
                linkedBudgetType: value === NOT_LINKED ? '' : (value as BudgetType),
              })
            }
          >
            <SelectTrigger id="budget-linked-type" className={FIELD}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NOT_LINKED}>Aucune poche : budget classique</SelectItem>
              {BUDGET_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  <span className="flex items-center gap-2">
                    <Link2 className="h-3 w-3" />
                    {LINKED_TYPE_LABELS[type]}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {linkedLabel && (
            <p className="text-xs text-muted-foreground p-2 bg-muted rounded">
              {texts.linked.help(linkedLabel)}
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="budget-amount" className="flex items-center gap-2">
          {texts.amount}
          {linkedType && (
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
          value={linkedType ? linkedAmount(state, linkedType, budgetId).toFixed(2) : form.amount}
          onChange={(event) => onChange({ ...form, amount: event.target.value })}
          placeholder="0.00"
          required={!linkedType}
          disabled={!!linkedType}
          aria-describedby={amountHelp ? 'budget-amount-help' : undefined}
          className={`${FIELD} ${linkedType ? 'bg-muted cursor-not-allowed' : ''}`}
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
    const { linkedBudgetType, categoryId } = form;
    const name = form.name.trim();
    if (!name || !categoryId || (!linkedBudgetType && !form.amount)) return null;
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
