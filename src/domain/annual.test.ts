import { expect, it } from 'vitest';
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

it('ajoute au reste du mois le budget des mois suivants', () => {
  expect(annualRemaining(state(), budget, '2027-01')).toBe(250.07);
  expect(annualRemaining(state(), budget, '2027-12')).toBe(20);
});

it("donne le même reste quel que soit le mois affiché, dépenses d'un autre mois comprises", () => {
  const data = state();
  data.monthlyBudgets.push(monthly('2027-02', 50.07, [expense({ amount: 5 })]));
  data.monthlyBudgets.push(monthly('2028-01', 20, [expense({ amount: 9 })]));
  expect(annualRemaining(data, budget, '2027-01')).toBe(245.07);
  expect(annualRemaining(data, budget, '2027-02')).toBe(245.07);
});

it('ne concerne que les catégories de frais mensuels et annuels', () => {
  expect(annualRemaining(state('courant'), budget, '2027-01')).toBeUndefined();
});
