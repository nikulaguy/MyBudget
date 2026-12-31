import { useState, type FormEvent } from 'react';
import { useApp } from '@/app/AppContext';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { RequiredNote } from '@/components/ui/required-note';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { activeOnly, createId } from '@/domain/budget';
import { TYPE_LABELS } from '@/domain/labels';
import { FIELD } from '@/features/expenses/fields';
import { CarryoverSwitch } from './CarryoverSwitch';

const EMPTY = { name: '', level: 'main', parentId: '', allowCarryover: false };

export function AddCategoryDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { state, dispatch } = useApp();
  const [form, setForm] = useState(EMPTY);
  const mainCategories = activeOnly(state.budgetCategories).filter((item) => !item.parentId);

  const close = () => {
    setForm(EMPTY);
    onOpenChange(false);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    const isSub = form.level === 'sub';
    const parent = isSub ? mainCategories.find((item) => item.id === form.parentId) : undefined;
    if (!open || !name || (isSub && !parent)) return;
    dispatch({
      type: 'ADD_BUDGET_CATEGORY',
      payload: {
        id: createId('cat'),
        name,
        allowCarryover: form.allowCarryover,
        ...(parent && { type: parent.type, parentId: parent.id }),
      },
    });
    close();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Ajouter une catégorie</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 min-w-0">
          <RequiredNote />
          <div className="space-y-3">
            <p id="category-level" className="text-lg leading-none font-semibold">
              Type de catégorie *
            </p>
            <RadioGroup
              aria-labelledby="category-level"
              value={form.level}
              onValueChange={(level) => setForm({ ...form, level })}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="main" id="main" />
                <Label htmlFor="main" className="cursor-pointer">
                  Catégorie principale
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="sub" id="sub" />
                <Label htmlFor="sub" className="cursor-pointer">
                  Sous-catégorie
                </Label>
              </div>
            </RadioGroup>
          </div>

          <div className="space-y-2">
            <Label htmlFor="category-name">Nom de la catégorie *</Label>
            <Input
              id="category-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Nom de la catégorie..."
              required
              autoFocus
              className={FIELD}
            />
          </div>

          {form.level === 'sub' && (
            <div className="space-y-2 min-w-0">
              <Label htmlFor="parent-category">Catégorie parente *</Label>
              <Select
                value={form.parentId}
                onValueChange={(parentId) => setForm({ ...form, parentId })}
                required
              >
                <SelectTrigger id="parent-category" className={FIELD}>
                  <SelectValue placeholder="Sélectionner une catégorie" />
                </SelectTrigger>
                <SelectContent>
                  {mainCategories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                      {category.type ? ` (${TYPE_LABELS[category.type]})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <CarryoverSwitch
            checked={form.allowCarryover}
            onChange={(allowCarryover) => setForm({ ...form, allowCarryover })}
          />

          <DialogFooter>
            <Button type="button" variant="outline" size="touch" onClick={close}>
              Annuler
            </Button>
            <Button type="submit" size="touch">
              Créer la catégorie
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
