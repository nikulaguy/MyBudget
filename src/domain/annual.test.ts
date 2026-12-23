import { expect, it } from 'vitest';
import { annualAmounts } from './annual';
import { appState, category, expense, monthly, reference } from './fixtures';

const budget = reference({ amount: 20 });
const state = (expenses = [expense({ amount: 5 })], type: 'mensuel' | 'courant' = 'mensuel') =>
  appState({
    budgetCategories: [category({ type, allowCarryover: true })],
    budgetReferences: [budget],
    monthlyBudgets: [
      monthly('2025-12', 20, [expense({ id: 'old', amount: 9 })]),
      monthly('2026-01', 31, expenses),
      monthly('2026-02', 46, [expense({ id: 'e2', amount: 10 })]),
    ],
  });

it("retire de douze mois de budget les dépenses de l'année affichée", () => {
  expect(annualAmounts(state(), budget, '2026-02')).toEqual({ total: 240, remaining: 225 });
  expect(annualAmounts(state(), budget, '2025-12')).toEqual({ total: 240, remaining: 231 });
  expect(annualAmounts(state(), budget, '2027-01')).toEqual({ total: 240, remaining: 240 });
});

it('compte les remboursements, pas les écritures supprimées ni les ajustements de solde', () => {
  const data = state([
    expense({ amount: 5 }),
    expense({ id: 'a', amount: 2, isAddition: true, description: 'Mutuelle' }),
    expense({ id: 'b', amount: 7, deletedAt: 1 }),
    expense({ id: 'c', amount: 300, description: 'Raz' }),
    expense({ id: 'd', amount: 30, isAddition: true, description: 'Solde de départ' }),
    expense({ id: 'e', amount: 1, description: 'Razeto' }),
  ]);
  expect(annualAmounts(data, budget, '2026-01')?.remaining).toBe(226);
});

it('ne concerne que les catégories de frais mensuels et annuels', () => {
  expect(annualAmounts(state([], 'courant'), budget, '2026-01')).toBeUndefined();
});
