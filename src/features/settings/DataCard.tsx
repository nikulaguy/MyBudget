import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Database, Download, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage, getBackup, getBackups, type Backup, type ServerData } from '@/api';
import { useApp } from '@/app/AppContext';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { countActive, parseBackup } from '@/domain/backup';
import { formatDateTimeNumeric, ofMonth, todayInput } from '@/domain/dates';
import { diagnoseMonth } from '@/domain/diagnostic';
import { plural } from '@/features/expenses/SearchField';
import { ConfirmDialog } from './ConfirmDialog';

const VISIBLE_BACKUPS = 3;

/** N'apparaît que si des montants du mois affiché sont incohérents. */
function RepairAlert() {
  const { state, dispatch, store } = useApp();
  const [isFixing, setIsFixing] = useState(false);
  const count = diagnoseMonth(state, state.currentMonth).length;
  if (count === 0) return null;

  const repair = async () => {
    setIsFixing(true);
    dispatch({ type: 'REPAIR_MONTH', payload: state.currentMonth });
    if (await store.flush()) toast.success('Les montants ont été recalculés');
    else toast.error("La correction n'a pas pu être enregistrée");
    setIsFixing(false);
  };

  return (
    <Alert role="note">
      <AlertTriangle aria-hidden="true" />
      <AlertTitle className="line-clamp-none">
        {count} montant{plural(count)} à recalculer
      </AlertTitle>
      <AlertDescription className="gap-3">
        <p>
          Des soldes {ofMonth(state.currentMonth)} ne correspondent pas à vos budgets et à vos
          dépenses.
        </p>
        <Button variant="outline" size="touch" disabled={isFixing} onClick={() => void repair()}>
          Recalculer
        </Button>
      </AlertDescription>
    </Alert>
  );
}

function Counts({ label, data }: { label: string; data: Parameters<typeof countActive>[0] }) {
  const { budgets, expenses } = countActive(data);
  return (
    <div className="flex justify-between gap-4">
      <dt>{label}</dt>
      <dd className="font-medium text-right">
        {budgets} budget{plural(budgets)}, {expenses} dépense{plural(expenses)}
      </dd>
    </div>
  );
}

export function DataCard() {
  const { state, store } = useApp();
  const [backups, setBackups] = useState<Backup[] | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [showsAll, setShowsAll] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [pending, setPending] = useState<{ source: string; data: ServerData } | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const isShared = !!state.user?.householdId;

  const load = useCallback(async () => {
    setHasFailed(false);
    try {
      setBackups(await getBackups());
    } catch {
      setHasFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const review = (source: string, data: ServerData) => {
    setPending({ source, data });
    setIsDialogOpen(true);
  };

  const openBackup = async (backup: Backup) => {
    if (openingId) return;
    setOpeningId(backup.id);
    try {
      review(
        `la sauvegarde du ${formatDateTimeNumeric(backup.timestamp)}`,
        await getBackup(backup.id),
      );
    } catch {
      toast.error("La sauvegarde n'a pas pu être ouverte");
      void load();
    } finally {
      setOpeningId(null);
    }
  };

  const openFile = async (file: File) => {
    try {
      review(`le fichier ${file.name}`, parseBackup(await file.text()));
    } catch (error) {
      toast.error(errorMessage(error, "Le fichier n'a pas pu être lu"));
    }
  };

  const replace = async () => {
    if (!pending) return;
    setIsReplacing(true);
    try {
      await store.replaceData(pending.data);
      toast.success('Données restaurées');
      setIsDialogOpen(false);
      void load();
    } catch (error) {
      toast.error(errorMessage(error, "La restauration a échoué. Vos données n'ont pas changé."));
    } finally {
      setIsReplacing(false);
    }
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
    link.download = `mybudget-${todayInput()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Fichier exporté');
  };

  const visible = showsAll ? backups : backups?.slice(0, VISIBLE_BACKUPS);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database className="h-5 w-5" aria-hidden="true" />
          Données
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <RepairAlert />

        <section aria-labelledby="backups-title" className="space-y-3">
          <div className="space-y-1">
            <h3 id="backups-title" className="font-medium">
              Sauvegardes automatiques
            </h3>
            <p className="text-sm text-muted-foreground">
              Créées pendant que vous utilisez l'app : les 5 dernières, puis une par jour pendant 7
              jours et une par semaine pendant un mois.
            </p>
          </div>
          {hasFailed ? (
            <div role="alert" className="space-y-3">
              <p className="text-sm">Les sauvegardes n'ont pas pu être chargées.</p>
              <Button variant="outline" size="touch" onClick={() => void load()}>
                Réessayer
              </Button>
            </div>
          ) : !visible ? (
            <p role="status" className="text-sm text-muted-foreground">
              Chargement des sauvegardes...
            </p>
          ) : visible.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucune sauvegarde pour l'instant. La première sera créée après une modification.
            </p>
          ) : (
            <>
              <ul className="border rounded-lg divide-y">
                {visible.map((backup) => {
                  const date = formatDateTimeNumeric(backup.timestamp);
                  return (
                    <li key={backup.id} className="flex items-center justify-between gap-3 p-3">
                      <span className="text-sm font-medium">{date}</span>
                      <Button
                        variant="outline"
                        size="touch"
                        onClick={() => void openBackup(backup)}
                        aria-label={`Restaurer la sauvegarde du ${date}`}
                      >
                        {openingId === backup.id ? 'Ouverture...' : 'Restaurer'}
                      </Button>
                    </li>
                  );
                })}
              </ul>
              {backups && backups.length > VISIBLE_BACKUPS && (
                <Button
                  variant="ghost"
                  size="touch"
                  className="w-full"
                  aria-expanded={showsAll}
                  onClick={() => setShowsAll(!showsAll)}
                >
                  {showsAll ? 'Réduire la liste' : `Voir les ${backups.length} sauvegardes`}
                </Button>
              )}
            </>
          )}
        </section>

        <section aria-labelledby="file-title" className="space-y-3">
          <div className="space-y-1">
            <h3 id="file-title" className="font-medium">
              Copie sur votre appareil
            </h3>
            <p className="text-sm text-muted-foreground">
              Exportez vos données dans un fichier, ou restaurez un fichier déjà exporté.
            </p>
          </div>
          <div className="grid gap-3 sm:flex">
            <Button variant="outline" size="touch" onClick={exportData}>
              <Download aria-hidden="true" />
              Exporter
            </Button>
            <Button variant="outline" size="touch" onClick={() => fileInput.current?.click()}>
              <Upload aria-hidden="true" />
              Importer
            </Button>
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
              if (file) void openFile(file);
            }}
          />
        </section>
      </CardContent>

      <ConfirmDialog
        open={isDialogOpen}
        title="Remplacer vos données ?"
        description={`Vous allez restaurer ${pending?.source}. ${
          isShared
            ? 'Les données actuelles seront remplacées pour tous les membres du ménage.'
            : 'Vos données actuelles seront remplacées.'
        } Une sauvegarde en sera faite juste avant.`}
        confirmLabel="Remplacer les données"
        isBusy={isReplacing}
        onConfirm={() => void replace()}
        onClose={() => setIsDialogOpen(false)}
      >
        {pending && (
          <dl className="space-y-2 rounded-lg border p-4 text-sm">
            <Counts label="Actuellement" data={state} />
            <Counts label="Après restauration" data={pending.data} />
          </dl>
        )}
      </ConfirmDialog>
    </Card>
  );
}
