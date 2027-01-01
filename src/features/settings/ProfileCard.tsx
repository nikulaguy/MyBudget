import { useState, type FormEvent } from 'react';
import { Lock, UserCircle } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage, updateUserProfile } from '@/api';
import { useApp } from '@/app/AppContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RequiredNote } from '@/components/ui/required-note';
import { ChangePasswordDialog } from './ChangePasswordDialog';

export function ProfileCard() {
  const { state, dispatch } = useApp();
  const user = state.user!;
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      toast.error('Renseignez votre prénom et votre nom');
      return;
    }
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
        <CardTitle className="flex items-center gap-2">
          <UserCircle className="h-5 w-5" aria-hidden="true" />
          Mon profil
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <RequiredNote />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="profile-firstname">Prénom *</Label>
              <Input
                id="profile-firstname"
                className="h-12"
                autoComplete="given-name"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-lastname">Nom *</Label>
              <Input
                id="profile-lastname"
                className="h-12"
                autoComplete="family-name"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium">Email</p>
            <p className="text-sm text-muted-foreground break-all">{user.email}</p>
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              size="touch"
              onClick={() => setIsPasswordOpen(true)}
            >
              <Lock aria-hidden="true" />
              Changer le mot de passe
            </Button>
            <Button type="submit" size="touch" disabled={isUpdating}>
              {isUpdating ? 'Enregistrement...' : 'Enregistrer les modifications'}
            </Button>
          </div>
        </form>
        <ChangePasswordDialog open={isPasswordOpen} onClose={() => setIsPasswordOpen(false)} />
      </CardContent>
    </Card>
  );
}
