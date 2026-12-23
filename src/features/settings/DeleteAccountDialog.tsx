import { useState } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const CONFIRMATION = 'Supprimer';

export function DeleteAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { store } = useApp();
  const [text, setText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const close = () => {
    setText('');
    onClose();
  };

  const deleteAccount = async () => {
    setIsDeleting(true);
    try {
      await deleteOwnAccount();
      store.close();
      toast.success('Votre compte a été supprimé définitivement');
    } catch (error) {
      toast.error(errorMessage(error, 'Erreur lors de la suppression du compte'));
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
            ⚠️ Cette action est irréversible. Toutes vos données (budgets, dépenses, sauvegardes)
            seront définitivement supprimées.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-2 py-4">
          <Label htmlFor="delete-confirm" className="inline">
            Pour confirmer, tapez <span className="font-bold text-destructive">{CONFIRMATION}</span>
          </Label>
          <Input
            id="delete-confirm"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={CONFIRMATION}
            autoComplete="off"
            className="mt-2"
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuler</AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            size="touch"
            disabled={text !== CONFIRMATION || isDeleting}
            onClick={() => void deleteAccount()}
          >
            {isDeleting ? 'Suppression en cours...' : 'Supprimer définitivement'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
