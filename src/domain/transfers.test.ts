import { expect, it } from 'vitest';
import { appState, category, expense, monthly, reference } from './fixtures';
import { mergeData } from './merge';
import { reducer } from './reducer';
import { displayedAmounts, transferList } from './transfers';
import type { AppState, Expense } from './types';

const savings = reference({
  id: 'l1',
  name: 'Livret',
  categoryId: 'c',
  linkedBudgetType: 'mensuel',
});
const state = (january: Expense[] = [], february: Expense[] = []) =>
  appState({
    currentMonth: '2027-02',
    budgetCategories: [
      category({ id: 'm', type: 'mensuel' }),
      category({ id: 'a', type: 'annuel' }),
      category({ id: 'c', type: undefined, allowCarryover: true }),
    ],
    budgetReferences: [
      reference({ id: 'b1', categoryId: 'm' }),
      reference({ id: 'b2', categoryId: 'm' }),
      reference({ id: 'b3', categoryId: 'a' }),
      savings,
    ],
    monthlyBudgets: [
      monthly('2026-12', 100, [expense({ id: 'ancien' })]),
      monthly('2027-01', 100, january),
      monthly('2027-02', 100, february),
      monthly('2027-01', 200, [], 'l1'),
      monthly('2027-02', 400, [], 'l1'),
    ],
  });
const amounts = (data: AppState, month = '2027-02') => displayedAmounts(data, savings, month);
const transfer = (data: AppState, expenseId: string, month: string, isTransferred = true) =>
  reducer(data, {
    type: 'SET_TRANSFERRED',
    payload: { expenseId, budgetReferenceId: 'b1', month, isTransferred },
  });

it('déduit les dépenses du livret et les reporte au mois suivant', () => {
  const data = state([expense({ id: 'x', amount: 60 })], [expense({ id: 'y', amount: 15 })]);
  expect(amounts(data, '2027-01')).toEqual({
    initialAmount: 200,
    currentAmount: 140,
    toTransfer: 60,
  });
  expect(amounts(data)).toEqual({ initialAmount: 340, currentAmount: 325, toTransfer: 75 });
});

it('ignore ajouts, ajustements, dépenses supprimées et autres catégories', () => {
  const data = state([
    expense({ id: '1', isAddition: true }),
    expense({ id: '2', description: 'RAZ' }),
    expense({ id: '3', description: 'Solde de départ' }),
    expense({ id: '4', deletedAt: 1 }),
  ]);
  data.monthlyBudgets.push(monthly('2027-01', 100, [expense({ id: '5' })], 'b3'));
  expect(transferList(data, savings, '2027-02')).toEqual({ entries: [], total: 0 });
});

it('le virement change le total à virer, pas les soldes', () => {
  const before = state([expense({ id: 'x', amount: 60 })]);
  const after = transfer(before, 'x', '2027-01');
  expect(amounts(after)).toEqual({ ...amounts(before), toTransfer: 0 });
  expect(after.monthlyBudgets[1].currentAmount).toBe(before.monthlyBudgets[1].currentAmount);
  expect(amounts(transfer(after, 'x', '2027-01', false)).toTransfer).toBe(60);
});

it('ne redemande que la différence si le montant augmente après le virement', () => {
  const data = transfer(state([expense({ id: 'x', amount: 60 })]), 'x', '2027-01');
  const [paid] = data.monthlyBudgets[1].expenses;
  const change = (amount: number) =>
    reducer(data, {
      type: 'UPDATE_EXPENSE',
      payload: { expense: { ...paid, amount }, budgetReferenceId: 'b1', month: '2027-01' },
    });
  expect(amounts(change(80)).toTransfer).toBe(20);
  expect(amounts(change(40)).toTransfer).toBe(0);
});

it('garde le virement dans le même livret et l’oublie en changeant de livret', () => {
  const data = transfer(state([expense({ id: 'x' })]), 'x', '2027-01');
  const [paid] = data.monthlyBudgets[1].expenses;
  const move = (toBudgetId: string) =>
    reducer(data, {
      type: 'MOVE_EXPENSE',
      payload: { expense: paid, fromBudgetId: 'b1', toBudgetId, month: '2027-01' },
    }).monthlyBudgets.find((item) => item.id === `${toBudgetId}-2027-01`)!.expenses[0];
  expect(move('b2').transferredAmount).toBe(10);
  expect(move('b3')).not.toHaveProperty('transferredAmount');
});

it('fusionne un virement avec une dépense ajoutée ailleurs', () => {
  const base = state([expense({ id: 'x', amount: 60 })]);
  const local = transfer(base, 'x', '2027-01');
  const server = reducer(base, {
    type: 'ADD_EXPENSE',
    payload: expense({ id: 'z', amount: 5, budgetMonth: '2027-01' }),
  });
  const merged = { ...base, ...mergeData(base, local, server) };
  expect(amounts(merged)).toEqual({ initialAmount: 335, currentAmount: 335, toTransfer: 5 });
});
