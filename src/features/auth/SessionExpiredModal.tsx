import { useState, type FormEvent } from 'react';
import { errorMessage } from '@/api';
import { useApp } from '@/app/AppContext';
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

export function SessionExpiredModal() {
  const { state, store, isSessionExpired, reconnect, signout } = useApp();
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleReconnect = async (event: FormEvent) => {
    event.preventDefault();
    if (!password) {
      setError('Veuillez entrer votre mot de passe');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      await reconnect(password);
      setPassword('');
    } catch (cause) {
      setError(errorMessage(cause, 'Erreur de reconnexion'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AlertDialog open={isSessionExpired}>
      <AlertDialogContent>
        <form onSubmit={handleReconnect} className="grid gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <span className="text-2xl" aria-hidden="true">
                🔐
              </span>
              Session expirée
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>Votre session a expiré car vous vous êtes connecté(e) sur un autre appareil.</p>
                {store.isDirty && (
                  <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                    <p className="text-yellow-800 font-medium">
                      ⚠️ Vous avez des modifications non sauvegardées !
                    </p>
                    <p className="text-yellow-700 text-sm mt-1">
                      Reconnectez-vous pour les sauvegarder sur le serveur.
                    </p>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
            <div className="space-y-2 pt-2 text-sm text-muted-foreground">
              <Label htmlFor="reconnect-password">Reconnectez-vous avec votre mot de passe</Label>
              <Input
                id="reconnect-password"
                type="password"
                autoComplete="current-password"
                placeholder="Mot de passe"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isLoading}
                aria-describedby="reconnect-account"
                className="mt-1"
              />
              <p id="reconnect-account" className="text-sm text-gray-500">
                Connecté en tant que : <strong>{state.user?.email}</strong>
              </p>
            </div>
            {error && (
              <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-md">
                <p className="text-red-800 text-sm">{error}</p>
              </div>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              type="button"
              variant="outline"
              size="touch"
              onClick={() => void signout()}
              disabled={isLoading}
            >
              Se déconnecter
            </Button>
            <Button type="submit" size="touch" disabled={isLoading || !password}>
              {isLoading ? 'Reconnexion...' : 'Se reconnecter'}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
