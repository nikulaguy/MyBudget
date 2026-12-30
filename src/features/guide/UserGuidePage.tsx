import {
  BookOpen,
  Home,
  Receipt,
  BarChart3,
  BookMarked,
  Settings,
  Plus,
  Search,
  Calendar,
  Users,
  ArrowRight,
  ArrowLeft,
  ArrowLeftRight,
} from 'lucide-react';
import { PageTitle, usePageEntry } from '@/app/navigation';
import { Button } from '@/components/ui/button';
export function UserGuidePage({ onBack }: { onBack: () => void }) {
  usePageEntry("Notice d'utilisation");
  return (
    <div className="min-h-screen bg-page-background">
      <div className="sticky top-0 z-10 bg-background border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center space-x-3">
            <Button variant="ghost" size="icon" onClick={onBack} aria-label="Retour">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex items-center space-x-2">
              <BookOpen className="h-6 w-6 text-primary" />
              <PageTitle>Notice d'utilisation</PageTitle>
            </div>
          </div>
        </div>
      </div>
      <div className="container mx-auto px-4 py-6 max-w-4xl">
        <div className="space-y-6">
          <section>
            <h2 className="text-lg font-semibold mb-2">Bienvenue sur MyBudget 💰</h2>
            <p className="text-sm text-muted-foreground">
              MyBudget est une application de gestion de budget en temps réel qui vous permet de
              suivre vos dépenses, de gérer plusieurs budgets et de collaborer avec d'autres
              utilisateurs dans un ménage partagé.
            </p>
          </section>
          <section className="border-t pt-4">
            <h2 className="text-lg font-semibold mb-3 flex items-center">
              <Calendar className="h-5 w-5 mr-2" />
              Navigation par mois
            </h2>
            <p className="text-sm text-muted-foreground mb-2">
              Sur les pages Accueil, Dépenses et Vue d'ensemble, vous trouverez en haut de l'écran :
            </p>
            <ul className="space-y-1 text-sm text-muted-foreground ml-4">
              <li>
                • <strong>Boutons &lt; et &gt;</strong> : Naviguez entre les mois
              </li>
              <li>
                • <strong>Mois actuel</strong> : Affiché au centre avec l'icône calendrier
              </li>
              <li>
                • <strong>Report des budgets</strong> : Vous pouvez configurer chaque catégorie pour
                décider si le solde restant de ses budgets se reporte d'un mois à l'autre (voir page
                Budgets).
              </li>
            </ul>
          </section>
          <section className="border-t pt-4">
            <h2 className="text-lg font-semibold mb-3">Les pages principales</h2>
            <div className="space-y-4">
              <div className="bg-card border p-4 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <Home className="h-4 w-4 text-primary" />
                  <h3 className="font-medium">Accueil</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  Page principale qui affiche tous vos budgets organisés par catégories.
                </p>
                <ul className="space-y-1 text-sm text-muted-foreground ml-4">
                  <li>• Visualisez le solde restant de chaque budget avec une jauge colorée</li>
                  <li>• Cliquez sur un budget pour voir ses dépenses détaillées</li>
                  <li>• Les budgets vides sont identifiés par le message "Vide"</li>
                </ul>
              </div>
              <div className="bg-card border p-4 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <Receipt className="h-4 w-4 text-primary" />
                  <h3 className="font-medium">Dépenses</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  Liste complète de toutes les dépenses du mois en cours.
                </p>
                <ul className="space-y-1 text-sm text-muted-foreground ml-4">
                  <li>• Recherchez par montant, description, nom d'utilisateur ou catégorie</li>
                  <li>• Modifiez une dépense en cliquant sur l'icône crayon</li>
                  <li>• Supprimez une dépense en cliquant sur l'icône corbeille</li>
                  <li>• Visualisez le total des dépenses et des ajouts</li>
                </ul>
              </div>
              <div className="bg-card border p-4 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  <h3 className="font-medium">Vue d'ensemble</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  Tableau de bord avec statistiques et vue par catégories.
                </p>
                <ul className="space-y-1 text-sm text-muted-foreground ml-4">
                  <li>• Consultez le budget total, les dépenses et le reste à dépenser</li>
                  <li>• Nombre total de dépenses du mois</li>
                  <li>• Budgets organisés par catégories avec jauges de progression</li>
                </ul>
              </div>
              <div className="bg-card border p-4 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <BookMarked className="h-4 w-4 text-primary" />
                  <h3 className="font-medium">Budgets</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  Gérez vos budgets de référence et catégories.
                </p>
                <ul className="space-y-1 text-sm text-muted-foreground ml-4">
                  <li>• Créez des catégories (ex: Maison, Transport, Loisirs)</li>
                  <li>• Ajoutez des budgets avec un montant de référence mensuel</li>
                  <li>
                    • <strong>Option de report</strong> : Activez ou non le report du solde restant
                    d'un mois à l'autre, dès le mois affiché ou à partir du mois suivant
                  </li>
                  <li>• Modifiez ou supprimez vos budgets et catégories</li>
                  <li>• Les budgets s'affichent organisés par catégories</li>
                </ul>
              </div>
              <div className="bg-card border p-4 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <Settings className="h-4 w-4 text-primary" />
                  <h3 className="font-medium">Paramètres</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  Gérez votre profil, ménage partagé et sauvegardes.
                </p>
                <ul className="space-y-1 text-sm text-muted-foreground ml-4">
                  <li>• Modifiez vos informations personnelles</li>
                  <li>• Changez votre mot de passe</li>
                  <li>• Gérez les invitations au ménage partagé</li>
                  <li>• Restaurez une sauvegarde automatique, exportez ou importez vos données</li>
                </ul>
              </div>
            </div>
          </section>
          <section className="border-t pt-4">
            <h2 className="text-lg font-semibold mb-3">Fonctionnalités clés</h2>
            <div className="space-y-3">
              <div>
                <div className="flex items-center space-x-2 mb-1">
                  <Plus className="h-4 w-4 text-green-700" />
                  <h3 className="font-medium text-sm">Ajouter une dépense</h3>
                </div>
                <p className="text-sm text-muted-foreground ml-6">
                  Cliquez sur le bouton <strong>+</strong> flottant en bas à droite. Remplissez le
                  montant, la description, choisissez un budget et validez. Vous pouvez aussi
                  ajouter la date et marquer comme "ajout" au lieu de dépense.
                </p>
              </div>
              <div>
                <div className="flex items-center space-x-2 mb-1">
                  <Search className="h-4 w-4 text-blue-600" />
                  <h3 className="font-medium text-sm">Recherche globale</h3>
                </div>
                <p className="text-sm text-muted-foreground ml-6">
                  Cliquez sur l'icône loupe dans le header pour rechercher dans{' '}
                  <strong>toutes les dépenses d'un mois</strong>, à choisir dans la liste des mois.
                  Recherchez par montant, description, utilisateur, budget ou date.
                </p>
              </div>
              <div>
                <div className="flex items-center space-x-2 mb-1">
                  <Users className="h-4 w-4 text-purple-600" />
                  <h3 className="font-medium text-sm">Ménage partagé</h3>
                </div>
                <p className="text-sm text-muted-foreground ml-6">
                  Lorsque vous faites partie d'un ménage partagé (icône 👥 dans le header), toutes
                  vos données sont <strong>synchronisées en temps réel</strong> avec les autres
                  membres. Chaque dépense affiche le nom de l'utilisateur qui l'a créée.
                </p>
              </div>
              <div>
                <div className="flex items-center space-x-2 mb-1">
                  <ArrowRight className="h-4 w-4 text-orange-700" />
                  <h3 className="font-medium text-sm">Détection de doublons</h3>
                </div>
                <p className="text-sm text-muted-foreground ml-6">
                  MyBudget détecte automatiquement les dépenses similaires (même montant dans le
                  mois en cours ou le mois précédent) et vous avertit avant d'ajouter une
                  potentielle dépense en double.
                </p>
              </div>
              <div>
                <div className="flex items-center space-x-2 mb-1">
                  <ArrowLeftRight className="h-4 w-4 text-blue-600" />
                  <h3 className="font-medium text-sm">Virements des livrets</h3>
                </div>
                <p className="text-sm text-muted-foreground ml-6">
                  Un livret met de côté l'argent d'autres budgets. Pour en déclarer un, activez{' '}
                  <strong>Ce budget est un livret</strong> en ajoutant ou en modifiant un budget.
                  Une dépense d'un budget mensuel ou annuel est aussi déduite du livret qui le
                  finance, et un ajout d'argent y est ajouté. Ouvrez la liste du livret pour cocher
                  les virements faits et voir les totaux à virer, vers le compte commun pour les
                  dépenses, vers le livret pour les ajouts.
                </p>
              </div>
              <div>
                <div className="flex items-center space-x-2 mb-1">
                  <BookOpen className="h-4 w-4 text-indigo-600" />
                  <h3 className="font-medium text-sm">Sauvegardes automatiques</h3>
                </div>
                <p className="text-sm text-muted-foreground ml-6">
                  MyBudget sauvegarde vos données pendant que vous l'utilisez. Dans les Paramètres,
                  restaurez une sauvegarde récente, ou exportez un fichier à garder sur votre
                  appareil. En ménage partagé, une restauration s'applique à tous les membres.
                </p>
              </div>
            </div>
          </section>
          <section className="border-t pt-4">
            <h2 className="text-lg font-semibold mb-3">💡 Conseils d'utilisation</h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start">
                <span className="mr-2">1.</span>
                <span>
                  <strong>Créez des catégories logiques</strong> : Organisez vos budgets par thème
                  (Alimentation, Logement, Transport, etc.)
                </span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">2.</span>
                <span>
                  <strong>Définissez des budgets réalistes</strong> : Basez-vous sur vos dépenses
                  réelles des mois précédents
                </span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">3.</span>
                <span>
                  <strong>Ajoutez vos dépenses régulièrement</strong> : Plus vous êtes à jour, plus
                  la gestion est facile
                </span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">4.</span>
                <span>
                  <strong>Utilisez la recherche</strong> : Retrouvez rapidement une dépense ancienne
                  avec la recherche globale
                </span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">5.</span>
                <span>
                  <strong>Configurez le report</strong> : Activez l'option de report pour les
                  budgets où vous souhaitez cumuler le solde restant
                </span>
              </li>
            </ul>
          </section>
          <section className="border-t pt-4 bg-primary/5 p-4 rounded-lg mb-8">
            <p className="text-sm text-center text-muted-foreground">
              Une erreur de saisie importante ? Restaurez une <strong>sauvegarde</strong> dans les
              Paramètres, section Données.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
