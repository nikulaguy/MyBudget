import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { LogOut, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import * as api from '@/api';
import type { Invitation } from '@/api';
import { useApp } from '@/app/AppContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDateNumeric } from '@/domain/dates';
import type { User } from '@/domain/types';
import { ConfirmDialog } from './ConfirmDialog';

const NO_INVITATIONS = { sent: [] as Invitation[], received: [] as Invitation[] };

export function HouseholdManager() {
  const { state, changeHousehold } = useApp();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [invitations, setInvitations] = useState(NO_INVITATIONS);
  const [members, setMembers] = useState<User[] | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [isLeaveOpen, setIsLeaveOpen] = useState(false);
  const householdId = state.user?.householdId;

  const loadInvitations = useCallback(async () => {
    try {
      setInvitations(await api.getInvitations());
    } catch {
      // La liste précédente reste affichée.
    }
  }, []);

  const loadMembers = useCallback(async () => {
    setHasFailed(false);
    if (!householdId) return;
    try {
      const users = await api.getUsers();
      setMembers(users.filter((user) => user.householdId === householdId));
    } catch {
      setHasFailed(true);
    }
  }, [householdId]);

  useEffect(() => {
    setMembers(null);
    void loadInvitations();
    void loadMembers();
  }, [loadInvitations, loadMembers]);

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
        await changeHousehold(() => api.sendInvitation(email.trim()));
        setEmail('');
      },
      'Invitation créée',
      "L'invitation n'a pas pu être créée",
    );
  };

  const leaveHousehold = () =>
    run(
      () => changeHousehold(api.leaveHousehold),
      'Vous avez quitté le ménage',
      "Vous n'avez pas pu quitter le ménage",
    ).finally(() => setIsLeaveOpen(false));

  const isShared = !!members && members.length > 1;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" aria-hidden="true" />
          Mon ménage
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {invitations.received.length > 0 && (
          <section aria-labelledby="received-title" className="space-y-3">
            <h3 id="received-title" className="font-medium">
              Invitations reçues
            </h3>
            <ul className="space-y-3">
              {invitations.received.map((invitation) => (
                <li key={invitation.id} className="p-4 border rounded-lg space-y-3">
                  <div className="space-y-1">
                    <p className="font-medium">
                      {invitation.fromUserName} vous invite dans son ménage
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {householdId
                        ? "Vous faites déjà partie d'un ménage : vous ne pouvez pas accepter."
                        : 'En acceptant, vous partagerez son budget. Vos données actuelles seront mises de côté.'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Reçue le {formatDateNumeric(invitation.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-col-reverse sm:flex-row gap-2">
                    <Button
                      variant="outline"
                      size="touch"
                      onClick={() =>
                        void run(
                          () => api.declineInvitation(invitation.id),
                          'Invitation refusée',
                          "Erreur lors du refus de l'invitation",
                        )
                      }
                      disabled={isLoading}
                    >
                      Refuser
                    </Button>
                    {!householdId && (
                      <Button
                        size="touch"
                        onClick={() =>
                          void run(
                            () => changeHousehold(() => api.acceptInvitation(invitation.id)),
                            'Vous faites maintenant partie du ménage',
                            "Erreur lors de l'acceptation de l'invitation",
                          )
                        }
                        disabled={isLoading}
                      >
                        Accepter
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="members-title" className="space-y-3">
          <h3 id="members-title" className="font-medium">
            Membres
          </h3>
          {hasFailed ? (
            <div role="alert" className="space-y-3">
              <p className="text-sm">Les membres du ménage n'ont pas pu être chargés.</p>
              <Button variant="outline" size="touch" onClick={() => void loadMembers()}>
                Réessayer
              </Button>
            </div>
          ) : householdId && !members ? (
            <p role="status" className="text-sm text-muted-foreground">
              Chargement des membres...
            </p>
          ) : isShared ? (
            <>
              <ul className="border rounded-lg divide-y">
                {members.map((member) => (
                  <li key={member.id} className="flex items-center gap-3 p-3">
                    <div
                      className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0 text-sm font-medium"
                      aria-hidden="true"
                    >
                      {member.firstName.charAt(0)}
                      {member.lastName.charAt(0)}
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
                  </li>
                ))}
              </ul>
              <Button
                variant="outline"
                size="touch"
                onClick={() => setIsLeaveOpen(true)}
                disabled={isLoading}
                className="w-full sm:w-auto"
              >
                <LogOut aria-hidden="true" />
                Quitter le ménage
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Vous êtes seul pour l'instant. Invitez quelqu'un pour partager votre budget.
            </p>
          )}
        </section>

        <section aria-labelledby="invite-title" className="space-y-3">
          <h3 id="invite-title" className="font-medium">
            Inviter quelqu'un
          </h3>
          <form onSubmit={sendInvitation} className="space-y-2">
            <Label htmlFor="invite-email">Adresse email</Label>
            <div className="grid gap-3 sm:flex">
              <Input
                id="invite-email"
                className="h-12"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isLoading}
                aria-describedby="invite-email-help"
              />
              <Button type="submit" size="touch" disabled={isLoading}>
                Inviter
              </Button>
            </div>
            <p id="invite-email-help" className="text-sm text-muted-foreground">
              Aucun email n'est envoyé : prévenez la personne. Elle rejoindra le ménage en créant un
              compte avec cette adresse, ou en acceptant l'invitation dans ses Paramètres.
            </p>
          </form>
          {invitations.sent.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Invitations en attente</h4>
              <ul className="border rounded-lg divide-y">
                {invitations.sent.map((invitation) => (
                  <li key={invitation.id} className="flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium break-all">{invitation.toEmail}</p>
                      <p className="text-xs text-muted-foreground">
                        Créée le {formatDateNumeric(invitation.createdAt)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="touch"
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
                      <X aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </CardContent>

      <ConfirmDialog
        open={isLeaveOpen}
        title="Quitter le ménage ?"
        description="Vous n'aurez plus accès au budget commun, qui reste aux autres membres. Vous retrouverez vos données d'avant le ménage, si elles existent. Pour revenir, il faudra qu'un membre vous invite à nouveau."
        confirmLabel="Quitter le ménage"
        isBusy={isLoading}
        onConfirm={() => void leaveHousehold()}
        onClose={() => setIsLeaveOpen(false)}
      />
    </Card>
  );
}
