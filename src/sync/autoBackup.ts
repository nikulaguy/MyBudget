import type { ServerData } from '@/api';

/** Clés et format de l'ancienne app : ses sauvegardes restent lisibles. */
const KEY_PREFIX = 'mybudget_auto_backup_';
const COUNT_KEY = 'mybudget_backup_count';
const MAX_BACKUPS = 20;
const INTERVAL = 5 * 60 * 1000;
const FIRST_DELAY = 10 * 1000;
/** Place laissée libre dans le stockage local, pour la session. */
const HEADROOM = 100_000;

export type BackupReason = 'auto' | 'before_fix' | 'before_reset' | 'before_delete' | 'manual';

export interface AutoBackup {
  timestamp: number;
  date: string;
  version: number;
  reason: BackupReason;
  data: ServerData;
  stats: {
    budgetReferences: number;
    monthlyBudgets: number;
    totalExpenses: number;
    categories: number;
  };
}

export function getAutoBackups(): AutoBackup[] {
  const count = Math.min(Number(localStorage.getItem(COUNT_KEY)) || 0, MAX_BACKUPS);
  const backups: AutoBackup[] = [];
  for (let index = 0; index < count; index += 1) {
    try {
      const value = localStorage.getItem(`${KEY_PREFIX}${index}`);
      if (value) backups.push(JSON.parse(value) as AutoBackup);
    } catch {
      // Sauvegarde illisible, ignorée.
    }
  }
  return backups.sort((a, b) => b.timestamp - a.timestamp);
}

export function clearAutoBackups() {
  for (let index = 0; index < MAX_BACKUPS + 10; index += 1) {
    localStorage.removeItem(`${KEY_PREFIX}${index}`);
  }
  localStorage.removeItem(COUNT_KEY);
}

/** Écrit de la plus récente à la plus ancienne, tant qu'il reste de la place. */
function writeBackups(backups: AutoBackup[]): number {
  clearAutoBackups();
  let written = 0;
  try {
    for (const backup of backups.slice(0, MAX_BACKUPS)) {
      const key = `${KEY_PREFIX}${written}`;
      const value = JSON.stringify(backup);
      localStorage.setItem(key, value + ' '.repeat(HEADROOM));
      localStorage.setItem(key, value);
      written += 1;
    }
  } catch {
    localStorage.removeItem(`${KEY_PREFIX}${written}`);
  }
  localStorage.setItem(COUNT_KEY, String(written));
  return written;
}

/** Retourne faux si la sauvegarde n'a pas pu être écrite. */
export function createAutoBackup(data: ServerData, reason: BackupReason): boolean {
  const now = Date.now();
  const backup: AutoBackup = {
    timestamp: now,
    date: new Date(now).toISOString(),
    version: data._version ?? 0,
    reason,
    data,
    stats: {
      budgetReferences: data.budgetReferences?.length ?? 0,
      monthlyBudgets: data.monthlyBudgets?.length ?? 0,
      totalExpenses: (data.monthlyBudgets ?? []).reduce(
        (sum, budget) => sum + (budget.expenses?.length ?? 0),
        0,
      ),
      categories: data.budgetCategories?.length ?? 0,
    },
  };
  return writeBackups([backup, ...getAutoBackups()]) > 0;
}

export function getBackupStats(backups: AutoBackup[]) {
  if (backups.length === 0) return null;
  return {
    total: backups.length,
    newest: backups[0].timestamp,
    oldest: backups[backups.length - 1].timestamp,
    totalSize: backups.reduce((sum, backup) => sum + JSON.stringify(backup).length, 0),
  };
}

export function startAutoBackup(getData: () => ServerData | null): () => void {
  const run = () => {
    const data = getData();
    if (data) createAutoBackup(data, 'auto');
  };
  const first = setTimeout(run, FIRST_DELAY);
  const interval = setInterval(run, INTERVAL);
  return () => {
    clearTimeout(first);
    clearInterval(interval);
  };
}
