import { describe, expect, it } from 'vitest';
import { findDuplicates, sortByUsage } from './budget';
import { ofMonth, shiftMonth, todayInput } from './dates';
import { appState, expense, monthly, reference } from './fixtures';
import { groupedTotals, splitEvenly } from './grouped';
import { expensesOfMonth, filterEntries } from './search';
import type { MonthlyBudget } from './types';

describe('dates', () => {
  it('décale les mois en changeant d’année', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });
  it('donne la date locale', () => {
    expect(todayInput(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  });
  it('élide devant une voyelle', () => {
    expect(ofMonth('2026-01')).toBe('de janvier 2026');
    expect(ofMonth('2026-08')).toBe("d'août 2026");
  });
});

it('partage un montant avec la personne qui a payé, au centime', () => {
  expect(splitEvenly(100, 2)).toBe(33.33);
});

it('déduit seulement les remboursements payés', () => {
  const item = { debtorUserId: '', debtorUserName: '' };
  expect(
    groupedTotals(90, [
      { ...item, id: '1', amountDue: 30, isPaid: true },
      { ...item, id: '2', amountDue: 30, isPaid: false },
    ]),
  ).toEqual({ amount: 60, remainingAmount: 60, groupedStatus: 'en_cours' });
});

describe('doublons', () => {
  const find = (budgets: MonthlyBudget[], ...months: string[]) =>
    findDuplicates(budgets, 10, months).map((item) => item.id);

  it('compare au mois en cours et au précédent, sans les dépenses supprimées', () => {
    const budgets = [
      monthly('2025-11', 100, [expense({ id: 'ancienne', date: '2025-11-30' })]),
      monthly('2025-12', 100, [expense({ id: 'precedent', date: '2025-12-31' })]),
      monthly('2026-01', 100, [
        expense({ id: 'en-cours' }),
        expense({ id: 'supprimee', deletedAt: 1 }),
        expense({ id: 'autre-montant', amount: 11 }),
      ]),
    ];
    expect(find(budgets, '2026-01')).toEqual(['en-cours', 'precedent']);
  });
  it('trouve une dépense datée d’un autre mois que son budget', () => {
    const budgets = [monthly('2026-03', 100, [expense()])];
    expect(find(budgets, '2026-01')).toEqual(['e1']);
    expect(find(budgets, '2026-03')).toEqual(['e1']);
    expect(find(budgets, '2026-06')).toEqual([]);
  });
  it('compare le montant saisi d’une dépense en partie remboursée', () => {
    const budgets = [
      monthly('2026-01', 100, [expense({ amount: 4, isGrouped: true, originalAmount: 10 })]),
    ];
    expect(find(budgets, '2026-01')).toEqual(['e1']);
  });
});

it('trie les budgets par usage, puis par nom', () => {
  const state = appState({
    budgetReferences: [
      reference({ id: 'z', name: 'Zoo' }),
      reference({ id: 'e', name: 'Épargne' }),
      reference(),
    ],
    monthlyBudgets: [monthly('2026-01', 100, [expense()])],
  });
  expect(sortByUsage(state).map((item) => item.id)).toEqual(['b1', 'e', 'z']);
});

it('cherche dans la description, le montant, l’auteur, le budget et la catégorie', () => {
  const state = appState({
    monthlyBudgets: [monthly('2026-01', 100, [expense({ amount: 12.5 })])],
  });
  const entries = expensesOfMonth(state.monthlyBudgets, '2026-01');
  const count = (query: string) => filterEntries(state, entries, query, () => '15 janv.').length;
  for (const query of ['march', '12,5', '12.5', 'test un', 'courses', 'fixes', 'janv']) {
    expect(count(query), query).toBe(1);
  }
  expect(count('absent')).toBe(0);
});
