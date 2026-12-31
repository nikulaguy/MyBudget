import { addExpense, budgetCard, expect, expectAccessible, goTo, signin, test } from './helpers';
import { PASSWORD, sampleData } from './server';

test('restaure une sauvegarde du serveur', async ({ page, server }) => {
  server.addBackup(sampleData(), Date.now() - 3_600_000);
  await signin(page);
  await addExpense(page, 'Santé', '10', 'Dentiste');
  await goTo(page, 'Paramètres');
  await page.getByRole('button', { name: /^Restaurer la sauvegarde/ }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('6 budgets, 7 dépenses');
  await expect(dialog).toContainText('6 budgets, 6 dépenses');
  await expectAccessible(page);

  await dialog.getByRole('button', { name: 'Annuler' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: /^Restaurer la sauvegarde/ })).toBeFocused();
  await page.getByRole('button', { name: /^Restaurer la sauvegarde/ }).click();
  await dialog.getByRole('button', { name: 'Remplacer les données' }).click();
  await expect(page.getByText('Données restaurées')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Restaurer la sauvegarde/ })).toHaveCount(2);

  await goTo(page, 'Accueil');
  await expect(budgetCard(page, 'Santé')).toContainText('60.00€');
  await addExpense(page, 'Santé', '7', 'Pharmacie');
  await expect
    .poll(() => server.data.get('h1')!.monthlyBudgets!.find((b) => b.id.startsWith('b6')))
    .toMatchObject({ currentAmount: 53 });
});

test('exporte puis réimporte un fichier, et refuse un fichier étranger', async ({ page }) => {
  await signin(page);
  await goTo(page, 'Paramètres');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter' }).click();
  const path = await (await download).path();
  await goTo(page, 'Accueil');
  await addExpense(page, 'Santé', '10', 'Dentiste');
  await goTo(page, 'Paramètres');
  await page.getByTestId('import-file').setInputFiles({
    name: 'autre.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  });
  await expect(page.getByText("Ce fichier n'est pas une sauvegarde MyBudget.")).toBeVisible();
  await page.getByTestId('import-file').setInputFiles(path);
  await page.getByRole('button', { name: 'Remplacer les données' }).click();
  await expect(page.getByText('Données restaurées')).toBeVisible();
  await goTo(page, 'Accueil');
  await expect(budgetCard(page, 'Santé')).toContainText('60.00€');
});

test('signale un mot de passe incorrect sans fermer la session', async ({ page }) => {
  await signin(page);
  await goTo(page, 'Paramètres');
  await page.getByRole('button', { name: 'Changer le mot de passe' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByLabel('Mot de passe actuel').fill('mauvais');
  await dialog.getByLabel('Nouveau mot de passe *', { exact: true }).fill('nouveau1');
  await dialog.getByLabel('Confirmer').fill('nouveau1');
  await dialog.getByRole('button', { name: 'Changer le mot de passe' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Le mot de passe actuel est incorrect');
});

test('demande le mot de passe pour supprimer le compte', async ({ page, server }) => {
  await signin(page);
  await goTo(page, 'Paramètres');
  await page.getByRole('button', { name: 'Supprimer mon compte' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByLabel('Mot de passe', { exact: true }).fill('mauvais');
  await dialog.getByRole('button', { name: 'Supprimer définitivement' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Le mot de passe est incorrect');
  expect(server.users).toHaveLength(2);
  await dialog.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Supprimer définitivement' }).click();
  await expect(page.getByRole('tab', { name: 'Connexion' })).toBeVisible();
  expect(server.users).toHaveLength(1);
});

test('prévient avant de quitter le ménage', async ({ page, server }) => {
  await signin(page);
  await goTo(page, 'Paramètres');
  await page.getByRole('button', { name: 'Quitter le ménage' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText("il faudra qu'un membre vous invite à nouveau");
  await expectAccessible(page);
  await dialog.getByRole('button', { name: 'Quitter le ménage' }).click();
  await expect(page.getByText('Vous êtes seul pour')).toBeVisible();
  expect(server.users[0].householdId).toBeNull();
});

test('distingue une liste en échec d’une liste vide', async ({ page, server }) => {
  server.failingCalls = new Set(['GET /users', 'GET /user/data/backups']);
  await signin(page);
  await goTo(page, 'Paramètres');
  await expect(page.getByText("Les membres du ménage n'ont pas pu être chargés.")).toBeVisible();
  await expect(page.getByText("Les sauvegardes n'ont pas pu être chargées.")).toBeVisible();
  await expectAccessible(page);
  server.failingCalls.clear();
  await page.getByRole('button', { name: 'Réessayer' }).first().click();
  await expect(page.getByText('Sacha Test')).toBeVisible();
});

test('propose de recalculer un solde incohérent', async ({ page, server }) => {
  const data = sampleData();
  data.monthlyBudgets![5].currentAmount = 12;
  server.data.set('h1', data);
  await signin(page);
  await goTo(page, 'Paramètres');
  await expect(page.getByText('1 montant à recalculer')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Recalculer' }).click();
  await expect(page.getByText('1 montant à recalculer')).toBeHidden();
  expect(server.data.get('h1')!.monthlyBudgets![5].currentAmount).toBe(60);
});
