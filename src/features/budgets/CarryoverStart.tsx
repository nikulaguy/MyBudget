import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { formatMonthLong, ofMonth, shiftMonth } from '@/domain/dates';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Choix du premier mois qui reçoit le reste du mois précédent. */
export function CarryoverStart({
  month,
  isCarried,
  savedStart,
  value,
  onChange,
}: {
  /** Mois affiché. */
  month: string;
  /** Vrai si le mois affiché reçoit déjà un report. */
  isCarried: boolean;
  savedStart: string;
  value: string;
  onChange: (start: string) => void;
}) {
  const next = shiftMonth(month, 1);
  const options = [
    {
      start: month,
      label: `Dès ${formatMonthLong(month)}`,
      help: `Le reste ${ofMonth(shiftMonth(month, -1))} s'ajoute à ${formatMonthLong(month)}, puis de mois en mois.`,
    },
    {
      start: next,
      label: `À partir ${ofMonth(next)}`,
      help: isCarried
        ? `${capitalize(formatMonthLong(month))} ne reçoit plus de report. Son reste s'ajoute à ${formatMonthLong(next)}.`
        : `${capitalize(formatMonthLong(month))} garde son montant actuel. Son reste s'ajoute à ${formatMonthLong(next)}.`,
    },
  ];
  // Début déjà enregistré, plus lointain que les deux mois proposés.
  if (savedStart > next) {
    options.push({
      start: savedStart,
      label: `À partir ${ofMonth(savedStart)}`,
      help: `Le reste ${ofMonth(shiftMonth(savedStart, -1))} s'ajoute à ${formatMonthLong(savedStart)}.`,
    });
  }

  return (
    <div className="space-y-3 border-t pt-4">
      <p id="carryover-start" className="text-sm leading-none font-medium">
        Début du report
      </p>
      <RadioGroup aria-labelledby="carryover-start" value={value} onValueChange={onChange}>
        {options.map(({ start, label, help }) => (
          <div key={start} className="flex items-start space-x-3">
            <RadioGroupItem
              value={start}
              id={`carryover-${start}`}
              aria-describedby={`carryover-${start}-help`}
              className="mt-0.5"
            />
            <div className="flex-1 min-w-0 space-y-1">
              <Label htmlFor={`carryover-${start}`} className="cursor-pointer leading-5">
                {label}
              </Label>
              <p id={`carryover-${start}-help`} className="text-sm text-muted-foreground">
                {help}
              </p>
            </div>
          </div>
        ))}
      </RadioGroup>
    </div>
  );
}
