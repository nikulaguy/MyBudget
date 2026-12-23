import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export function CarryoverSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between space-x-3 rounded-lg border p-4">
      <div className="flex-1 space-y-1">
        <Label htmlFor="allow-carryover" className="cursor-pointer">
          Reporter les restes sur le mois suivant
        </Label>
        <p id="allow-carryover-help" className="text-sm text-muted-foreground">
          Si activé, le reste (positif ou négatif) sera ajouté au budget du mois suivant
        </p>
      </div>
      <Switch
        id="allow-carryover"
        checked={checked}
        onCheckedChange={onChange}
        aria-describedby="allow-carryover-help"
      />
    </div>
  );
}
