import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Check, LogOut, Mail, UserPlus, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import * as api from '@/api';
import type { Invitation } from '@/api';
import { useApp } from '@/app/AppContext';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { formatDateNumeric } from '@/domain/dates';
import type { User } from '@/domain/types';
import { plural } from '@/features/expenses/SearchField';

const NO_INVITATIONS = { sent: [] as Invitation[], received: [] as Invitation[] };

export function HouseholdManager() {
  const { state, changeHousehold } = useApp();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [invitations, setInvitations] = useState(NO_INVITATIONS);
  const [members, setMembers] = useState<User[]>([]);
  const householdId = state.user?.householdId;

  const loadInvitations = useCallback(async () => {
    try {
      setInvitations(await api.getInvitations());
    } catch {
      // La liste précédente reste affichée.
    }
  }, []);

  useEffect(() => {
    let isCurrent = true;
    void loadInvitations();
    if (!householdId) {
      setMembers([]);
      return;
    }
    api
      .getUsers()
      .then((users) => {
        if (isCurrent) setMembers(users.filter((user) => user.householdId === householdId));
      })
      .catch(() => {});
    return () => {
      isCurrent = false;
    };
  }, [householdId, loadInvitations]);

  const run = async (action: () => Promise<unknown>, success: string, failure: string) => {
    setIsLoading(true);
    try {
      await action();
      toast.success(success);
      await loadInvitations();
    } catch (error) {
      toast.error(api.errorMessage(error, failure));
    } finally {
      setIsLoading(false);
    }
  };

  const sendInvitation = (event: FormEvent) => {
    event.preventDefault();
    if (!email.includes('@')) {
      toast.error('Veuillez entrer une adresse email valide');
      return;
    }
    void run(
      async () => {
        // Crée le ménage au premier envoi.
        await changeHousehold(() => api.sendInvitation(email));
        setEmail('');
      },
      'Invitation envoyée avec succès !',
      "Erreur lors de l'envoi de l'invitation",
    );
  };

  const leaveHousehold = () => {
    if (
      !window.confirm(
        'Êtes-vous sûr de vouloir quitter ce ménage partagé ? Vos données personnelles seront restaurées si elles existent.',
      )
    ) {
      return;
    }
    void run(
      () => changeHousehold(api.leaveHousehold),
      'Vous avez quitté le ménage partagé',
      'Erreur lors de la sortie du ménage',
    );
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Statut du ménage
          </CardTitle>
          <CardDescription>Gérez votre ménage partagé et les invitations</CardDescription>
        </CardHeader>
        <CardContent>
          {householdId && members.length > 1 ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-primary/10 rounded-lg">
                <div>
                  <p className="font-medium">Vous faites partie d'un ménage partagé</p>
                  <p className="text-sm text-gray-600">
                    {members.length} membre{plural(members.length)}
                  </p>
                </div>
                <Badge variant="default">Actif</Badge>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-medium">Membres du ménage</h3>
                <ul className="space-y-2">
                  {members.map((member) => (
                    <li
                      key={member.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0"
                          aria-hidden="true"
                        >
                          <span className="text-sm font-medium">
                            {member.firstName.charAt(0)}
                            {member.lastName.charAt(0)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium">
                            {member.firstName} {member.lastName}
                            {member.id === state.user?.id && (
                              <span className="text-muted-foreground"> (vous)</span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground break-all">{member.email}</p>
                        </div>
                      </div>
                      {member.role === 'master' && <Badge variant="secondary">Admin</Badge>}
                    </li>
                  ))}
                </ul>
              </div>

              <Button
                variant="outline"
                onClick={leaveHousehold}
                disabled={isLoading}
                className="w-full"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Quitter le ménage partagé
              </Button>
            </div>
          ) : (
            <Alert role="note">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Vous n'êtes pas actuellement dans un ménage partagé. Invitez quelqu'un pour
                commencer à partager votre budget.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Inviter quelqu'un
          </CardTitle>
          <CardDescription>
            Invitez un membre de votre famille ou colocataire à partager votre budget
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={sendInvitation} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="invite-email">Adresse email</Label>
              <Input
                id="invite-email"
                type="email"
                placeholder="personne@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isLoading}
                aria-describedby="invite-email-help"
              />
              <p id="invite-email-help" className="text-xs text-muted-foreground">
                Cette personne recevra une invitation à rejoindre votre ménage partagé
              </p>
            </div>
            <Button type="submit" disabled={isLoading} className="w-full">
              <Mail className="h-4 w-4 mr-2" />
              Envoyer l'invitation
            </Button>
          </form>

          {invitations.sent.length > 0 && (
            <>
              <Separator className="my-4" />
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Invitations envoyées</h3>
                <ul className="space-y-2">
                  {invitations.sent.map((invitation) => (
                    <li
                      key={invitation.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium break-all">{invitation.toEmail}</p>
                          <p className="text-xs text-muted-foreground">
                            Envoyée le {formatDateNumeric(invitation.createdAt)}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          void run(
                            () => api.cancelInvitation(invitation.id),
                            'Invitation annulée',
                            "Erreur lors de l'annulation de l'invitation",
                          )
                        }
                        disabled={isLoading}
                        aria-label={`Annuler l'invitation de ${invitation.toEmail}`}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {invitations.received.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Invitations reçues
            </CardTitle>
            <CardDescription>
              Vous avez {invitations.received.length} invitation
              {plural(invitations.received.length)} en attente
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {invitations.received.map((invitation) => (
                <li key={invitation.id} className="p-4 border rounded-lg space-y-3">
                  <div>
                    <p className="font-medium">{invitation.fromUserName}</p>
                    <p className="text-sm text-muted-foreground">
                      vous invite à rejoindre son ménage partagé
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Reçue le {formatDateNumeric(invitation.createdAt)}
                    </p>
                  </div>
                  <Alert role="note">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      En acceptant, vos données personnelles seront sauvegardées et vous partagerez
                      le budget de {invitation.fromUserName.split(' ')[0]}.
                    </AlertDescription>
                  </Alert>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        void run(
                          () => changeHousehold(() => api.acceptInvitation(invitation.id)),
                          'Invitation acceptée ! Vous faites maintenant partie du ménage partagé.',
                          "Erreur lors de l'acceptation de l'invitation",
                        )
                      }
                      disabled={isLoading}
                      className="flex-1"
                    >
                      <Check className="h-4 w-4 mr-2" />
                      Accepter
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void run(
                          () => api.declineInvitation(invitation.id),
                          'Invitation refusée',
                          "Erreur lors du refus de l'invitation",
                        )
                      }
                      disabled={isLoading}
                      className="flex-1"
                    >
                      <X className="h-4 w-4 mr-2" />
                      Refuser
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
