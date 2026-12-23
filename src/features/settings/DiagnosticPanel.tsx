import { useState, type ReactNode } from 'react';
import { AlertCircle, AlertTriangle, Bug, CheckCircle, Info, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/app/AppContext';
import { Button } from '@/components/ui/button';
import { formatAmount } from '@/domain/budget';
import { diagnoseMonth, type Issue } from '@/domain/diagnostic';
import type { BudgetCategory } from '@/domain/types';
import { createAutoBackup } from '@/sync/autoBackup';

const ICON = 'h-5 w-5 mt-0.5';

function Amounts({
  currentLabel,
  current,
  expectedLabel,
  expected,
}: {
  currentLabel: string;
  current: number;
  expectedLabel: string;
  expected: number;
}) {
  return (
    <div className="flex gap-4">
      <span>
        {currentLabel} : <span className="text-red-600 font-bold">{formatAmount(current)}</span>
      </span>
      <span>
        {expectedLabel} : <span className="text-green-700 font-bold">{formatAmount(expected)}</span>
      </span>
    </div>
  );
}

function describeIssue(
  issue: Issue,
  onToggleCarryover: (category: BudgetCategory) => void,
): { icon: ReactNode; message: string; details?: ReactNode } {
  const severe = <AlertCircle className={`${ICON} text-red-500`} />;
  switch (issue.type) {
    case 'orphan':
      return {
        icon: severe,
        message: `Le budget mensuel "${issue.budgetId}" n'a pas de référence correspondante.`,
      };
    case 'initial-amount': {
      const { category } = issue;
      return {
        icon: <Info className={`${ICON} text-blue-500`} />,
        message: `Désynchronisation du montant initial pour "${issue.budgetName}"`,
        details: (
          <>
            {category && (
              <p>
                Catégorie : <span className="font-semibold">{category.name}</span> (Report:{' '}
                {category.allowCarryover ? 'OUI' : 'NON'})
              </p>
            )}
            <Amounts
              currentLabel="Actuel"
              current={issue.current}
              expectedLabel="Attendu"
              expected={issue.expected}
            />
            <p className="italic text-[10px]">
              Report du mois précédent : {formatAmount(issue.carryover)}
            </p>
            {category && (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-blue-600 text-[10px]"
                onClick={() => onToggleCarryover(category)}
              >
                {category.allowCarryover
                  ? 'Désactiver le report pour cette catégorie'
                  : 'Activer le report'}
              </Button>
            )}
          </>
        ),
      };
    }
    case 'balance':
      return {
        icon: severe,
        message: `Calcul du solde incorrect pour "${issue.budgetName}"`,
        details: (
          <Amounts
            currentLabel="Solde affiché"
            current={issue.current}
            expectedLabel="Solde réel calculé"
            expected={issue.expected}
          />
        ),
      };
    case 'misplaced-expense':
      return {
        icon: <AlertTriangle className={`${ICON} text-orange-500`} />,
        message: `Dépense du ${issue.day} saisie dans le budget de ${issue.budgetMonth}`,
        details: (
          <>
            <p>
              Budget: <span className="font-semibold">{issue.budgetName}</span>
            </p>
            <div className="flex gap-4">
              <span>
                Date réelle : <span className="font-bold">{issue.day}</span>
              </span>
              <span>
                Saisie dans : <span className="text-orange-700 font-bold">{issue.budgetMonth}</span>
              </span>
            </div>
            <p>
              Montant : <span className="font-bold">{formatAmount(issue.expense.amount)}</span> -{' '}
              {issue.expense.description || 'Sans description'}
            </p>
            <p className="italic text-[10px] text-amber-700">
              ℹ️ Ceci est normal si vous avez saisi une dépense d'un mois précédent dans le mois en
              cours
            </p>
          </>
        ),
      };
  }
}

export function DiagnosticPanel() {
  const { state, dispatch, store } = useApp();
  const [isFixing, setIsFixing] = useState(false);
  const issues = diagnoseMonth(state, state.currentMonth);

  const repair = async () => {
    setIsFixing(true);
    createAutoBackup(store.backupData(), 'before_fix');
    dispatch({ type: 'REPAIR_MONTH', payload: state.currentMonth });
    if (await store.flush()) {
      toast.success('Réparation effectuée. Les montants ont été recalculés.');
    } else {
      toast.error('Erreur lors de la réparation');
    }
    setIsFixing(false);
  };

  const toggleCarryover = (category: BudgetCategory) => {
    const allowCarryover = !category.allowCarryover;
    dispatch({ type: 'UPDATE_BUDGET_CATEGORY', payload: { ...category, allowCarryover } });
    toast.info(`Report ${allowCarryover ? 'activé' : 'désactivé'} pour ${category.name}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bug className="h-5 w-5 text-blue-600 shrink-0" />
          <h3 className="text-lg font-semibold">Diagnostic de l'état des budgets</h3>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            toast.info(
              issues.length === 0
                ? 'Tout semble correct !'
                : `${issues.length} anomalie(s) détectée(s)`,
            )
          }
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Analyser
        </Button>
      </div>

      {issues.length === 0 ? (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
          <CheckCircle className={`${ICON} text-green-600 shrink-0`} />
          <div>
            <p className="text-green-800 font-medium">Tout semble correct !</p>
            <p className="text-green-800 text-sm">
              Aucune anomalie détectée entre les budgets de référence, les reports et les dépenses
              enregistrées pour le mois de {state.currentMonth}.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
            <AlertTriangle className={`${ICON} text-amber-600 shrink-0`} />
            <div className="flex-1">
              <p className="text-amber-800 font-medium">{issues.length} anomalie(s) détectée(s)</p>
              <p className="text-amber-800 text-sm mb-3">
                Des écarts ont été trouvés. Cela peut arriver après un changement de paramètre de
                report ou une micro-désynchronisation.
              </p>
              <Button size="sm" onClick={() => void repair()} disabled={isFixing}>
                <RefreshCw className={`h-4 w-4 mr-2 ${isFixing ? 'animate-spin' : ''}`} />
                Réparer automatiquement
              </Button>
            </div>
          </div>
          <ul
            className="max-h-[400px] overflow-y-auto border rounded-lg divide-y"
            tabIndex={0}
            aria-label="Anomalies détectées"
          >
            {issues.map((issue, index) => {
              const { icon, message, details } = describeIssue(issue, toggleCarryover);
              return (
                <li key={index} className="p-3 hover:bg-muted/50 transition-colors">
                  <div className="flex items-start gap-3">
                    {icon}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium break-words">{message}</p>
                      {details && (
                        <div className="mt-1 text-xs text-muted-foreground space-y-1">
                          {details}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex gap-2 items-center mb-2">
          <Info className="h-4 w-4 text-blue-600" />
          <h4 className="text-sm font-semibold text-blue-900">Comprendre le report (Rollover)</h4>
        </div>
        <p className="text-xs text-blue-800 leading-relaxed">
          Le report ajoute le reste du mois précédent à votre budget du mois en cours. Si vous aviez
          50€ restants et un budget de 50€, le nouveau budget sera de 100€. Si vous ne souhaitez pas
          ce comportement pour certains budgets,{' '}
          <strong>désactivez l'option "Reporter les restes"</strong> dans les paramètres de la
          catégorie correspondante.
        </p>
      </div>
    </div>
  );
}
