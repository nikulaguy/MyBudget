import type { BudgetType } from './types';

export const BUDGET_TYPES: BudgetType[] = ['courant', 'mensuel', 'annuel', 'epargne'];

export const TYPE_LABELS: Record<BudgetType, string> = {
  courant: 'Courant',
  mensuel: 'Mensuel',
  annuel: 'Annuel',
  epargne: 'Épargne',
};

/** Poches auxquelles un budget peut être lié. */
export const LINKED_TYPE_LABELS: Record<BudgetType, string> = {
  courant: 'Frais Fixes',
  mensuel: 'Frais Mensuels',
  annuel: 'Frais Annuels',
  epargne: 'Épargne',
};
