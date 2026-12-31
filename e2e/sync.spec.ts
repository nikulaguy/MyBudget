import { addExpense, budgetCard, expect, goTo, signin, signinElsewhere, test } from './helpers';
import { FakeServer, PASSWORD, sampleData } from './server';

test('synchronise deux appareils sans rien perdre', async ({ page, server, browser }) => {
  await signin(page);
  const other = await signinElsewhere(browser, server, 'sacha@example.com');
  await Promise.all([
    addExpense(page, 'Santé', '10', 'Dentiste'),
    addExpense(other, 'Santé', '6', 'Pharmacie'),
  ]);
  for (const device of [page, other]) {
    await device.mouse.move(100, 100);
    await expect(budgetCard(device, 'Santé')).toContainText('44.00€', { timeout: 10_000 });
  }
  expect(server.data.get('h1')!.monthlyBudgets!.find((b) => b.id.startsWith('b6'))).toMatchObject({
    currentAmount: 44,
  });
  await other.context().close();
});

test('ne retélécharge pas des données inchangées', async ({ page, server }) => {
  await signin(page);
  const { downloads } = server;
  await page.waitForResponse((response) => response.url().includes('/user/data?since='));
  await page.mouse.move(100, 100);
  await page.waitForResponse((response) => response.url().includes('/user/data?since='));
  expect(server.downloads).toBe(downloads);
});

test('garde la saisie hors ligne puis la renvoie', async ({ page, server }) => {
  await signin(page);
  await page.waitForTimeout(300);
  server.isOffline = true;
  await addExpense(page, 'Santé', '10', 'Dentiste');
  await expect(page.getByText('Impossible de sauvegarder.')).toBeVisible();
  await expect(budgetCard(page, 'Santé')).toContainText('50.00€');
  server.isOffline = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByText('Modifications sauvegardées !')).toBeVisible({ timeout: 10_000 });
});

test('reconnecte une session révoquée sans perdre la saisie', async ({ page, server }) => {
  await signin(page);
  await page.waitForTimeout(300);
  server.revokeSessions();
  await addExpense(page, 'Santé', '10', 'Dentiste');
  const modal = page.getByRole('alertdialog', { name: /Session expirée/ });
  await expect(modal).toContainText('modifications non sauvegardées');
  await modal.getByLabel(/^Reconnectez-vous/).fill('faux');
  await modal.getByRole('button', { name: 'Se reconnecter' }).click();
  await expect(modal.getByRole('alert')).toHaveText('Email ou mot de passe incorrect');
  await modal.getByLabel(/^Reconnectez-vous/).fill(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(modal).toBeHidden();
  await expect
    .poll(() => server.data.get('h1')!.monthlyBudgets!.find((b) => b.id.startsWith('b6')))
    .toMatchObject({ currentAmount: 50 });
});

test('reste connecté après un rechargement, puis se déconnecte', async ({ page, server }) => {
  await signin(page);
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Bonjour Camille' })).toBeVisible();
  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await expect(page.getByRole('button', { name: 'Se connecter' })).toBeVisible();
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  expect(stored).not.toMatch(/token|budget_user|remembered/);
  expect(server.data.get('h1')!.budgetReferences).toHaveLength(6);
});

test('reste connecté après la fermeture de l’app', async ({ page, context }) => {
  await signin(page);
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto('/');
  await expect(reopened.getByRole('heading', { name: 'Bonjour Camille' })).toBeVisible();
  await expect(budgetCard(reopened, 'Santé')).toBeVisible();
  await reopened.getByRole('button', { name: 'Déconnexion' }).click();
  await expect(reopened.getByRole('button', { name: 'Se connecter' })).toBeVisible();
  await reopened.close();
  const afterSignout = await context.newPage();
  await afterSignout.goto('/');
  await expect(afterSignout.getByRole('button', { name: 'Se connecter' })).toBeVisible();
});

test('rouvre l’app hors ligne puis charge les données au retour du réseau', async ({
  page,
  context,
  server,
}) => {
  await signin(page);
  await page.close();
  server.isOffline = true;
  const reopened = await context.newPage();
  await reopened.goto('/');
  await expect(reopened.getByText('Impossible de charger les données.')).toBeVisible();
  server.isOffline = false;
  await reopened.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(budgetCard(reopened, 'Santé')).toBeVisible({ timeout: 10_000 });
});

test('se reconnecte sans attendre la réponse à la déconnexion', async ({ page, context }) => {
  await signin(page);
  await page.waitForTimeout(300);
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await context.route('**/auth/signout', async (route) => {
    await released;
    await route.fallback();
  });
  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await page.getByLabel('Email').fill('camille@example.com');
  await page.getByLabel('Mot de passe *', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('heading', { name: 'Bonjour Camille' })).toBeVisible();
  const answered = page.waitForResponse('**/auth/signout');
  release();
  await answered;
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Bonjour Camille' })).toBeVisible();
});

test('crée un compte vide avec les budgets d’exemple', async ({ page, server }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Inscription' }).click();
  await page.getByLabel('Prénom').fill('Noa');
  await page.getByLabel('Nom *', { exact: true }).fill('Essai');
  await page.getByLabel('Email').fill('noa@example.com');
  await page.getByLabel('Mot de passe *', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirmer le mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Créer un compte' }).click();
  await page.getByRole('button', { name: "Créer des budgets d'exemple" }).click();
  await expect(budgetCard(page, 'Vacances')).toContainText('300.00€');
  await expect.poll(() => server.data.get('u3')?.monthlyBudgets).toHaveLength(8);
});

test('rejoint un ménage : ses données remplacent celles à l’écran', async ({ page, context }) => {
  const server = new FakeServer(false);
  await context.unrouteAll();
  await server.install(context);
  server.users[1].householdId = 'h1';
  server.data.set('h1', sampleData());
  server.data.set('u1', { _version: 9, budgetCategories: [], budgetReferences: [] });
  server.invitations.push({
    id: 'i9',
    fromUserId: 'u2',
    fromUserName: 'Sacha Test',
    toEmail: 'camille@example.com',
    householdId: 'h1',
    status: 'pending',
    createdAt: Date.now(),
  });
  await signin(page);
  await goTo(page, 'Paramètres');
  await page.getByRole('button', { name: 'Accepter' }).click();
  await expect(page.getByRole('button', { name: 'Quitter le ménage' })).toBeVisible();
  await goTo(page, 'Accueil');
  await expect(budgetCard(page, 'Alimentation')).toContainText('379.50€');
  expect(server.data.get('h1')!.budgetReferences).toHaveLength(6);
  expect(server.data.get('u1')!.budgetReferences).toHaveLength(0);
});
