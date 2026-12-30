import { type Page } from '@playwright/test';
import type { Expense } from '../src/domain/types';
import { expect, signin, test } from './helpers';
import { MONTH, sampleData, type FakeServer } from './server';

const COUNT = 30;

function fillSpectacles(server: FakeServer) {
  const data = sampleData();
  const reference = data.budgetReferences!.find((item) => item.name === 'Spectacles')!;
  const budget = data.monthlyBudgets!.find(
    (item) => item.budgetReferenceId === reference.id && item.month === MONTH,
  )!;
  const model = budget.expenses[0];
  budget.expenses = Array.from({ length: COUNT }, (_, index): Expense => ({
    ...model,
    id: `scroll-${index}`,
    description: `Sortie ${index}`,
  }));
  server.data.set('h1', data);
}

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

/** Le clavier réduit la zone visible sans changer la hauteur de la page. */
const setKeyboard = (page: Page, offsetTop: number, height: number) =>
  page.evaluate(
    (values) => {
      for (const [key, value] of Object.entries(values))
        Object.defineProperty(window.visualViewport, key, { value, configurable: true });
      window.visualViewport!.dispatchEvent(new Event('resize'));
    },
    { offsetTop, height },
  );

/** Glisse le doigt vers le haut, avec de vrais évènements tactiles. */
async function swipeUp(page: Page, x: number, y: number, distance: number) {
  const client = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: number) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: at === undefined ? [] : [{ x, y: at }],
    });
  await touch('touchStart', y);
  for (let step = 1; step <= 10; step++) await touch('touchMove', y - (distance * step) / 10);
  await touch('touchEnd');
  await page.waitForTimeout(100);
}

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test.beforeEach(async ({ page, server }) => {
    fillSpectacles(server);
    await signin(page);
  });

  test('montre tous les résultats au-dessus du clavier, page bloquée', async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, 100));
    await expect.poll(() => scrollY(page)).toBe(100);
    await page.getByRole('button', { name: 'Rechercher une dépense' }).click();
    const dialog = page.getByRole('dialog', { name: 'Rechercher une dépense' });
    await dialog.getByRole('textbox').fill('Sortie');
    await expect(dialog.getByText(`${COUNT} résultats trouvés`)).toBeVisible();

    await setKeyboard(page, 20, 480);
    const results = dialog.getByRole('listitem');
    await swipeUp(page, 195, 450, 300);
    expect((await results.first().boundingBox())!.y).toBeLessThan(200);
    const bottomOfLast = async () => {
      const { y, height } = (await results.last().boundingBox())!;
      return y + height;
    };
    for (let index = 0; index < 20 && (await bottomOfLast()) > 500; index++)
      await swipeUp(page, 195, 450, 380);
    expect(await bottomOfLast()).toBeLessThanOrEqual(500);
    // En-tête de la recherche : rien à faire défiler.
    await swipeUp(page, 150, 50, 40);
    expect(await scrollY(page)).toBe(100);

    await setKeyboard(page, 0, 844);
    await page.screenshot({ path: 'test-results/screens/scroll-recherche.png' });
    await dialog.getByRole('button', { name: 'Fermer la recherche' }).click();
    expect(await scrollY(page)).toBe(100);
    await swipeUp(page, 195, 600, 200);
    expect(await scrollY(page)).toBeGreaterThan(100);
  });

  test('bloque la page sous le menu et les fenêtres', async ({ page }) => {
    const expectLocked = async () => {
      const before = await scrollY(page);
      await swipeUp(page, 20, 800, 300);
      await swipeUp(page, 195, 420, 300);
      expect(await scrollY(page)).toBe(before);
    };
    await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
    await expectLocked();
    await page.getByRole('button', { name: 'Fermer le menu' }).click();

    await page.getByRole('button', { name: "Menu d'actions rapides" }).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await expectLocked();
    await page.getByRole('menuitem', { name: 'Ajouter une dépense', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectLocked();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    await page.getByRole('button', { name: 'Voir les dépenses de Spectacles' }).click();
    await page.getByRole('button', { name: /^Supprimer toutes/ }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expectLocked();
  });

  test('libère la page si le menu ouvert passe sur grand écran', async ({ page }) => {
    await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-scroll-locked');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('body')).not.toHaveAttribute('data-scroll-locked');
  });
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`garde l'en-tête d'un budget visible en ${viewport.width} px`, async ({ page, server }) => {
    await page.setViewportSize(viewport);
    fillSpectacles(server);
    await signin(page);
    await page.getByRole('button', { name: 'Voir les dépenses de Spectacles' }).click();
    await page.evaluate(() => window.scrollTo(0, 1000));
    await expect.poll(() => scrollY(page)).toBe(1000);

    const field = page.getByRole('searchbox', { name: 'Rechercher dans les dépenses' });
    for (const item of [
      page.getByRole('heading', { level: 1, name: 'Spectacles' }),
      page.getByRole('button', { name: 'Retour' }),
      page.getByRole('button', { name: 'Ajouter une dépense', exact: true }),
      field,
    ])
      await expect(item).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `test-results/screens/scroll-detail-${viewport.width}.png` });

    // Au clavier, l'élément qui prend le focus reste sous l'en-tête.
    await page.getByRole('button', { name: 'Modifier la dépense Sortie 20' }).focus();
    for (let index = 0; index < 16; index++) await page.keyboard.press('Shift+Tab');
    const header = (await page.locator('[data-sticky-header]').boundingBox())!;
    const focused = (await page.locator(':focus').boundingBox())!;
    expect(focused.y).toBeGreaterThanOrEqual(header.y + header.height);

    await field.fill('Sortie');
    await expect.poll(() => scrollY(page)).toBe(0);
    await expect(page.getByText(`${COUNT} résultats trouvés`)).toBeInViewport();
  });
}
