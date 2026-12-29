export type BudgetType = 'courant' | 'mensuel' | 'annuel' | 'epargne';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  householdId?: string | null;
}

export interface BudgetCategory {
  id: string;
  name: string;
  /** Absent sur les catégories principales créées dans l'app. */
  type?: BudgetType;
  parentId?: string;
  isDefault?: boolean;
  color?: string;
  allowCarryover?: boolean;
  /** Premier mois (AAAA-MM) qui reçoit un report. Absent : tous les mois. */
  carryoverFrom?: string;
  lastModified?: number;
  deletedAt?: number;
}

export interface BudgetReference {
  id: string;
  name: string;
  amount: number;
  categoryId: string;
  /** Montant calculé : somme des budgets actifs de ce type. */
  linkedBudgetType?: BudgetType;
  lastModified?: number;
  deletedAt?: number;
}

export interface Reimbursement {
  id: string;
  debtorUserId: string;
  debtorUserName: string;
  amountDue: number;
  isPaid: boolean;
  paidAt?: number;
  lastModified?: number;
}

/** L'identifiant n'est unique que dans un budget mensuel, pas dans toute la base. */
export interface Expense {
  id: string;
  budgetReferenceId: string;
  description: string;
  /** Impact réel sur le budget, remboursements payés déduits. */
  amount: number;
  date: string;
  budgetMonth?: string;
  userId: string;
  userName: string;
  isAddition?: boolean;
  isGrouped?: boolean;
  originalAmount?: number;
  remainingAmount?: number;
  groupedStatus?: 'en_cours' | 'remboursee';
  reimbursements?: Reimbursement[];
  /** Montant déjà viré entre le livret et le compte commun, dans le sens de l'écriture. */
  transferredAmount?: number;
  lastModified?: number;
  deletedAt?: number;
}

export interface MonthlyBudget {
  /** `${budgetReferenceId}-${month}` */
  id: string;
  budgetReferenceId: string;
  /** AAAA-MM */
  month: string;
  initialAmount?: number;
  /** Montant mensuel compris dans `initialAmount`, le reste étant le report. Absent si inconnu. */
  baseAmount?: number;
  currentAmount: number;
  expenses: Expense[];
}

export interface BudgetData {
  budgetCategories: BudgetCategory[];
  budgetReferences: BudgetReference[];
  monthlyBudgets: MonthlyBudget[];
}

export interface AppState extends BudgetData {
  user: User | null;
  currentMonth: string;
  currentView: 'home' | 'expense-list';
  currentBudgetId?: string;
  /** Vrai dès que les données du serveur ont été reçues. */
  isLoaded: boolean;
}
