import {
  addExpense,
  budgetCard,
  expect,
  expectAccessible,
  expectNoOverflow,
  signin,
  test,
} from './helpers';

test.beforeEach(({ server }) => {
  const data = server.data.get('h1')!;
  data.budgetCategories!.push({ id: 'cat_comptes', name: 'Comptes', allowCarryover: true });
  data.budgetReferences!.push({
    id: 'l1',
    name: 'Frais mensuels',
    amount: 0,
    categoryId: 'cat_comptes',
    linkedBudgetType: 'mensuel',
  });
});

for (const width of [375, 1280]) {
  test(`suit les virements d'un livret, ${width} px`, async ({ page, server }) => {
    await page.clock.setSystemTime(new Date('2027-01-15T10:00:00Z'));
    await page.addInitScript(() => {
      if (!localStorage.getItem('mybudget_current_month'))
        localStorage.setItem('mybudget_current_month', '2027-01');
    });
    await page.setViewportSize({ width, height: 800 });
    await signin(page);
    const card = budgetCard(page, 'Frais mensuels');
    await expect(card).toContainText('À virer :0.00€');
    const text = await card.getByText('Reste :').locator('..').innerText();
    const before = Number(/([\d.]+)€/.exec(text)![1]);
    // Concert à trois et Hôtel, déjà enregistrés, ne comptent pas.
    await addExpense(page, 'Santé', '12.30', 'Pharmacie');
    await addExpense(page, 'Santé', '7', 'Dentiste');
    await expect(card).toContainText(`${(before - 19.3).toFixed(2)}€`);
    await expect(card).toContainText('À virer :19.30€');
    await expectAccessible(page);
    await expectNoOverflow(page);
    await page.screenshot({
      path: `test-results/screens/${width}-Livret accueil.png`,
      fullPage: true,
    });

    await page.getByRole('button', { name: 'Voir les dépenses de Frais mensuels' }).click();
    const checkbox = page.getByRole('checkbox', { name: 'Virement fait pour Pharmacie' });
    await checkbox.click();
    await expect(checkbox).toBeChecked();
    await expect(checkbox).toBeFocused();
    await expect(page.getByText('1 dépense en attente de virement')).toBeVisible();
    await expectAccessible(page);
    await expectNoOverflow(page);
    await page.screenshot({ path: `test-results/screens/${width}-Livret.png`, fullPage: true });

    await expect
      .poll(() =>
        server.data
          .get('h1')!
          .monthlyBudgets!.flatMap((budget) => budget.expenses)
          .filter((item) => item.transferredAmount)
          .map((item) => item.transferredAmount),
      )
      .toEqual([12.3]);
    await page.getByRole('button', { name: 'Retour' }).click();
    await expect(card).toContainText(`${(before - 19.3).toFixed(2)}€`);
    await expect(card).toContainText('À virer :7.00€');

    // Un ajout augmente le livret et demande un virement dans l'autre sens.
    await addExpense(page, 'Santé', '30', 'Remboursement mutuelle', true);
    await expect(card).toContainText(`${(before + 10.7).toFixed(2)}€`);
    await expect(card).toContainText('À virer :7.00€');
    await expect(card).toContainText('À virer vers le livret :30.00€');
    await expectAccessible(page);
    await expectNoOverflow(page);
    await page.screenshot({
      path: `test-results/screens/${width}-Livret ajout accueil.png`,
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Voir les dépenses de Frais mensuels' }).click();
    await expect(page.getByText('1 ajout en attente de virement')).toBeVisible();
    await expectAccessible(page);
    await expectNoOverflow(page);
    await page.screenshot({
      path: `test-results/screens/${width}-Livret ajout.png`,
      fullPage: true,
    });
    const deposit = page.getByRole('checkbox', {
      name: 'Virement vers le livret fait pour Remboursement mutuelle',
    });
    await deposit.click();
    await expect(deposit).toBeChecked();
    await expect(page.getByText('À virer vers le livret')).toBeHidden();
    await page.getByRole('button', { name: 'Retour' }).click();
    await expect(card).not.toContainText('À virer vers le livret');
    if (width < 1000) return;

    // Le mois suivant rappelle le virement oublié.
    await page.getByRole('button', { name: 'Mois suivant' }).click();
    await page.getByRole('button', { name: 'Voir les dépenses de Frais mensuels' }).click();
    await expect(page.getByText('Budget de janvier 2027')).toBeVisible();
    await page.getByRole('checkbox', { name: 'Virement fait pour Dentiste' }).click();
    await expect(page.getByText('Tous les virements sont faits.')).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Virement fait pour Dentiste' })).toBeChecked();
  });
}
