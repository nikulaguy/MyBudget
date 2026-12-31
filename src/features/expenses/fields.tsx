import type { ComponentProps, ReactNode } from 'react';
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
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { findCategory } from '@/domain/budget';
import type { BudgetReference } from '@/domain/types';

/** Hauteur de 48 px et texte de 16 px : cible tactile confortable, pas de zoom sur iOS. */
export const FIELD = 'min-h-[48px] text-[max(1rem,16px)] md:text-[max(1rem,16px)]';

export function BudgetSelect({
  id,
  budgets,
  value,
  onChange,
  describe,
}: {
  id: string;
  budgets: BudgetReference[];
  value: string;
  onChange: (budgetId: string) => void;
  describe: (budget: BudgetReference, categoryName: string) => string;
}) {
  const { state } = useApp();
  return (
    <div className="space-y-2 min-w-0">
      <Label htmlFor={id}>Budget *</Label>
      {budgets.length === 0 ? (
        <div className="p-4 bg-muted rounded-md text-sm text-muted-foreground">
          Aucun budget disponible. Veuillez créer un budget de référence d'abord.
        </div>
      ) : (
        <Select value={value} onValueChange={onChange} required>
          <SelectTrigger id={id} className={FIELD}>
            <SelectValue placeholder="Sélectionner un budget" />
          </SelectTrigger>
          <SelectContent>
            {budgets.map((budget) => (
              <SelectItem key={budget.id} value={budget.id}>
                {describe(
                  budget,
                  findCategory(state.budgetCategories, budget)?.name ?? 'Aucune catégorie',
                )}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

function Help({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-sm text-muted-foreground">
      {children}
    </p>
  );
}

type FieldProps = {
  value: string;
  onChange: (value: string) => void;
  help?: string;
};

export function AmountField({
  value,
  onChange,
  help,
  label = 'Montant (€) *',
  isHelpSmall = false,
}: FieldProps & { label?: string; isHelpSmall?: boolean }) {
  return (
    <div className="space-y-2">
      <Label htmlFor="amount">{label}</Label>
      <Input
        id="amount"
        type="number"
        inputMode="decimal"
        step="0.01"
        min="0"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="0.00"
        required
        aria-describedby={help ? 'amount-help' : undefined}
        className={FIELD}
      />
      {help && (
        <p
          id="amount-help"
          className={`${isHelpSmall ? 'text-xs' : 'text-sm'} text-muted-foreground`}
        >
          {help}
        </p>
      )}
    </div>
  );
}

export function DescriptionField({
  value,
  onChange,
  help,
  placeholder = 'Description de la dépense...',
}: FieldProps & { placeholder?: string }) {
  return (
    <div className="space-y-2">
      <Label htmlFor="description">Description *</Label>
      <Textarea
        id="description"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required
        rows={3}
        aria-describedby={help ? 'description-help' : undefined}
        className="resize-none text-[max(1rem,16px)] md:text-[max(1rem,16px)]"
      />
      {help && <Help id="description-help">{help}</Help>}
    </div>
  );
}

export function DateField({ value, onChange, help }: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor="expense-date">Date *</Label>
      <Input
        id="expense-date"
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required
        aria-describedby={help ? 'date-help' : undefined}
        className={FIELD}
      />
      {help && <Help id="date-help">{help}</Help>}
    </div>
  );
}

export function AdditionSwitch(
  props: Pick<ComponentProps<typeof Switch>, 'checked' | 'onCheckedChange'>,
) {
  return (
    <div className="flex items-center justify-between py-2 px-1 rounded-md border border-transparent hover:border-muted transition-colors">
      <Label htmlFor="is-addition" className="text-sm text-muted-foreground cursor-pointer flex-1">
        Ajouter de l'argent au budget
      </Label>
      <Switch id="is-addition" {...props} />
    </div>
  );
}
