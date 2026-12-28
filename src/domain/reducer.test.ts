import { describe, expect, it, vi } from 'vitest';
import { findMonthlyBudget } from './budget';
import { diagnoseMonth } from './diagnostic';
import { appState, category, expense, monthly, reference } from './fixtures';
import { reducer, type Action } from './reducer';
import type { AppState } from './types';

const run = (state: AppState, ...actions: Action[]) => actions.reduce(reducer, state);
const at = (state: AppState, month: string, id = 'b1') =>
  findMonthlyBudget(state.monthlyBudgets, id, month);
const carry = [category({ allowCarryover: true })];
const threeMonths = () =>
  appState({
    budgetCategories: carry,
    monthlyBudgets: [monthly('2026-01', 100), monthly('2026-02', 200), monthly('2026-03', 300)],
  });

describe('solde et suppression logique', () => {
  it('retire les dépenses, ajoute les ajouts et ignore les éléments supprimés', () => {
    const state = run(
      appState({ monthlyBudgets: [monthly('2026-01', 100)] }),
      { type: 'ADD_EXPENSE', payload: expense({ id: 'a', amount: 30 }) },
      { type: 'ADD_EXPENSE', payload: expense({ id: 'b', amount: 5, isAddition: true }) },
      { type: 'ADD_EXPENSE', payload: expense({ id: 'c', amount: 40 }) },
      {
        type: 'DELETE_EXPENSES',
        payload: { expenseIds: ['c'], budgetReferenceId: 'b1', month: '2026-01' },
      },
    );
    expect(at(state, '2026-01')?.currentAmount).toBe(75);
    expect(at(state, '2026-01')?.expenses).toHaveLength(3);
    expect(at(state, '2026-01')?.expenses[2].deletedAt).toBeTypeOf('number');
  });

  it("n'accumule pas d'erreur d'arrondi et n'affiche pas de zéro négatif", () => {
    const state = run(
      appState({ monthlyBudgets: [monthly('2026-01', 0.3)] }),
      { type: 'ADD_EXPENSE', payload: expense({ id: 'a', amount: 0.1 }) },
      { type: 'ADD_EXPENSE', payload: expense({ id: 'b', amount: 0.2 }) },
    );
    expect(Object.is(at(state, '2026-01')?.currentAmount, 0)).toBe(true);
  });

  it('supprime plusieurs dépenses en une fois', () => {
    const state = run(
      appState({
        monthlyBudgets: [monthly('2026-01', 100, [expense({ id: 'a' }), expense({ id: 'b' })])],
      }),
      {
        type: 'DELETE_EXPENSES',
        payload: { expenseIds: ['a', 'b'], budgetReferenceId: 'b1', month: '2026-01' },
      },
    );
    expect(at(state, '2026-01')?.currentAmount).toBe(100);
  });
});

describe('mois', () => {
  it('rattache la dépense au mois affiché, même si sa date est dans un autre mois', () => {
    const state = run(appState({ monthlyBudgets: [monthly('2026-01', 100)] }), {
      type: 'ADD_EXPENSE',
      payload: expense({ date: '2025-12-31T00:00:00.000Z' }),
    });
    expect(at(state, '2026-01')?.expenses[0].budgetMonth).toBe('2026-01');
  });

  it('crée le mois suivant avec le report, même négatif', () => {
    const state = run(
      appState({
        budgetCategories: carry,
        monthlyBudgets: [monthly('2026-01', 100, [expense({ amount: 130 })])],
      }),
      { type: 'NEXT_MONTH' },
    );
    expect(state.currentMonth).toBe('2026-02');
    expect(at(state, '2026-02')?.initialAmount).toBe(70);
  });

  it('crée le mois suivant sans report si la catégorie ne le permet pas', () => {
    const state = run(appState({ monthlyBudgets: [monthly('2026-01', 100)] }), {
      type: 'NEXT_MONTH',
    });
    expect(at(state, '2026-02')?.initialAmount).toBe(100);
  });

  it('crée un mois passé absent sans report et change d’année', () => {
    const state = run(
      appState({ budgetCategories: carry, monthlyBudgets: [monthly('2026-01', 100)] }),
      { type: 'PREV_MONTH' },
    );
    expect(state.currentMonth).toBe('2025-12');
    expect(at(state, '2025-12')?.initialAmount).toBe(100);
  });

  it('ne recrée pas les budgets supprimés', () => {
    const state = run(appState({ budgetReferences: [reference({ deletedAt: 1 })] }), {
      type: 'NEXT_MONTH',
    });
    expect(state.monthlyBudgets).toHaveLength(0);
  });
});

describe('report en chaîne', () => {
  it('propage un ajout sur trois mois et s’arrête au premier mois absent', () => {
    const start = threeMonths();
    start.monthlyBudgets = [...start.monthlyBudgets, monthly('2026-05', 500)];
    const state = run(start, { type: 'ADD_EXPENSE', payload: expense({ amount: 25 }) });
    expect(at(state, '2026-01')?.currentAmount).toBe(75);
    expect(at(state, '2026-02')).toMatchObject({ initialAmount: 175, currentAmount: 175 });
    expect(at(state, '2026-03')).toMatchObject({ initialAmount: 275, currentAmount: 275 });
    expect(at(state, '2026-05')?.initialAmount).toBe(500);
  });

  it('propage la modification et la suppression', () => {
    const added = run(threeMonths(), { type: 'ADD_EXPENSE', payload: expense({ amount: 25 }) });
    const updated = run(added, {
      type: 'UPDATE_EXPENSE',
      payload: { expense: expense({ amount: 5 }), budgetReferenceId: 'b1', month: '2026-01' },
    });
    expect(at(updated, '2026-03')?.initialAmount).toBe(295);
    const deleted = run(updated, {
      type: 'DELETE_EXPENSES',
      payload: { expenseIds: ['e1'], budgetReferenceId: 'b1', month: '2026-01' },
    });
    expect(at(deleted, '2026-03')?.initialAmount).toBe(300);
  });

  it('propage un remboursement payé', () => {
    const grouped = expense({
      amount: 60,
      isGrouped: true,
      originalAmount: 60,
      remainingAmount: 60,
      groupedStatus: 'en_cours',
      reimbursements: [
        { id: 'r1', debtorUserId: '', debtorUserName: 'A', amountDue: 20, isPaid: false },
        { id: 'r2', debtorUserId: '', debtorUserName: 'B', amountDue: 20, isPaid: false },
      ],
    });
    const pay = (participantId: string): Action => ({
      type: 'MARK_PARTICIPANT_PAID',
      payload: { expenseId: 'e1', budgetReferenceId: 'b1', month: '2026-01', participantId },
    });
    const one = run(threeMonths(), { type: 'ADD_EXPENSE', payload: grouped }, pay('r1'));
    expect(at(one, '2026-01')?.expenses[0]).toMatchObject({
      amount: 40,
      groupedStatus: 'en_cours',
    });
    expect(at(one, '2026-03')?.initialAmount).toBe(260);
    const both = run(one, pay('r2'));
    expect(at(both, '2026-01')?.expenses[0].groupedStatus).toBe('remboursee');
    expect(at(both, '2026-03')?.initialAmount).toBe(280);
  });
});

describe('budget lié', () => {
  const linked = reference({ id: 'l', amount: 1, categoryId: 'c2', linkedBudgetType: 'courant' });
  const state = appState({
    budgetCategories: [category(), category({ id: 'c2', type: 'epargne' })],
    budgetReferences: [
      reference(),
      reference({ id: 'b2', amount: 50 }),
      reference({ id: 'b3', amount: 9, deletedAt: 1 }),
      linked,
    ],
  });

  it('prend la somme des budgets actifs de la poche', () => {
    expect(at(run(state, { type: 'NEXT_MONTH' }), '2026-02', 'l')?.initialAmount).toBe(150);
  });

  it('garde cette somme lors de la correction automatique', () => {
    const created = run(state, { type: 'INITIALIZE_MONTHLY_BUDGETS', payload: '2026-01' });
    const again = run(created, { type: 'INITIALIZE_MONTHLY_BUDGETS', payload: '2026-01' });
    expect(again).toBe(created);
    expect(at(again, '2026-01', 'l')?.initialAmount).toBe(150);
  });
});

describe('déplacement', () => {
  it("déplace la dépense dans son mois d'origine, pas dans le mois affiché", () => {
    const state = run(
      appState({
        currentMonth: '2026-03',
        budgetReferences: [reference(), reference({ id: 'b2', amount: 50 })],
        monthlyBudgets: [monthly('2026-01', 100, [expense()]), monthly('2026-01', 50, [], 'b2')],
      }),
      {
        type: 'MOVE_EXPENSE',
        payload: {
          expense: expense(),
          fromBudgetId: 'b1',
          toBudgetId: 'b2',
          month: '2026-01',
        },
      },
    );
    expect(at(state, '2026-01')?.currentAmount).toBe(100);
    expect(at(state, '2026-01', 'b2')?.currentAmount).toBe(40);
    expect(at(state, '2026-03', 'b2')).toBeUndefined();
  });

  it('peut revenir au budget de départ sans doublon', () => {
    const move = (fromBudgetId: string, toBudgetId: string): Action => ({
      type: 'MOVE_EXPENSE',
      payload: { expense: expense(), fromBudgetId, toBudgetId, month: '2026-01' },
    });
    const state = run(
      appState({
        budgetReferences: [reference(), reference({ id: 'b2', amount: 50 })],
        monthlyBudgets: [monthly('2026-01', 100, [expense()]), monthly('2026-01', 50, [], 'b2')],
      }),
      move('b1', 'b2'),
      move('b2', 'b1'),
    );
    expect(at(state, '2026-01')?.expenses).toHaveLength(1);
    expect(at(state, '2026-01')?.currentAmount).toBe(90);
    expect(at(state, '2026-01', 'b2')?.currentAmount).toBe(50);
  });
});

it('supprime une catégorie avec ses sous-catégories et ses budgets', () => {
  const state = run(
    appState({
      budgetCategories: [
        category(),
        category({ id: 'sub', parentId: 'cat_courant' }),
        category({ id: 'other' }),
      ],
      budgetReferences: [
        reference(),
        reference({ id: 'b2', categoryId: 'sub' }),
        reference({ id: 'b3', categoryId: 'other' }),
      ],
    }),
    { type: 'REMOVE_BUDGET_CATEGORY', payload: 'cat_courant' },
  );
  expect(state.budgetCategories.map((item) => !!item.deletedAt)).toEqual([true, true, false]);
  expect(state.budgetReferences.map((item) => !!item.deletedAt)).toEqual([true, true, false]);
});

it('répare un solde faux et les mois suivants', () => {
  const start = threeMonths();
  start.monthlyBudgets[0] = { ...start.monthlyBudgets[0], currentAmount: 90 };
  start.monthlyBudgets[1] = monthly('2026-02', 190);
  start.monthlyBudgets[2] = monthly('2026-03', 290);
  const state = run(start, { type: 'REPAIR_MONTH', payload: '2026-01' });
  expect(state.monthlyBudgets.map((item) => item.currentAmount)).toEqual([100, 200, 300]);
});

describe("changement du montant d'un budget", () => {
  const show = (payload: string): Action => ({ type: 'INITIALIZE_MONTHLY_BUDGETS', payload });
  const setAmount = (amount: number): Action => ({
    type: 'UPDATE_BUDGET_REFERENCE',
    payload: reference({ amount }),
  });
  const carryover = [category({ allowCarryover: true })];

  it("ne s'applique qu'une fois, sans toucher aux mois précédents", () => {
    // Janvier soldé à zéro, puis montant déjà changé par une version précédente.
    const reset = expense({ amount: 200, budgetMonth: '2026-02' });
    const start = appState({
      budgetCategories: carryover,
      budgetReferences: [reference({ amount: 148.33 })],
      monthlyBudgets: [monthly('2026-01', 100), monthly('2026-02', 248.33, [reset])],
    });
    const state = run(start, show('2026-02'), show('2026-01'), show('2026-02'));
    expect(at(state, '2026-01')?.currentAmount).toBe(100);
    expect(at(state, '2026-02')?.currentAmount).toBe(48.33);
    expect(diagnoseMonth(state, '2026-01')).toEqual([]);
  });

  it("s'applique au mois affiché et aux suivants", () => {
    const start = { ...threeMonths(), budgetCategories: carryover, currentMonth: '2026-02' };
    const state = run(start, setAmount(150), show('2026-01'), show('2026-02'), show('2026-03'));
    expect(state.monthlyBudgets.map((item) => item.currentAmount)).toEqual([100, 250, 400]);
    const back = run(state, setAmount(100), show('2026-01'), show('2026-03'));
    expect(back.monthlyBudgets.map((item) => item.currentAmount)).toEqual([100, 200, 300]);
  });

  it('ne reporte rien sans report', () => {
    const start = appState({
      budgetCategories: [category()],
      monthlyBudgets: [monthly('2026-01', 100), monthly('2026-02', 100, [expense()])],
      currentMonth: '2026-02',
    });
    const state = run(start, setAmount(150), show('2026-01'), show('2026-02'));
    expect(state.monthlyBudgets.map((item) => item.currentAmount)).toEqual([100, 140]);
  });

  it('suit un changement de report', () => {
    const start = { ...threeMonths(), budgetCategories: carryover, currentMonth: '2026-02' };
    const toggle = (allowCarryover: boolean): Action => ({
      type: 'UPDATE_BUDGET_CATEGORY',
      payload: category({ allowCarryover }),
    });
    const off = run(start, toggle(false));
    expect(off.monthlyBudgets.map((item) => item.currentAmount)).toEqual([100, 100, 100]);
    expect(run(off, toggle(true)).monthlyBudgets.map((item) => item.currentAmount)).toEqual([
      100, 200, 300,
    ]);
  });

  describe('début du report', () => {
    const start = (from?: string): Action => ({
      type: 'UPDATE_BUDGET_CATEGORY',
      payload: category({ allowCarryover: true, carryoverFrom: from }),
    });
    const initials = (state: AppState) => state.monthlyBudgets.map((item) => item.initialAmount);
    const withoutCarryover = () =>
      appState({
        monthlyBudgets: [monthly('2026-01', 100, [expense()]), monthly('2026-02', 100)],
        currentMonth: '2026-02',
      });

    it('cumule dès le mois affiché', () => {
      const state = run(withoutCarryover(), start('2026-02'), show('2026-03'));
      expect(initials(state)).toEqual([100, 190, 290]);
    });

    it('garde le mois affiché et cumule à partir du suivant', () => {
      const state = run(withoutCarryover(), start('2026-03'), show('2026-03'), show('2026-04'));
      expect(initials(state)).toEqual([100, 100, 200, 300]);
      expect(initials(run(state, show('2026-02'), show('2026-03')))).toEqual([100, 100, 200, 300]);
    });

    it('recalcule un mois suivant déjà créé', () => {
      const before = withoutCarryover();
      before.monthlyBudgets.push(monthly('2026-03', 100));
      expect(initials(run(before, start('2026-03')))).toEqual([100, 100, 200]);
    });

    it('répercute une dépense seulement à partir du début choisi', () => {
      const state = run(withoutCarryover(), start('2026-03'), show('2026-03'));
      const add = (month: string): Action => ({
        type: 'ADD_EXPENSE',
        payload: expense({ id: month, budgetMonth: month }),
      });
      expect(initials(run(state, add('2026-01')))).toEqual([100, 100, 200]);
      expect(initials(run(state, add('2026-02')))).toEqual([100, 100, 190]);
    });

    it('retire le report du mois affiché sans réécrire les mois précédents', () => {
      const carried = run(
        appState({
          budgetCategories: carryover,
          monthlyBudgets: [monthly('2026-01', 100)],
          currentMonth: '2026-03',
        }),
        show('2026-02'),
        show('2026-03'),
      );
      const state = run(carried, start('2026-04'), show('2026-02'), show('2026-03'));
      expect(initials(state)).toEqual([100, 200, 100]);
      expect(diagnoseMonth(state, '2026-02')).toEqual([]);
    });
  });

  it("rattrape un report que l'ancienne app n'a pas répercuté", () => {
    const start = run({ ...threeMonths(), budgetCategories: carryover }, show('2026-02'));
    const stale = {
      ...start,
      monthlyBudgets: start.monthlyBudgets.map((item) =>
        item.month === '2026-01' ? { ...item, expenses: [expense()], currentAmount: 90 } : item,
      ),
    };
    const state = run(stale, show('2026-02'));
    expect(state.monthlyBudgets.map((item) => item.currentAmount)).toEqual([90, 190, 290]);
  });

  it('aligne les mois à venir sur le montant actuel, reports compris', () => {
    vi.useFakeTimers({ now: new Date(2025, 11, 23) });
    const months = (start: number[]) =>
      start.map((amount, index) => monthly(`2026-0${index + 1}`, amount));
    const fixed = appState({ budgetCategories: [category()], monthlyBudgets: months([100, 95]) });
    expect(at(run(fixed, { type: 'NEXT_MONTH' }), '2026-02')?.currentAmount).toBe(100);
    const reported = appState({
      budgetCategories: carryover,
      monthlyBudgets: months([30, 900, 950]),
    });
    const state = run(reported, show('2026-03'));
    expect(state.monthlyBudgets.map((item) => item.currentAmount)).toEqual([100, 200, 300]);
    vi.useRealTimers();
  });

  it('ne change aucun solde en remontant à un mois absent', () => {
    const start = appState({
      budgetCategories: carryover,
      monthlyBudgets: [monthly('2026-02', 100)],
      currentMonth: '2026-02',
    });
    const state = run(start, { type: 'PREV_MONTH' }, show('2026-01'), show('2026-02'));
    expect(at(state, '2026-02')?.currentAmount).toBe(100);
  });
});
