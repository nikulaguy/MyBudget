import type { BudgetType } from './types';

export const BUDGET_TYPES: BudgetType[] = ['courant', 'mensuel', 'annuel', 'epargne'];

export const TYPE_LABELS: Record<BudgetType, string> = {
  courant: 'Courant',
  mensuel: 'Mensuel',
  annuel: 'Annuel',
  epargne: 'Épargne',
};

/** Budgets qu'un livret peut financer, après le mot « budgets ». */
export const LINKED_TYPE_LABELS: Record<BudgetType, string> = {
  courant: 'courants',
  mensuel: 'mensuels',
  annuel: 'annuels',
  epargne: "d'épargne",
};
