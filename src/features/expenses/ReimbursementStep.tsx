import { useState, type KeyboardEvent } from 'react';
import { AlertCircle, Trash2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createId, formatAmount, roundCents } from '@/domain/budget';
import { groupedTotals, splitEvenly } from '@/domain/grouped';
import type { Reimbursement } from '@/domain/types';

const INPUT = 'h-9 bg-white text-[max(1rem,16px)] md:text-[max(1rem,16px)]';

function SummaryLine({
  label,
  amount,
  className = '',
}: {
  label: string;
  amount: number;
  className?: string;
}) {
  return (
    <div className="flex justify-between text-sm">
      <span>{label}</span>
      <span className={`font-medium ${className}`}>{formatAmount(amount)}</span>
    </div>
  );
}

/** Garde le texte saisi : « 0 » puis « 0,0 » valent zéro mais précèdent « 0,05 ». */
function AmountDueInput({
  id,
  amount,
  onChange,
}: {
  id: string;
  amount: number;
  onChange: (amount: number) => void;
}) {
  const [text, setText] = useState('');
  const isCurrent = (parseFloat(text) || 0) === amount;
  return (
    <Input
      id={id}
      type="number"
      inputMode="decimal"
      step="0.01"
      min="0"
      value={isCurrent ? text : String(amount)}
      onChange={(event) => {
        setText(event.target.value);
        onChange(parseFloat(event.target.value) || 0);
      }}
      placeholder="0.00"
      className={INPUT}
    />
  );
}

export function ReimbursementStep({
  totalAmount,
  reimbursements,
  onChange,
}: {
  totalAmount: number;
  reimbursements: Reimbursement[];
  onChange: (reimbursements: Reimbursement[]) => void;
}) {
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');

  const update = (id: string, change: Partial<Reimbursement>) =>
    onChange(
      reimbursements.map((item) =>
        item.id === id ? { ...item, ...change, lastModified: Date.now() } : item,
      ),
    );

  const addParticipant = () => {
    if (!newName.trim()) return;
    onChange([
      ...reimbursements,
      {
        id: createId('reimb'),
        debtorUserId: '',
        debtorUserName: newName.trim(),
        amountDue: parseFloat(newAmount) || 0,
        isPaid: false,
        lastModified: Date.now(),
      },
    ]);
    setNewName('');
    setNewAmount('');
    document.getElementById('new-member-name')?.focus();
  };

  const removeParticipant = (id: string) => {
    onChange(reimbursements.filter((item) => item.id !== id));
    document.getElementById('new-member-name')?.focus();
  };

  const addOnEnter = (event: KeyboardEvent) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    addParticipant();
  };

  const distributeEvenly = () => {
    const amountDue = splitEvenly(totalAmount, reimbursements.length);
    onChange(reimbursements.map((item) => ({ ...item, amountDue, lastModified: Date.now() })));
  };

  const totalDue = roundCents(reimbursements.reduce((sum, item) => sum + item.amountDue, 0));
  const { remainingAmount } = groupedTotals(totalAmount, reimbursements);
  const totalPaid = roundCents(totalAmount - remainingAmount);
  const remainingDue = roundCents(totalDue - totalPaid);
  // La part de la personne qui a payé n'est pas à rembourser : seul un dépassement est une erreur.
  const excess = roundCents(totalDue - totalAmount);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">Répartition des remboursements</h3>
        {reimbursements.length > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={distributeEvenly}>
            Répartir également
          </Button>
        )}
      </div>

      <div className="p-4 bg-muted rounded-lg space-y-2">
        <SummaryLine label="Montant total avancé:" amount={totalAmount} />
        <SummaryLine
          label="Total à rembourser:"
          amount={totalDue}
          className={excess > 0 ? 'text-orange-800' : ''}
        />
        <SummaryLine label="Déjà remboursé:" amount={totalPaid} className="text-green-800" />
        <SummaryLine
          label="Reste à rembourser:"
          amount={remainingDue}
          className={remainingDue > 0 ? 'text-red-700' : 'text-green-800'}
        />
      </div>

      <div role="status">
        {excess > 0 && (
          <div className="flex items-start gap-2 p-3 bg-orange-50 border border-orange-200 rounded-lg">
            <AlertCircle className="h-5 w-5 text-orange-700 shrink-0 mt-0.5" />
            <div className="text-sm text-orange-800">
              <p className="font-medium">Montants déséquilibrés</p>
              <p>Il y a {formatAmount(excess)} de trop.</p>
            </div>
          </div>
        )}
      </div>

      {reimbursements.length > 0 && (
        <div className="space-y-3" role="group" aria-labelledby="participants-label">
          <p
            id="participants-label"
            className="text-sm leading-none font-medium text-muted-foreground"
          >
            Participants:
          </p>
          {reimbursements.map((item) => (
            <div key={item.id} className="flex items-start gap-3 p-3 border rounded-lg">
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center gap-2">
                  <Input
                    type="text"
                    value={item.debtorUserName}
                    onChange={(event) => update(item.id, { debtorUserName: event.target.value })}
                    placeholder="Nom du participant"
                    aria-label="Nom du participant"
                    className={INPUT}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 shrink-0"
                    onClick={() => removeParticipant(item.id)}
                    aria-label={`Supprimer ${item.debtorUserName}`}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <Label
                    htmlFor={`due-${item.id}`}
                    className="text-sm text-muted-foreground w-24 shrink-0"
                  >
                    Montant:
                  </Label>
                  <AmountDueInput
                    id={`due-${item.id}`}
                    amount={item.amountDue}
                    onChange={(amountDue) => update(item.id, { amountDue })}
                  />
                  <span className="text-sm text-muted-foreground">€</span>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id={`paid-${item.id}`}
                    checked={item.isPaid}
                    onCheckedChange={(checked) =>
                      update(item.id, {
                        isPaid: checked === true,
                        paidAt: checked === true ? Date.now() : undefined,
                      })
                    }
                  />
                  <Label
                    htmlFor={`paid-${item.id}`}
                    className={`text-sm cursor-pointer ${item.isPaid ? 'text-green-700' : ''}`}
                  >
                    {item.isPaid ? 'Remboursé ✓' : 'Non remboursé'}
                  </Label>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div
        className="space-y-3 p-4 bg-muted/50 rounded-lg border-2 border-dashed"
        role="group"
        aria-labelledby="new-member-label"
      >
        <p id="new-member-label" className="text-sm leading-none font-medium">
          Ajouter un participant:
        </p>
        <div className="space-y-2">
          <Input
            id="new-member-name"
            type="text"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            onKeyDown={addOnEnter}
            placeholder="Nom du participant (ex: Pierre, Marie...)"
            aria-label="Nom du participant"
            className="min-h-[48px] bg-white text-[max(1rem,16px)] md:text-[max(1rem,16px)]"
          />
          <div className="flex items-center gap-2">
            <Input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={newAmount}
              onChange={(event) => setNewAmount(event.target.value)}
              onKeyDown={addOnEnter}
              placeholder="Montant à rembourser"
              aria-label="Montant à rembourser"
              className="min-h-[48px] flex-1 bg-white text-[max(1rem,16px)] md:text-[max(1rem,16px)]"
            />
            <span className="text-sm text-muted-foreground">€</span>
          </div>
          <Button
            type="button"
            onClick={addParticipant}
            disabled={!newName.trim()}
            className="w-full gap-2"
          >
            <UserPlus className="h-4 w-4" />
            Ajouter ce participant
          </Button>
        </div>
      </div>

      {reimbursements.length === 0 && (
        <div className="text-center p-6 text-muted-foreground text-sm bg-muted/30 rounded-lg">
          <p>Aucun participant ajouté pour l'instant.</p>
          <p className="text-xs mt-1">
            Ajoutez les personnes qui doivent vous rembourser ci-dessus.
          </p>
        </div>
      )}
    </div>
  );
}
