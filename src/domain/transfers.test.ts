import { expect, it } from 'vitest';
import { appState, category, expense as anyExpense, monthly, reference } from './fixtures';
import { mergeData } from './merge';
import { reducer } from './reducer';
import { displayedAmounts, transferList } from './transfers';
import type { AppState, Expense } from './types';

const at = (time: string, id = 'x') => `exp-${Date.parse(time)}-${id}`;
const key = (id: string) => at('2026-12-30T10:00:00Z', id);
/** Dépense saisie après le début du suivi. */
const expense = ({ id = 'x', ...over }: Partial<Expense> = {}) =>
  anyExpense({ ...over, id: key(id) });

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
      monthly('2026-12', 100),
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
    payload: { expenseId: key(expenseId), budgetReferenceId: 'b1', month, isTransferred },
  });

it('déduit les dépenses du livret et les reporte au mois suivant', () => {
  const data = state([expense({ id: 'x', amount: 60 })], [expense({ id: 'y', amount: 15 })]);
  expect(amounts(data, '2027-01')).toEqual({
    initialAmount: 200,
    currentAmount: 140,
    toTransfer: 60,
    toDeposit: 0,
  });
  expect(amounts(data)).toEqual({
    initialAmount: 340,
    currentAmount: 325,
    toTransfer: 75,
    toDeposit: 0,
  });
});

it('ne déduit que les dépenses des mois reportés selon le début du report', () => {
  const data = state([expense({ id: 'x', amount: 60 })], [expense({ id: 'y', amount: 15 })]);
  data.budgetCategories[2].carryoverFrom = '2027-02';
  data.monthlyBudgets[0].expenses = [expense({ id: 'z', amount: 30 })];
  expect(amounts(data, '2027-01')).toMatchObject({ initialAmount: 200, currentAmount: 140 });
  expect(amounts(data)).toMatchObject({ initialAmount: 340, currentAmount: 325 });
});

it('ignore ajustements, dépenses supprimées et autres catégories', () => {
  const data = state([
    expense({ id: '1', isAddition: true, description: 'RAZ' }),
    expense({ id: '2', description: 'RAZ' }),
    expense({ id: '3', description: 'Solde de départ' }),
    expense({ id: '4', deletedAt: 1 }),
  ]);
  data.monthlyBudgets.push(monthly('2027-01', 100, [expense({ id: '5' })], 'b3'));
  expect(transferList(data, savings, '2027-02')).toEqual({
    entries: [],
    toTransfer: 0,
    toDeposit: 0,
  });
});

it('ne suit que les dépenses saisies depuis le début du suivi, quelle que soit leur date', () => {
  const january = '2027-01-03T00:00:00.000Z';
  const old = anyExpense({ id: at('2026-12-23T14:00:00Z'), date: january, lastModified: 2e12 });
  const recent = anyExpense({ id: at('2026-12-24T12:20:00Z'), date: '2026-12-01', amount: 7 });
  expect(amounts(state([old, recent]), '2027-01')).toEqual({
    initialAmount: 200,
    currentAmount: 193,
    toTransfer: 7,
    toDeposit: 0,
  });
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
  expect(amounts(merged)).toEqual({
    initialAmount: 335,
    currentAmount: 335,
    toTransfer: 5,
    toDeposit: 0,
  });
});

it('ajoute au livret l’argent ajouté à ses budgets et le reporte au mois suivant', () => {
  const data = state(
    [expense({ id: 'x', amount: 60 }), expense({ id: 'y', amount: 25, isAddition: true })],
    [expense({ id: 'z', amount: 15, isAddition: true })],
  );
  expect(amounts(data, '2027-01')).toEqual({
    initialAmount: 200,
    currentAmount: 165,
    toTransfer: 60,
    toDeposit: 25,
  });
  expect(amounts(data)).toEqual({
    initialAmount: 365,
    currentAmount: 380,
    toTransfer: 60,
    toDeposit: 40,
  });
  expect(transferList(data, savings, '2027-02').entries).toHaveLength(3);

  const done = transfer(data, 'y', '2027-01');
  expect(amounts(done)).toEqual({ ...amounts(data), toDeposit: 15 });
});

it('ne suit que les ajouts saisis depuis le début de leur suivi', () => {
  const addition = (time: string, amount: number) =>
    anyExpense({ id: at(time), amount, isAddition: true });
  const data = state([addition('2026-12-29T09:00:00Z', 50), addition('2026-12-29T09:13:00Z', 7)]);
  expect(amounts(data, '2027-01')).toMatchObject({ currentAmount: 207, toDeposit: 7 });
});

it('oublie le virement d’une dépense changée en ajout', () => {
  const data = transfer(state([expense({ id: 'x', amount: 60 })]), 'x', '2027-01');
  const changed = { ...data.monthlyBudgets[1].expenses[0], isAddition: true };
  const updated = reducer(data, {
    type: 'UPDATE_EXPENSE',
    payload: { expense: changed, budgetReferenceId: 'b1', month: '2027-01' },
  });
  const moved = reducer(data, {
    type: 'MOVE_EXPENSE',
    payload: { expense: changed, fromBudgetId: 'b1', toBudgetId: 'b2', month: '2027-01' },
  });
  for (const next of [updated, moved])
    expect(amounts(next)).toMatchObject({ toTransfer: 0, toDeposit: 60 });
});

it('garde un virement coché ailleurs pendant la modification de la dépense', () => {
  const opened = expense({ id: 'v', amount: 10 });
  const before = state([], [{ ...opened, transferredAmount: 10 }]);
  const after = reducer(before, {
    type: 'UPDATE_EXPENSE',
    payload: {
      expense: { ...opened, description: 'Corrigée' },
      budgetReferenceId: 'b1',
      month: '2027-02',
    },
  });
  const saved = after.monthlyBudgets.find(
    (item) => item.budgetReferenceId === 'b1' && item.month === '2027-02',
  )!.expenses[0];
  expect(saved).toMatchObject({ description: 'Corrigée', transferredAmount: 10 });
});
