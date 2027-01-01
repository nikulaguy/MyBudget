import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { toast } from 'sonner';
import { changePassword, errorMessage } from '@/api';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RequiredNote } from '@/components/ui/required-note';

const FIELDS = [
  { name: 'current', label: 'Mot de passe actuel', autoComplete: 'current-password' },
  { name: 'next', label: 'Nouveau mot de passe', autoComplete: 'new-password' },
  {
    name: 'confirmation',
    label: 'Confirmer le nouveau mot de passe',
    autoComplete: 'new-password',
  },
] as const;

const EMPTY = { current: '', next: '', confirmation: '' };

function ChangePasswordForm({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState(EMPTY);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (form.next !== form.confirmation) {
      setError('Les nouveaux mots de passe ne correspondent pas');
      return;
    }
    if (form.next.length < 6) {
      setError('Le nouveau mot de passe doit contenir au moins 6 caractères');
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      await changePassword(form.current, form.next);
      toast.success('Mot de passe mis à jour avec succès');
      onClose();
    } catch (cause) {
      setError(errorMessage(cause, 'Erreur lors de la mise à jour du mot de passe'));
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
      <RequiredNote />
      {FIELDS.map(({ name, label, autoComplete }) => (
        <div key={name} className="space-y-2">
          <Label htmlFor={`password-${name}`}>{label} *</Label>
          <Input
            id={`password-${name}`}
            type="password"
            autoComplete={autoComplete}
            value={form[name]}
            onChange={(event) => setForm({ ...form, [name]: event.target.value })}
            placeholder={label}
            required
          />
        </div>
      ))}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <AlertDialogFooter className="pt-4">
        <Button type="button" variant="outline" size="touch" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" size="touch" disabled={isLoading}>
          Changer le mot de passe
        </Button>
      </AlertDialogFooter>
    </form>
  );
}

export function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <AlertDialog open={open} onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-blue-600" />
            Changer de mot de passe
          </AlertDialogTitle>
          <AlertDialogDescription>
            Entrez votre mot de passe actuel et votre nouveau mot de passe.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ChangePasswordForm onClose={onClose} />
      </AlertDialogContent>
    </AlertDialog>
  );
}
