import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { annualRemaining } from './annual';
import { appState, category, expense, monthly, reference } from './fixtures';

const budget = reference({ amount: 20 });
const start = expense({ id: 's', amount: 10.07, isAddition: true });
const state = (type: 'mensuel' | 'courant' = 'mensuel') =>
  appState({
    budgetCategories: [category({ type, allowCarryover: true })],
    budgetReferences: [budget],
    monthlyBudgets: [monthly('2027-01', 20, [start])],
  });

const displayed = ['2027-01', '2027-02', '2027-12'];
const remaining = (data: ReturnType<typeof state>) =>
  displayed.map((month) => annualRemaining(data, budget, month));

beforeEach(() => void vi.useFakeTimers({ now: new Date(2026, 11, 23) }));
afterEach(() => void vi.useRealTimers());

it('compte le solde de départ et ne dépend pas du mois affiché', () => {
  const data = state();
  expect(remaining(data)).toEqual([250.07, 250.07, 250.07]);
  // Un mois créé avec un ancien montant ne change rien.
  data.monthlyBudgets.push(monthly('2027-02', 300));
  expect(remaining(data)).toEqual([250.07, 250.07, 250.07]);
});

it("retire les dépenses de l'année, quel que soit leur mois", () => {
  const data = state();
  data.monthlyBudgets.push(monthly('2027-02', 50.07, [expense({ amount: 5 })]));
  data.monthlyBudgets.push(monthly('2028-01', 20, [expense({ amount: 9 })]));
  expect(remaining(data)).toEqual([245.07, 245.07, 245.07]);
  vi.setSystemTime(new Date(2027, 1, 10));
  expect(remaining(data)).toEqual([245.07, 245.07, 245.07]);
});

it('ne concerne que les catégories de frais mensuels et annuels', () => {
  expect(annualRemaining(state('courant'), budget, '2027-01')).toBeUndefined();
});
