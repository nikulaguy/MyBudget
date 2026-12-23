import { expect, it } from 'vitest';
import { diagnoseMonth } from './diagnostic';
import { appState, category, expense, monthly, reference } from './fixtures';
import { reducer } from './reducer';

it('trouve les écarts, et la réparation les supprime', () => {
  const state = appState({
    budgetCategories: [category({ allowCarryover: true })],
    budgetReferences: [reference(), reference({ id: 'b2', deletedAt: 1 })],
    currentMonth: '2026-02',
    monthlyBudgets: [
      monthly('2026-01', 100),
      {
        ...monthly('2026-02', 100, [expense({ budgetMonth: '2026-02' })]),
        baseAmount: 100,
        currentAmount: 5,
      },
      monthly('2026-02', 40, [], 'b2'),
      monthly('2026-02', 0, [], 'inconnu'),
    ],
  });
  const types = (data: typeof state) => diagnoseMonth(data, '2026-02').map((issue) => issue.type);
  expect(types(state)).toEqual(['misplaced-expense', 'initial-amount', 'balance', 'orphan']);
  // Une dépense datée d'un autre mois est normale : elle reste signalée.
  expect(types(reducer(state, { type: 'REPAIR_MONTH', payload: '2026-02' }))).toEqual([
    'misplaced-expense',
  ]);
});
