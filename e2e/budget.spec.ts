import {
  addExpense,
  budgetCard,
  expect,
  expectAccessible,
  expectNoOverflow,
  goTo,
  signin,
  test,
} from './helpers';
import { NEXT_MONTH } from './server';

test('ajoute, modifie, déplace et supprime une dépense', async ({ page, server }) => {
  await signin(page);
  await addExpense(page, 'Santé', '12.30', 'Pharmacie');
  await expect(budgetCard(page, 'Santé')).toContainText('47.70€');

  await page.getByRole('button', { name: 'Voir les dépenses de Santé' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Santé' })).toBeFocused();
  await page.getByRole('button', { name: 'Modifier la dépense Pharmacie' }).click();
  await page.getByLabel('Montant (€) *').fill('20');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('20.00€')).toBeVisible();

  await page.getByRole('button', { name: 'Modifier la dépense Pharmacie' }).click();
  await page.getByLabel('Budget *').click();
  await page.getByRole('option', { name: /^Vacances/ }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Aucune dépense enregistrée pour ce budget')).toBeVisible();

  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('button', { name: 'Voir les dépenses de Santé' })).toBeFocused();
  await expect(budgetCard(page, 'Vacances')).toContainText('90.00€');

  await goTo(page, 'Dépenses');
  await page.getByRole('button', { name: 'Supprimer la dépense Pharmacie' }).click();
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect(page.getByText('Pharmacie')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect.poll(() => server.data.get('h1')!.monthlyBudgets![3].currentAmount).toBe(110);
});

test("garde le même reste sur l'année d'un mois à l'autre", async ({ page, server }) => {
  // Mois suivant déjà créé avec un ancien montant.
  server.data.get('h1')!.monthlyBudgets!.push({
    id: `b6-${NEXT_MONTH}`,
    budgetReferenceId: 'b6',
    month: NEXT_MONTH,
    initialAmount: 45,
    currentAmount: 45,
    expenses: [],
  });
  await signin(page);
  const card = budgetCard(page, 'Santé');
  const year = async () => {
    const text = await card.getByText("Reste sur l'année :").locator('..').innerText();
    return Number(/([\d.-]+)€/.exec(text)![1]);
  };
  await page.getByRole('button', { name: 'Mois suivant' }).click();
  await expect(card).toContainText('Reste :60.00€');
  const before = await year();
  await addExpense(page, 'Santé', '7', 'Pharmacie');
  await expect(card).toContainText('Reste :53.00€');
  expect(await year()).toBeCloseTo(before - 7);
  await expect(budgetCard(page, 'Alimentation')).not.toContainText("Reste sur l'année");
});

test('prévient avant un doublon', async ({ page }) => {
  await signin(page);
  await page.getByRole('button', { name: 'Ajouter une dépense à Santé' }).click();
  await page.getByLabel('Montant (€) *').fill('90');
  await page.getByLabel('Description *').fill('Lunettes');
  await page.getByRole('button', { name: 'Ajouter la dépense' }).click();
  const warning = page.getByRole('dialog', { name: 'Dépense similaire détectée' });
  await expect(warning).toContainText('Hôtel');
  await warning.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByLabel('Description *')).toHaveValue('Lunettes');
  await page.getByRole('button', { name: 'Ajouter la dépense' }).click();
  await page.getByRole('button', { name: "Confirmer l'ajout" }).click();
  await expect(budgetCard(page, 'Santé')).toContainText('-30.00€');
});

for (const width of [1280, 390]) {
  test(`prévient d'un doublon saisi dans un autre mois (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await signin(page);
    await page.getByRole('button', { name: 'Mois suivant' }).click();
    // Rangée dans le mois suivant, mais datée d'aujourd'hui.
    await addExpense(page, 'Santé', '7', 'Pharmacie');
    for (const month of ['Mois suivant', 'Mois précédent']) {
      await page.getByRole('button', { name: month }).click();
      await page.getByRole('button', { name: 'Ajouter une dépense à Santé' }).click();
      await page.getByLabel('Montant (€) *').fill('7');
      await page.getByLabel('Description *').fill('Médicaments');
      await page.getByRole('button', { name: 'Ajouter la dépense' }).click();
      const warning = page.getByRole('dialog', { name: 'Dépense similaire détectée' });
      await expect(warning).toContainText('Pharmacie');
      await expectAccessible(page);
      await expectNoOverflow(page);
      await warning.getByRole('button', { name: 'Annuler' }).click();
      await page.getByRole('button', { name: 'Annuler' }).click();
    }
  });
}

test('crée une dépense groupée puis encaisse un remboursement', async ({ page }) => {
  await signin(page);
  await page.getByRole('button', { name: "Menu d'actions rapides" }).click();
  await page.getByRole('menuitem', { name: 'Ajouter une dépense groupée' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Budget *')).toContainText('Spectacles');
  await dialog.getByLabel('Montant total (€) *').fill('30');
  await dialog.getByLabel('Description *').fill('Théâtre');
  await dialog.getByRole('button', { name: 'Suivant' }).click();
  await dialog.getByLabel('Nom du participant').fill('Inès');
  await dialog.getByRole('button', { name: 'Ajouter ce participant' }).click();
  await dialog.getByRole('button', { name: 'Répartir également' }).click();
  await expect(dialog.getByLabel('Montant:')).toHaveValue('15');
  await expect(dialog.getByText('Montants déséquilibrés')).toBeHidden();
  await dialog.getByLabel('Montant:').press('ControlOrMeta+a');
  await dialog.getByLabel('Montant:').pressSequentially('0.05');
  await expect(dialog.getByLabel('Montant:')).toHaveValue('0.05');
  await dialog.getByLabel('Montant:').fill('31');
  await expect(dialog.getByText('Il y a 1.00€ de trop.')).toBeVisible();
  await dialog.getByLabel('Montant:').fill('15');
  await dialog.getByRole('button', { name: 'Créer la dépense' }).click();
  await expect(budgetCard(page, 'Spectacles')).toContainText('-10.00€');

  await goTo(page, 'Dettes');
  await page.getByRole('checkbox', { name: 'Inès' }).click();
  await expect(page.getByText('Inès')).toBeHidden();
  await goTo(page, 'Accueil');
  await expect(budgetCard(page, 'Spectacles')).toContainText('5.00€');
});

test('reporte le solde sur le mois suivant selon la catégorie', async ({ page }) => {
  await signin(page);
  await page.getByRole('button', { name: 'Mois suivant' }).click();
  await expect(budgetCard(page, 'Alimentation')).toContainText('779.50€');
  await expect(budgetCard(page, 'Transport')).toContainText('80.00€');
  await expect(budgetCard(page, 'Vacances')).toContainText('200.00€');
  await page.getByRole('button', { name: 'Mois précédent' }).click();
  await addExpense(page, 'Alimentation', '79.50', 'Courses');
  await page.getByRole('button', { name: 'Mois suivant' }).click();
  await expect(budgetCard(page, 'Alimentation')).toContainText('700.00€');
});

test('ne réécrit pas les mois précédents quand un montant change', async ({ page }) => {
  await signin(page);
  await page.getByRole('button', { name: 'Mois suivant' }).click();
  await goTo(page, 'Budgets');
  await page.getByRole('button', { name: 'Modifier Alimentation' }).click();
  await page.getByLabel(/^Montant/).fill('450');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await goTo(page, 'Accueil');
  await expect(budgetCard(page, 'Alimentation')).toContainText('829.50€');
  await page.getByRole('button', { name: 'Mois précédent' }).click();
  await expect(budgetCard(page, 'Alimentation')).toContainText('379.50€');
  await page.getByRole('button', { name: 'Mois suivant' }).click();
  await expect(budgetCard(page, 'Alimentation')).toContainText('829.50€');
});

test('gère les catégories et les budgets', async ({ page, server }) => {
  await signin(page);
  await page.getByRole('button', { name: "Menu d'actions rapides" }).click();
  await page.getByRole('menuitem', { name: 'Ajouter une catégorie' }).click();
  await page.getByLabel('Nom de la catégorie *').fill('Maison');
  await page.getByRole('button', { name: 'Créer la catégorie' }).click();
  await goTo(page, 'Budgets');
  await expect(page.getByRole('heading', { name: /^Maison/ })).toBeVisible();

  await page.getByRole('button', { name: "Menu d'actions rapides" }).click();
  await page.getByRole('menuitem', { name: 'Ajouter un budget de référence' }).click();
  await page.getByLabel('Nom du budget *').fill('Provision');
  await page.getByLabel('Catégorie *').click();
  await page.getByRole('option', { name: 'Maison' }).click();
  const amount = page.getByLabel(/^Montant/);
  const isSavings = page.getByRole('switch', { name: 'Ce budget est un livret' });
  await isSavings.click();
  await expect(amount).toBeDisabled();
  await page.getByRole('button', { name: 'Ajouter le budget' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByLabel('Budgets financés par ce livret').click();
  await page.getByRole('option', { name: 'Budgets courants' }).click();
  await expect(amount).toHaveValue('500.00');
  await page.getByRole('button', { name: 'Ajouter le budget' }).click();
  await expect(page.getByText('Livret des budgets courants')).toBeVisible();

  // Le lien reste après une autre modification, et peut être retiré puis remis.
  const edit = page.getByRole('button', { name: 'Modifier Provision' });
  const save = page.getByRole('button', { name: 'Enregistrer' });
  await edit.click();
  await expect(isSavings).toBeChecked();
  await page.getByLabel('Nom du budget').fill('Provision commune');
  await save.click();
  await expect(page.getByRole('heading', { name: 'Provision commune' })).toBeVisible();
  await expect(page.getByText('Livret des budgets courants')).toBeVisible();
  await edit.click();
  await isSavings.click();
  await expect(amount).toBeEnabled();
  await save.click();
  await expect(page.getByText('Livret des budgets courants')).toBeHidden();
  await edit.click();
  await isSavings.click();
  await page.getByLabel('Budgets financés par ce livret').click();
  await page.getByRole('option', { name: 'Budgets mensuels' }).click();
  await expect(page.getByText('Leurs dépenses sont aussi déduites du livret.')).toBeVisible();
  await save.click();
  await expect(page.getByText('Livret des budgets mensuels')).toBeVisible();

  await page.getByRole('button', { name: 'Supprimer la catégorie Frais Mensuels' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('2 budgets seront également supprimés');
  await expect(dialog).toContainText('1 sous-catégorie sera également supprimée');
  await dialog.getByRole('button', { name: 'Supprimer' }).click();
  await expect(page.getByRole('heading', { name: 'Spectacles' })).toBeHidden();
  await expect
    .poll(() => server.data.get('h1')!.budgetReferences!.filter((item) => item.deletedAt).length)
    .toBe(2);
});

test('affiche les catégories sans type dans la vue d’ensemble', async ({ page }) => {
  await signin(page);
  await goTo(page, "Vue d'ensemble");
  await expect(page.getByRole('heading', { level: 2, name: 'Projets' })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Travaux' })).toBeVisible();
});

test('recherche une dépense et la modifie', async ({ page }) => {
  await signin(page);
  await page.getByRole('button', { name: 'Rechercher une dépense' }).click();
  await expect(page.getByRole('textbox', { name: /^Rechercher/ })).toBeFocused();
  await page.keyboard.type('25,5');
  await expect(page.getByText('1 résultat trouvé')).toBeVisible();
  await page.getByRole('button', { name: 'Modifier la dépense Marché' }).click();
  await expect(page.getByRole('dialog', { name: 'Modifier la dépense' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

for (const { choice, current, next } of [
  { choice: /^Dès /, current: '110.00€', next: '170.00€' },
  { choice: /^À partir /, current: '60.00€', next: '120.00€' },
]) {
  test(`choisit le début du report : ${choice.source}`, async ({ page, server }) => {
    const data = server.data.get('h1')!;
    data.monthlyBudgets!.find((item) => item.budgetReferenceId === 'b6')!.initialAmount = 50;
    data.monthlyBudgets!.find((item) => item.budgetReferenceId === 'b6')!.currentAmount = 50;
    await signin(page);
    await page.getByRole('button', { name: 'Mois suivant' }).click();
    await expect(budgetCard(page, 'Santé')).toContainText('Reste :60.00€');

    await goTo(page, 'Budgets');
    const edit = page.getByRole('button', { name: 'Modifier la catégorie Frais Mensuels' }).last();
    await edit.click();
    await expect(page.getByRole('radio')).toHaveCount(0);
    await page.getByRole('switch', { name: 'Reporter les restes sur le mois suivant' }).click();
    await expect(page.getByRole('radio', { name: /^À partir / })).toBeChecked();
    await page.getByRole('radio', { name: choice }).click();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Enregistrer' }).click();

    await edit.click();
    await expect(page.getByRole('radio', { name: choice })).toBeChecked();
    await page.keyboard.press('Escape');

    await goTo(page, 'Accueil');
    await expect(budgetCard(page, 'Santé')).toContainText(`Reste :${current}`);
    await page.getByRole('button', { name: 'Mois suivant' }).click();
    await expect(budgetCard(page, 'Santé')).toContainText(`Reste :${next}`);
  });
}
