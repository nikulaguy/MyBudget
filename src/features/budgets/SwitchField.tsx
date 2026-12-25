import type { ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

/** Interrupteur avec son aide. `children` reçoit les réglages qui en dépendent. */
export function SwitchField({
  id,
  label,
  help,
  checked,
  onChange,
  children,
}: {
  id: string;
  label: string;
  help: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-4 rounded-lg border p-4 min-w-0">
      <div className="flex items-center justify-between space-x-3">
        <div className="flex-1 space-y-1">
          <Label htmlFor={id} className="cursor-pointer">
            {label}
          </Label>
          <p id={`${id}-help`} className="text-sm text-muted-foreground">
            {help}
          </p>
        </div>
        <Switch
          id={id}
          checked={checked}
          onCheckedChange={onChange}
          aria-describedby={`${id}-help`}
        />
      </div>
      {children}
    </div>
  );
}
