import { SwitchField } from './SwitchField';

export function CarryoverSwitch(props: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <SwitchField
      id="allow-carryover"
      label="Reporter les restes sur le mois suivant"
      help="Si activé, le reste (positif ou négatif) sera ajouté au budget du mois suivant"
      {...props}
    />
  );
}
