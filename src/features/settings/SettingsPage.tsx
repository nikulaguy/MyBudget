import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { PageTitle, usePageEntry } from '@/app/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DataCard } from './DataCard';
import { DeleteAccountDialog } from './DeleteAccountDialog';
import { HouseholdManager } from './HouseholdManager';
import { ProfileCard } from './ProfileCard';

function DeleteAccountCard() {
  const isShared = !!useApp().state.user?.householdId;
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trash2 className="h-5 w-5" aria-hidden="true" />
          Suppression du compte
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Votre compte et vos données personnelles seront effacés définitivement.
          {isShared && ' Le budget commun reste accessible aux autres membres du ménage.'}
        </p>
        <Button
          variant="destructive"
          size="touch"
          onClick={() => setIsOpen(true)}
          className="w-full sm:w-auto"
        >
          Supprimer mon compte
        </Button>
      </CardContent>
      <DeleteAccountDialog open={isOpen} onClose={() => setIsOpen(false)} />
    </Card>
  );
}

export function SettingsPage() {
  usePageEntry('Paramètres');
  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="space-y-1">
        <PageTitle>Paramètres</PageTitle>
        <p className="text-muted-foreground">Votre profil, votre ménage et vos sauvegardes</p>
      </div>
      <ProfileCard />
      <HouseholdManager />
      <DataCard />
      <DeleteAccountCard />
    </div>
  );
}
