import type { BudgetCategory, BudgetReference } from './types';

export const DEFAULT_CATEGORIES: BudgetCategory[] = [
  { id: 'cat_courant', name: 'Frais Fixes', type: 'courant', isDefault: true, color: '#3b82f6' },
  {
    id: 'cat_mensuel',
    name: 'Frais Mensuels',
    type: 'mensuel',
    isDefault: true,
    color: '#8b5cf6',
  },
  { id: 'cat_annuel', name: 'Frais Annuels', type: 'annuel', isDefault: true, color: '#f59e0b' },
  { id: 'cat_epargne', name: 'Épargne', type: 'epargne', isDefault: true, color: '#10b981' },
];

export const EXAMPLE_BUDGETS: Omit<BudgetReference, 'id'>[] = [
  { name: 'Alimentation & Courses', amount: 400, categoryId: 'cat_courant' },
  { name: 'Transport', amount: 100, categoryId: 'cat_courant' },
  { name: 'Loisirs & Sorties', amount: 150, categoryId: 'cat_mensuel' },
  { name: 'Vêtements', amount: 80, categoryId: 'cat_mensuel' },
  { name: 'Santé & Bien-être', amount: 50, categoryId: 'cat_mensuel' },
  { name: 'Vacances', amount: 300, categoryId: 'cat_annuel' },
  { name: 'Cadeaux', amount: 50, categoryId: 'cat_annuel' },
  { name: 'Épargne mensuelle', amount: 200, categoryId: 'cat_epargne' },
];
