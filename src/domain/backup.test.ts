import { expect, it } from 'vitest';
import { countActive, parseBackup } from './backup';
import { expense, monthly, reference } from './fixtures';

const data = {
  budgetReferences: [reference(), reference({ id: 'b2', deletedAt: 1 })],
  monthlyBudgets: [
    monthly('2026-01', 100, [expense({ id: 'e1' }), expense({ id: 'e2', deletedAt: 1 })]),
  ],
};

it('lit les deux formats de fichier et ne compte que les éléments actifs', () => {
  const wrapped = { data, metadata: { version: 1 }, timestamp: 1 };
  for (const content of [data, wrapped]) {
    const backup = parseBackup(JSON.stringify(content));
    expect(backup.budgetCategories).toEqual([]);
    expect(countActive(backup)).toEqual({ budgets: 1, expenses: 1 });
  }
});

it('refuse un autre fichier', () => {
  for (const text of ['texte', 'null', '{"budgetReferences":[]}']) {
    expect(() => parseBackup(text)).toThrow("n'est pas une sauvegarde MyBudget");
  }
});
