import { useEffect } from 'react';
import { AlertCircle, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/app/AppContext';
import { PageTitle, usePageEntry } from '@/app/navigation';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { annualRemaining } from '@/domain/annual';
import { activeOnly, createId, findMonthlyBudget, referenceAmount } from '@/domain/budget';
import { DEFAULT_CATEGORIES, EXAMPLE_BUDGETS } from '@/domain/defaults';
import { BudgetCategoryBlock, type BudgetEntry } from './BudgetCategoryBlock';

export function HomePage() {
  const { state, dispatch } = useApp();
  usePageEntry('Accueil');

  useEffect(() => {
    dispatch({ type: 'INITIALIZE_MONTHLY_BUDGETS', payload: state.currentMonth });
  }, [state.currentMonth, dispatch]);

  const categories = activeOnly(state.budgetCategories);
  const references = activeOnly(state.budgetReferences);

  const budgetsOf = (categoryId: string): BudgetEntry[] =>
    references
      .filter((reference) => reference.categoryId === categoryId)
      .map((reference) => ({
        reference,
        currentAmount:
          findMonthlyBudget(state.monthlyBudgets, reference.id, state.currentMonth)
            ?.currentAmount ?? referenceAmount(state, reference),
        annualRemaining: annualRemaining(state, reference, state.currentMonth),
      }));

  const groups = categories
    .filter((category) => !category.parentId)
    .map((category) => ({
      category,
      budgets: budgetsOf(category.id),
      subCategories: categories
        .filter((item) => item.parentId === category.id)
        .map((item) => ({ category: item, budgets: budgetsOf(item.id) }))
        .filter((group) => group.budgets.length > 0),
    }))
    .filter((group) => group.budgets.length > 0 || group.subCategories.length > 0);

  const addExampleBudgets = () => {
    const existing = new Set(categories.map((category) => category.id));
    const budgets = EXAMPLE_BUDGETS.map((budget) => ({ ...budget, id: createId('budget') }));
    dispatch({
      type: 'BATCH_ADD_BUDGET_DATA',
      payload: {
        categories: DEFAULT_CATEGORIES.filter((category) => !existing.has(category.id)),
        budgets,
      },
    });
    dispatch({ type: 'INITIALIZE_MONTHLY_BUDGETS', payload: state.currentMonth });
    toast.success(`${budgets.length} budgets d'exemple créés !`);
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-full">
        <div>
          <PageTitle className="text-2xl sm:text-3xl text-[36px]">
            Bonjour {state.user?.firstName || 'Utilisateur'}
          </PageTitle>
        </div>

        <div className="space-y-5 sm:space-y-6">
          {groups.map((group) => (
            <BudgetCategoryBlock key={group.category.id} {...group} />
          ))}
        </div>

        {groups.length === 0 && (
          <Card className="border-2 border-dashed">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                Bienvenue sur MyBudget !
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="text-muted-foreground">
                  Vous n'avez encore créé aucun budget. Pour commencer :
                </p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-2">
                  <li>
                    Créez vos budgets personnalisés en cliquant sur le bouton <strong>+</strong> en
                    bas à droite
                  </li>
                  <li>Ou utilisez nos exemples de budgets pour démarrer rapidement</li>
                </ul>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <Button onClick={addExampleBudgets} className="flex-1">
                  <Sparkles className="h-4 w-4 mr-2" />
                  Créer des budgets d'exemple
                </Button>
              </div>
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Astuce</AlertTitle>
                <AlertDescription>
                  Les budgets d'exemple incluent : Alimentation, Transport, Loisirs, Vêtements,
                  Santé, Vacances, Cadeaux et Épargne. Vous pourrez les modifier ou les supprimer à
                  tout moment.
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
