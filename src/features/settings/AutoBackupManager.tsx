import { useEffect, useState } from 'react';
import { AlertCircle, Clock, Download, RefreshCw, Shield, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/app/AppContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatDateTimeNumeric } from '@/domain/dates';
import { plural } from '@/features/expenses/SearchField';
import {
  clearAutoBackups,
  createAutoBackup,
  getAutoBackups,
  getBackupStats,
  type AutoBackup,
  type BackupReason,
} from '@/sync/autoBackup';

const REASONS: Record<BackupReason, { label: string; color: string }> = {
  auto: { label: '🤖 Auto', color: 'bg-blue-100 text-blue-800' },
  before_fix: { label: '🔧 Avant réparation', color: 'bg-orange-100 text-orange-800' },
  before_reset: { label: '🔄 Avant reset', color: 'bg-purple-100 text-purple-800' },
  before_delete: { label: '🗑️ Avant suppression', color: 'bg-red-100 text-red-800' },
  manual: { label: '👤 Manuelle', color: 'bg-green-100 text-green-800' },
};

function BackupRow({
  backup,
  isDisabled,
  onRestore,
}: {
  backup: AutoBackup;
  isDisabled: boolean;
  onRestore: () => void;
}) {
  const { label, color } = REASONS[backup.reason] ?? {
    label: backup.reason,
    color: 'bg-gray-100 text-gray-800',
  };
  const date = formatDateTimeNumeric(backup.timestamp);
  const counts = [
    ['Catégories', backup.stats.categories],
    ['Budgets', backup.stats.budgetReferences],
    ['Mois', backup.stats.monthlyBudgets],
    ['Dépenses', backup.stats.totalExpenses],
  ];
  return (
    <li className="p-3 hover:bg-gray-50 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Clock className="h-4 w-4 text-gray-500 flex-shrink-0" />
            <span className="text-sm font-medium">{date}</span>
            <Badge
              className={`text-xs ${backup.reason === 'auto' ? 'hidden md:inline-flex' : ''} ${color}`}
            >
              {label}
            </Badge>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs text-gray-600 mt-2">
            {counts.map(([name, count]) => (
              <div key={name}>
                <span className="font-medium">{name}:</span> {count}
              </div>
            ))}
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={onRestore}
          disabled={isDisabled}
          className="flex-shrink-0"
          aria-label={`Restaurer la sauvegarde du ${date}`}
        >
          <Download className="h-4 w-4 mr-2" />
          Restaurer
        </Button>
      </div>
    </li>
  );
}

export function AutoBackupManager() {
  const { store } = useApp();
  const [backups, setBackups] = useState<AutoBackup[]>([]);
  const [isRestoring, setIsRestoring] = useState(false);
  const stats = getBackupStats(backups);

  const load = () => setBackups(getAutoBackups());
  useEffect(load, []);

  const createManual = () => {
    if (createAutoBackup(store.backupData(), 'manual')) {
      toast.success('Sauvegarde manuelle créée !');
    } else {
      toast.error('Erreur lors de la sauvegarde');
    }
    load();
  };

  const restore = async (backup: AutoBackup) => {
    const isConfirmed = window.confirm(
      '⚠️ ATTENTION: Restaurer cette sauvegarde va remplacer toutes vos données actuelles.\n\n' +
        'Une sauvegarde de vos données actuelles sera créée automatiquement avant la restauration.\n\n' +
        'Voulez-vous continuer ?',
    );
    if (!isConfirmed) return;
    if (!createAutoBackup(store.backupData(), 'before_reset')) {
      toast.error('Erreur lors de la restauration');
      return;
    }
    load();
    setIsRestoring(true);
    store.replaceLocally(backup.data);
    const isSaving = window.confirm(
      'Données restaurées localement.\n\n' +
        'Voulez-vous SAUVEGARDER ces données sur le serveur ?\n\n' +
        '⚠️ ATTENTION : Ceci va écraser les données actuelles du serveur.',
    );
    if (!isSaving) {
      toast.success('✅ Sauvegarde restaurée localement (non synchronisée)');
    } else if (await store.saveReplacement()) {
      toast.success('✅ Sauvegarde restaurée et synchronisée avec le serveur !');
    }
    setIsRestoring(false);
  };

  const clearAll = () => {
    const isConfirmed = window.confirm(
      '⚠️ ATTENTION: Ceci va supprimer TOUTES les sauvegardes automatiques.\n\n' +
        'Cette action est irréversible.\n\n' +
        'Voulez-vous continuer ?',
    );
    if (!isConfirmed) return;
    clearAutoBackups();
    toast.success('Toutes les sauvegardes ont été supprimées');
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-green-600" />
        <h3 className="text-lg font-semibold">Sauvegardes automatiques</h3>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={load}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Actualiser
        </Button>
        <Button size="sm" onClick={createManual}>
          <Shield className="h-4 w-4 mr-2" />
          Créer une sauvegarde
        </Button>
      </div>

      {stats && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-blue-600 font-medium">Total</p>
              <p className="text-2xl font-bold text-blue-900">{stats.total}</p>
            </div>
            <div>
              <p className="text-blue-600 font-medium">Plus récente</p>
              <p className="text-xs text-blue-900">{formatDateTimeNumeric(stats.newest)}</p>
            </div>
            <div>
              <p className="text-blue-600 font-medium">Plus ancienne</p>
              <p className="text-xs text-blue-900">{formatDateTimeNumeric(stats.oldest)}</p>
            </div>
            <div>
              <p className="text-blue-600 font-medium">Taille</p>
              <p className="text-sm text-blue-900">{(stats.totalSize / 1024).toFixed(0)} KB</p>
            </div>
          </div>
        </div>
      )}

      {backups.length === 0 ? (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-gray-500 mt-0.5 shrink-0" />
          <div>
            <p className="text-gray-800 font-medium">Aucune sauvegarde</p>
            <p className="text-gray-600 text-sm">
              Le système créera automatiquement des sauvegardes toutes les 5 minutes et avant chaque
              opération critique.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-600">
              {backups.length} sauvegarde{plural(backups.length)} disponible
              {plural(backups.length)}
            </p>
            <Button
              size="sm"
              variant="ghost"
              onClick={clearAll}
              className="text-red-600 hover:text-red-700"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Tout supprimer
            </Button>
          </div>
          <ul className="max-h-[500px] overflow-y-auto border rounded-lg divide-y">
            {backups.map((backup) => (
              <BackupRow
                key={backup.timestamp}
                backup={backup}
                isDisabled={isRestoring}
                onRestore={() => void restore(backup)}
              />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
