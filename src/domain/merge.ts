import { balance, findMonthlyBudget, hasCarryover, roundCents } from './budget';
import { shiftMonth } from './dates';
import type { BudgetData, Expense, MonthlyBudget } from './types';

/**
 * Fusion à trois versions.
 *
 * - `base` : dernière version connue du serveur
 * - `local` : version affichée, avec les modifications pas encore enregistrées
 * - `server` : version reçue
 *
 * Un élément local est « modifié » s'il n'est plus le même objet que dans `base`. Le code ne
 * modifie jamais un élément en place, donc la comparaison d'identité suffit. Un élément intact
 * prend la version du serveur, y compris s'il en a disparu. Un élément modifié des deux côtés
 * garde le `lastModified` le plus récent, le serveur l'emportant à égalité.
 */
interface Item {
  id: string;
  lastModified?: number;
}

/** Clé d'un élément. Le rang évite de perdre deux éléments de même identifiant. */
function index<T extends Item>(items: T[]): Map<string, T> {
  const counts = new Map<string, number>();
  const result = new Map<string, T>();
  for (const item of items) {
    const rank = counts.get(item.id) ?? 0;
    counts.set(item.id, rank + 1);
    result.set(`${rank}:${item.id}`, item);
  }
  return result;
}

/** Garde le tableau du serveur si le résultat est identique : rien ne reste à enregistrer. */
function sameOr<T>(result: T[], server: T[]): T[] {
  return result.length === server.length && result.every((item, i) => item === server[i])
    ? server
    : result;
}

function mergeBy<T extends Item>(
  base: T[],
  local: T[],
  server: T[],
  resolve: (local: T, server: T, base?: T) => T,
): T[] {
  const baseItems = index(base);
  const localItems = index(local);
  const serverItems = index(server);
  const result: T[] = [];

  for (const [key, serverItem] of serverItems) {
    const localItem = localItems.get(key);
    const baseItem = baseItems.get(key);
    if (localItem) {
      result.push(localItem === baseItem ? serverItem : resolve(localItem, serverItem, baseItem));
    } else if (!baseItem || (serverItem.lastModified ?? 0) > (baseItem.lastModified ?? 0)) {
      // Nouveau côté serveur, ou retiré localement mais modifié depuis par quelqu'un d'autre.
      result.push(serverItem);
    }
  }
  for (const [key, localItem] of localItems) {
    if (!serverItems.has(key) && localItem !== baseItems.get(key)) result.push(localItem);
  }
  return sameOr(result, server);
}

const mostRecent = <T extends Item>(local: T, server: T): T =>
  (local.lastModified ?? 0) > (server.lastModified ?? 0) ? local : server;

export const mergeItems = <T extends Item>(base: T[], local: T[], server: T[]) =>
  mergeBy(base, local, server, mostRecent);

/** Montant initial hors report, le report étant recalculé après la fusion des dépenses. */
function ownAmount(
  budget: MonthlyBudget,
  monthlyBudgets: MonthlyBudget[],
  carryover: boolean,
): number {
  const initial = budget.initialAmount ?? budget.currentAmount - balance(0, budget.expenses);
  const previous = carryover
    ? findMonthlyBudget(monthlyBudgets, budget.budgetReferenceId, shiftMonth(budget.month, -1))
    : undefined;
  return roundCents(initial - (previous?.currentAmount ?? 0));
}

function mergeMonthlyBudgets(
  base: BudgetData,
  local: BudgetData,
  server: BudgetData,
  merged: Pick<BudgetData, 'budgetCategories' | 'budgetReferences'>,
): MonthlyBudget[] {
  const ownAmounts = new Map<string, number>();

  const budgets = mergeBy<MonthlyBudget>(
    base.monthlyBudgets,
    local.monthlyBudgets,
    server.monthlyBudgets,
    (localBudget, serverBudget, baseBudget) => {
      const carryover = hasCarryover(merged, serverBudget.budgetReferenceId, serverBudget.month);
      const localOwn = ownAmount(localBudget, local.monthlyBudgets, carryover);
      const serverOwn = ownAmount(serverBudget, server.monthlyBudgets, carryover);
      const baseOwn = baseBudget && ownAmount(baseBudget, base.monthlyBudgets, carryover);
      const localChanged = baseOwn !== undefined && localOwn !== baseOwn;
      ownAmounts.set(serverBudget.id, localChanged ? localOwn : serverOwn);

      const expenses = mergeBy<Expense>(
        baseBudget?.expenses ?? [],
        localBudget.expenses,
        serverBudget.expenses,
        mostRecent,
      );
      const baseAmount = localChanged ? localBudget.baseAmount : serverBudget.baseAmount;
      return expenses === serverBudget.expenses && baseAmount === serverBudget.baseAmount
        ? serverBudget
        : { ...serverBudget, baseAmount, expenses };
    },
  );

  // Recalcul mois par mois : un solde dépend du mois précédent, déjà fusionné.
  const result = [...budgets];
  const positions = new Map(result.map((budget, position) => [budget.id, position]));
  const ordered = [...result].sort((a, b) => a.month.localeCompare(b.month));
  for (const budget of ordered) {
    const position = positions.get(budget.id)!;
    const carryover = hasCarryover(merged, budget.budgetReferenceId, budget.month);
    const source = server.monthlyBudgets.includes(budget)
      ? server.monthlyBudgets
      : local.monthlyBudgets;
    const own = ownAmounts.get(budget.id) ?? ownAmount(budget, source, carryover);
    const previousPosition = positions.get(
      `${budget.budgetReferenceId}-${shiftMonth(budget.month, -1)}`,
    );
    const previous =
      carryover && previousPosition !== undefined ? result[previousPosition].currentAmount : 0;
    const initialAmount = roundCents(own + previous);
    const currentAmount = balance(initialAmount, budget.expenses);
    const unchanged =
      Math.abs((budget.initialAmount ?? initialAmount) - initialAmount) < 0.005 &&
      Math.abs(budget.currentAmount - currentAmount) < 0.005;
    if (!unchanged) result[position] = { ...budget, initialAmount, currentAmount };
  }
  return sameOr(result, server.monthlyBudgets);
}

export function mergeData(base: BudgetData, local: BudgetData, server: BudgetData): BudgetData {
  const budgetCategories = mergeItems(
    base.budgetCategories,
    local.budgetCategories,
    server.budgetCategories,
  );
  const budgetReferences = mergeItems(
    base.budgetReferences,
    local.budgetReferences,
    server.budgetReferences,
  );
  // Aucun changement local sur les mois : la version du serveur est reprise telle quelle.
  const monthlyBudgets =
    local.monthlyBudgets === base.monthlyBudgets
      ? server.monthlyBudgets
      : mergeMonthlyBudgets(base, local, server, { budgetCategories, budgetReferences });
  return { budgetCategories, budgetReferences, monthlyBudgets };
}

export function isDirty(base: BudgetData, local: BudgetData): boolean {
  return (
    base.budgetCategories !== local.budgetCategories ||
    base.budgetReferences !== local.budgetReferences ||
    base.monthlyBudgets !== local.monthlyBudgets
  );
}
