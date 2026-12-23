import { useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Database, Download, RefreshCw, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage, getUserData, type ServerData } from '@/api';
import { useApp } from '@/app/AppContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { formatMonthLong, ofMonth, shiftMonth } from '@/domain/dates';
import { expensesOfMonth } from '@/domain/search';
import type { MonthlyBudget } from '@/domain/types';
import { createAutoBackup } from '@/sync/autoBackup';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function countMonth(monthlyBudgets: MonthlyBudget[] = [], month: string) {
  return {
    budgets: monthlyBudgets.filter((budget) => budget.month === month).length,
    expenses: expensesOfMonth(monthlyBudgets, month).length,
  };
}

/** Lit un export JSON de l'app, ancien ou nouveau format. */
function parseBackup(text: string): ServerData {
  const content = JSON.parse(text);
  const data = content?.data && content.metadata && content.timestamp ? content.data : content;
  if (!Array.isArray(data?.budgetReferences) || !Array.isArray(data.monthlyBudgets)) {
    throw new Error('Format de sauvegarde invalide - budgetReferences et monthlyBudgets requis');
  }
  return {
    ...data,
    budgetCategories: data.budgetCategories ?? [],
    monthlyBudgets: data.monthlyBudgets.map((budget: MonthlyBudget) => ({
      ...budget,
      expenses: budget.expenses ?? [],
    })),
  };
}

function readLocalStorage(): Record<string, unknown> {
  const entries = Object.keys(localStorage)
    .filter((key) => key.includes('mybudget'))
    .map((key) => {
      const value = localStorage.getItem(key) ?? '';
      try {
        return [key, JSON.parse(value) as unknown];
      } catch {
        return [key, value];
      }
    });
  return Object.fromEntries(entries);
}

function MonthCounts({
  month,
  budgets,
  expenses,
  className,
}: {
  month: string;
  budgets: number;
  expenses: number;
  className: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div>
        <p className="text-sm text-muted-foreground">Budgets {ofMonth(month)}</p>
        <p className="text-2xl font-bold">{budgets}</p>
      </div>
      <div>
        <p className="text-sm text-muted-foreground">Dépenses actives</p>
        <p className={`text-2xl font-bold ${className}`}>{expenses}</p>
      </div>
    </div>
  );
}

/** Contenu de la fenêtre de récupération, sur le mois affiché dans l'app. */
export function DataRecovery() {
  const { state, store } = useApp();
  const [isLoading, setIsLoading] = useState(false);
  const [serverData, setServerData] = useState<ServerData | null>(null);
  const [localData, setLocalData] = useState<Record<string, unknown> | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const month = state.currentMonth;
  const current = countMonth(state.monthlyBudgets, month);
  const server = countMonth(serverData?.monthlyBudgets, month);
  const isServerFuller = server.expenses > current.expenses;

  const checkServer = async () => {
    setIsLoading(true);
    try {
      const data = await getUserData();
      setServerData(data);
      const { expenses } = countMonth(data?.monthlyBudgets, month);
      toast.info(`Données serveur: ${expenses} dépenses trouvées en ${formatMonthLong(month)}`);
    } catch {
      toast.error('Impossible de récupérer les données du serveur');
    } finally {
      setIsLoading(false);
    }
  };

  const restoreFromServer = async () => {
    if (!store.state.user) return;
    createAutoBackup(store.backupData(), 'before_reset');
    setIsLoading(true);
    await store.open(store.state.user);
    if (store.state.isLoaded) toast.success('Données restaurées depuis le serveur');
  };

  const checkLocalStorage = () => {
    const data = readLocalStorage();
    setLocalData(data);
    toast.info(`${Object.keys(data).length} entrées trouvées dans le localStorage`);
  };

  const exportData = () => {
    const { budgetCategories, budgetReferences, monthlyBudgets, currentMonth } = state;
    const content = JSON.stringify(
      { budgetCategories, budgetReferences, monthlyBudgets, currentMonth },
      null,
      2,
    );
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `mybudget-export-${new Date().toISOString()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Données exportées');
  };

  const importFile = async (file: File) => {
    setIsLoading(true);
    try {
      const data = parseBackup(await file.text());
      const budgets = data.monthlyBudgets ?? [];
      const months = [...new Set(budgets.map((budget) => budget.month))];
      const total = months.reduce((sum, item) => sum + countMonth(budgets, item).expenses, 0);
      const monthLine = (item: string) =>
        `📅 ${capitalize(formatMonthLong(item))}: ${countMonth(budgets, item).expenses} dépenses actives\n`;

      const isLoadingFile = window.confirm(
        '📊 ANALYSE DE LA SAUVEGARDE:\n\n' +
          monthLine(month) +
          monthLine(shiftMonth(month, -1)) +
          `\n💾 Total: ${total} dépenses\n\n` +
          "Voulez-vous CHARGER ces données dans l'application ?",
      );
      if (!isLoadingFile) {
        toast.info('Import annulé');
        return;
      }
      if (!createAutoBackup(store.backupData(), 'before_reset')) {
        throw new Error('sauvegarde des données actuelles impossible');
      }
      store.replaceLocally(data);

      const isSaving = window.confirm(
        `Données chargées localement (${total} dépenses).\n\n` +
          'Voulez-vous SAUVEGARDER ces données sur le serveur ?\n\n' +
          "⚠️ ATTENTION : Ceci va FORCER l'import et écraser les données actuelles du serveur.\n" +
          "Une sauvegarde d'urgence sera créée automatiquement.",
      );
      if (!isSaving) {
        toast.info('⚠️ Données en mémoire uniquement - pensez à sauvegarder !');
        return;
      }
      try {
        await store.saveReplacement(true);
        toast.success('✅ Données sauvegardées sur le serveur avec succès !');
      } catch (error) {
        toast.error('Erreur lors de la sauvegarde forcée : ' + errorMessage(error, ''));
      }
    } catch (error) {
      toast.error("Erreur lors de l'import : " + errorMessage(error, ''));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-background p-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-3 pr-6">
          <AlertTriangle className="h-8 w-8 text-orange-500 shrink-0" />
          <div>
            <DialogTitle className="text-2xl font-bold">Récupération de données</DialogTitle>
            <DialogDescription className="text-base">
              Outil d'urgence pour récupérer les dépenses perdues
            </DialogDescription>
          </div>
        </div>

        <Card className="border-orange-200 bg-orange-50">
          <CardHeader>
            <CardTitle as="h3" className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-orange-600" />
              État actuel en mémoire
            </CardTitle>
            <CardDescription>Données chargées dans l'application</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <MonthCounts month={month} {...current} className="text-orange-700" />
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() =>
                  toast.info(
                    `${current.expenses} dépenses actives trouvées en ${formatMonthLong(month)}`,
                  )
                }
                className="flex-1"
              >
                Analyser en détail
              </Button>
              <Button variant="outline" onClick={exportData} className="flex-1">
                <Download className="h-4 w-4 mr-2" />
                Exporter
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle as="h3" className="flex items-center gap-2">
              <Database className="h-5 w-5 text-blue-600" />
              Données sur le serveur
            </CardTitle>
            <CardDescription>Vérifier ce qui est stocké dans Supabase</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {serverData ? (
              <div className="space-y-4">
                <MonthCounts month={month} {...server} className="text-blue-600" />
                {isServerFuller && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <p className="text-green-800 font-medium">
                      ✅ Le serveur contient plus de dépenses ({server.expenses}) que l'état actuel
                      ({current.expenses})
                    </p>
                    <p className="text-green-800 text-sm mt-2">
                      Vous pouvez restaurer vos données depuis le serveur.
                    </p>
                  </div>
                )}
                <Button
                  onClick={() => void restoreFromServer()}
                  className="w-full"
                  disabled={isLoading}
                  variant={isServerFuller ? 'default' : 'outline'}
                >
                  <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                  Restaurer depuis le serveur
                </Button>
              </div>
            ) : (
              <Button
                onClick={() => void checkServer()}
                disabled={isLoading}
                variant="outline"
                className="w-full"
              >
                <Database className="h-4 w-4 mr-2" />
                Vérifier les données serveur
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle as="h3">LocalStorage</CardTitle>
            <CardDescription>Cache local du navigateur</CardDescription>
          </CardHeader>
          <CardContent>
            {localData ? (
              <div className="space-y-2">
                <p className="text-sm">{Object.keys(localData).length} entrées trouvées</p>
                <div
                  className="max-h-40 overflow-y-auto bg-muted p-3 rounded text-xs font-mono"
                  tabIndex={0}
                  role="region"
                  aria-label="Cache local du navigateur"
                >
                  <pre className="whitespace-pre-wrap break-all">
                    {JSON.stringify(localData, null, 2)}
                  </pre>
                </div>
              </div>
            ) : (
              <Button onClick={checkLocalStorage} variant="outline" className="w-full">
                Vérifier le localStorage
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="border-green-200 bg-green-50">
          <CardHeader>
            <CardTitle as="h3" className="text-green-900 flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Import manuel de sauvegarde
            </CardTitle>
            <CardDescription className="text-green-800">
              Si vous avez téléchargé une sauvegarde, importez-la ici
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-white border border-green-200 rounded-lg p-4 space-y-2 text-sm">
              <p className="font-medium text-green-900">⚡ Import sans écrasement</p>
              <p className="text-green-700">
                Cet outil importe directement le fichier dans l'application SANS recharger depuis le
                serveur.
              </p>
              <p className="text-green-700">
                Vous pourrez ensuite choisir de sauvegarder les données sur le serveur.
              </p>
            </div>
            <input
              ref={fileInput}
              type="file"
              accept=".json"
              hidden
              data-testid="import-file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void importFile(file);
              }}
            />
            <Button
              onClick={() => fileInput.current?.click()}
              disabled={isLoading}
              className="w-full bg-green-700 hover:bg-green-800"
            >
              <Upload className="h-4 w-4 mr-2" />
              Importer un fichier de sauvegarde
            </Button>
          </CardContent>
        </Card>

        <Card className="border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle as="h3" className="text-blue-900">
              Instructions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-blue-800">
            <p>
              <strong>1. Analyser l'état actuel</strong> pour voir si vos dépenses sont marquées
              comme supprimées (tombstones)
            </p>
            <p>
              <strong>2. Vérifier les données serveur</strong> pour confirmer qu'elles sont bien
              sauvegardées
            </p>
            <p>
              <strong>3. Restaurer depuis le serveur</strong> si les données y sont complètes
            </p>
            <p className="text-xs text-blue-700 mt-4">
              💡 Conseil : Exportez toujours vos données avant toute opération de récupération
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
