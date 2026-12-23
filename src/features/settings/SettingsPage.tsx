import { useState, type FormEvent } from 'react';
import { AlertTriangle, Bug, Lock, Trash2, UserCircle } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage, updateUserProfile } from '@/api';
import { useApp } from '@/app/AppContext';
import { PageTitle, usePageEntry } from '@/app/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AutoBackupManager } from './AutoBackupManager';
import { ChangePasswordDialog } from './ChangePasswordDialog';
import { DataRecovery } from './DataRecovery';
import { DeleteAccountDialog } from './DeleteAccountDialog';
import { DiagnosticPanel } from './DiagnosticPanel';
import { HouseholdManager } from './HouseholdManager';

function ProfileCard() {
  const { state, dispatch } = useApp();
  const user = state.user!;
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsUpdating(true);
    try {
      const updated = await updateUserProfile(user.id, firstName.trim(), lastName.trim());
      dispatch({ type: 'SET_USER', payload: updated });
      toast.success('Profil mis à jour');
    } catch (error) {
      toast.error(errorMessage(error, 'Erreur lors de la mise à jour du profil'));
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <UserCircle className="h-5 w-5" />
          <span>Mon profil</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="profile-firstname">Prénom</Label>
              <Input
                id="profile-firstname"
                autoComplete="given-name"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                placeholder="Prénom"
                disabled={isUpdating}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-lastname">Nom</Label>
              <Input
                id="profile-lastname"
                autoComplete="family-name"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                placeholder="Nom"
                disabled={isUpdating}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="profile-email">Email</Label>
            <Input
              id="profile-email"
              value={user.email}
              disabled
              aria-describedby="profile-email-help"
              className="bg-muted"
            />
            <p id="profile-email-help" className="text-xs text-muted-foreground">
              L'email ne peut pas être modifié
            </p>
          </div>
          <div className="flex flex-col sm:flex-row justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsPasswordOpen(true)}
              className="w-full sm:w-auto"
            >
              <Lock className="h-4 w-4 mr-2" />
              Changer le mot de passe
            </Button>
            <Button
              type="submit"
              disabled={isUpdating || (!firstName.trim() && !lastName.trim())}
              className="w-full sm:w-auto"
            >
              {isUpdating ? 'Enregistrement...' : 'Enregistrer les modifications'}
            </Button>
          </div>
        </form>
        <ChangePasswordDialog open={isPasswordOpen} onClose={() => setIsPasswordOpen(false)} />
      </CardContent>
    </Card>
  );
}

export function SettingsPage() {
  usePageEntry('Paramètres');
  const [isRecoveryOpen, setIsRecoveryOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  return (
    <div className="container mx-auto px-4 py-6 space-y-8">
      <div className="space-y-1">
        <PageTitle className="text-3xl font-bold">Paramètres</PageTitle>
        <p className="text-muted-foreground">
          Gérez votre profil, votre ménage partagé et vos sauvegardes
        </p>
      </div>

      <HouseholdManager />
      <ProfileCard />

      <Card className="border-blue-200">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Bug className="h-5 w-5 text-blue-600" />
            <span>Diagnostic & Réparation</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="font-medium text-orange-900">Données manquantes ou perdues ?</p>
                <p className="text-sm text-orange-800 mt-1">
                  Utilisez l'outil de récupération d'urgence pour analyser et restaurer vos données
                  depuis le serveur.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              className="w-full mt-3 border-orange-300 text-orange-700 hover:bg-orange-100 hover:text-orange-800"
              onClick={() => setIsRecoveryOpen(true)}
            >
              <AlertTriangle className="h-4 w-4 mr-2" />
              Outil de récupération d'urgence
            </Button>
            <Dialog open={isRecoveryOpen} onOpenChange={setIsRecoveryOpen}>
              <DialogContent className="max-w-[95vw] h-[90vh] p-0 overflow-hidden flex flex-col">
                <div className="flex-1 overflow-y-auto">
                  <DataRecovery />
                </div>
              </DialogContent>
            </Dialog>
          </div>
          <DiagnosticPanel />
          <AutoBackupManager />
        </CardContent>
      </Card>

      <Card className="border-destructive">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            <span>Zone dangereuse</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <h3 className="font-medium">Supprimer mon compte</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Une fois votre compte supprimé, toutes vos données seront définitivement effacées.
                Cette action est irréversible.
              </p>
            </div>
            <Button
              variant="destructive"
              onClick={() => setIsDeleteOpen(true)}
              className="w-full sm:w-auto"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Supprimer mon compte
            </Button>
          </div>
        </CardContent>
        <DeleteAccountDialog open={isDeleteOpen} onClose={() => setIsDeleteOpen(false)} />
      </Card>
    </div>
  );
}
