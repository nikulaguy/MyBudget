import { useState, type FormEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { deleteOwnAccount, errorMessage } from '@/api';
import { useApp } from '@/app/AppContext';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/features/auth/PasswordInput';

export function DeleteAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, store } = useApp();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const close = () => {
    setPassword('');
    setError(null);
    onClose();
  };

  const deleteAccount = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsDeleting(true);
    try {
      await deleteOwnAccount(password);
      store.close();
      toast.success('Votre compte a été supprimé définitivement');
    } catch (cause) {
      setError(errorMessage(cause, 'Erreur lors de la suppression du compte'));
      setIsDeleting(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={close}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Supprimer définitivement votre compte
          </AlertDialogTitle>
          <AlertDialogDescription>
            Cette action est irréversible. Votre compte et vos données personnelles seront effacés.
            {state.user?.householdId &&
              ' Le budget commun reste accessible aux autres membres du ménage.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <form onSubmit={(event) => void deleteAccount(event)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="delete-password">Mot de passe</Label>
            <PasswordInput
              id="delete-password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-describedby={error ? 'delete-error' : undefined}
              required
            />
            {error && (
              <p id="delete-error" role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Annuler</AlertDialogCancel>
            <Button type="submit" variant="destructive" size="touch" disabled={isDeleting}>
              {isDeleting ? 'Suppression en cours...' : 'Supprimer définitivement'}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
