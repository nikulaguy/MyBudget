import {
  expect,
  expectAccessible,
  expectConsistentActions,
  expectNoOverflow,
  expectPageTitleStyle,
  signin,
  test,
} from './helpers';
import { sampleData } from './server';

const SIZES = [
  { width: 375, height: 740 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];
const PAGES = [
  'Accueil',
  'Dépenses',
  'Dettes',
  "Vue d'ensemble",
  'Budgets',
  'Paramètres',
  "Notice d'utilisation",
];

for (const viewport of SIZES) {
  test.describe(`${viewport.width} px`, () => {
    test.use({ viewport });

    test('connexion et inscription', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByRole('tab', { name: 'Connexion' })).toBeVisible();
      await expectAccessible(page);
      await page.getByRole('tab', { name: 'Inscription' }).click();
      await expectAccessible(page);
      await expectNoOverflow(page);
    });

    for (const name of PAGES) {
      test(name, async ({ page, server }) => {
        for (let i = 5; i > 0; i -= 1) server.addBackup(sampleData(), Date.now() - i * 86_400_000);
        await signin(page);
        if (viewport.width < 768) {
          await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
          await expectAccessible(page);
        }
        await page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
        await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
        await expectPageTitleStyle(page);
        await expectAccessible(page);
        await expectNoOverflow(page);
        await page.screenshot({
          path: `test-results/screens/${viewport.width}-${name}.png`,
          fullPage: true,
        });
      });
    }

    test('détail, fenêtres et recherche', async ({ page }) => {
      const shot = (name: string) =>
        page.screenshot({ path: `test-results/screens/${viewport.width}-${name}.png` });
      const escape = async () => {
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toBeHidden();
      };
      await signin(page);
      for (const action of [
        'Ajouter une dépense',
        'Ajouter une dépense groupée',
        'Ajouter un budget de référence',
        'Ajouter une catégorie',
      ]) {
        await page.getByRole('button', { name: "Menu d'actions rapides" }).click();
        await page.getByRole('menuitem', { name: action, exact: true }).click();
        await expect(page.getByRole('dialog', { name: action })).toBeVisible();
        await expectAccessible(page);
        await expectConsistentActions(page);
        await shot(action);
        if (action === 'Ajouter un budget de référence') {
          await page.getByRole('switch', { name: 'Ce budget est un livret' }).click();
          await page.getByLabel('Budgets financés par ce livret').click();
          await page.getByRole('option', { name: 'Budgets mensuels' }).click();
          await expectAccessible(page);
          await shot(`${action} livret`);
        }
        await escape();
      }

      await page.getByRole('button', { name: 'Rechercher une dépense' }).click();
      await expect(page.getByRole('textbox', { name: /^Rechercher/ })).toBeFocused();
      await page.keyboard.type('a');
      await expect(page.getByText(/résultats? trouvé/)).toBeVisible();
      await expectAccessible(page);
      await shot('Recherche');
      await escape();

      await page.getByRole('button', { name: 'Voir les dépenses de Spectacles' }).click();
      await expectAccessible(page);
      await expectPageTitleStyle(page);
      await expectNoOverflow(page);
      await shot('Détail');
      await page.getByRole('button', { name: 'Modifier la dépense Concert à trois' }).click();
      await page.getByRole('tab', { name: 'Remboursements' }).click();
      await expectAccessible(page);
      await expectConsistentActions(page);
      await shot('Remboursements');
      await escape();
      await page.getByRole('button', { name: /^Supprimer toutes les dépenses/ }).click();
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await expectAccessible(page);
      await expectConsistentActions(page);
      await page.getByRole('button', { name: 'Annuler' }).click();
    });
  });
}

test('lien d’accès au contenu, sans blocage par la politique de sécurité', async ({ page }) => {
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text());
  });
  await signin(page);
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(1);
  const link = page.getByRole('link', { name: 'Aller au contenu' });
  await link.focus();
  await expect(link).toBeInViewport({ ratio: 1 });
  await expectAccessible(page);
  await link.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  expect(blocked).toEqual([]);
  const escaped = await page.evaluate(() =>
    fetch('https://example.com').then(
      () => true,
      () => false,
    ),
  );
  expect(escaped).toBe(false);
  expect(blocked).not.toEqual([]);
});

test('fenêtres des paramètres et des budgets', async ({ page }) => {
  await signin(page);
  const nav = page.getByRole('navigation');
  await nav.getByRole('button', { name: 'Paramètres' }).click();
  for (const name of ['Changer le mot de passe', 'Quitter le ménage', 'Supprimer mon compte']) {
    await page.getByRole('button', { name }).click();
    await expect(page.locator('[role=dialog], [role=alertdialog]')).toBeVisible();
    await expectAccessible(page);
    await expectConsistentActions(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('[role=dialog], [role=alertdialog]')).toBeHidden();
  }
  await nav.getByRole('button', { name: 'Budgets' }).click();
  for (const name of [
    'Modifier Alimentation',
    'Supprimer Alimentation',
    'Supprimer la catégorie Frais Fixes',
    'Modifier la catégorie Frais Fixes',
  ]) {
    await page.getByRole('button', { name }).last().click();
    await expect(page.locator('[role=dialog], [role=alertdialog]')).toBeVisible();
    await expectAccessible(page);
    await expectConsistentActions(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('[role=dialog], [role=alertdialog]')).toBeHidden();
  }
});
