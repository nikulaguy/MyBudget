import { AxeBuilder } from '@axe-core/playwright';
import { expect, test as base, type Browser, type Page } from '@playwright/test';
import { FakeServer, PASSWORD, sampleData } from './server';

export const test = base.extend<{ server: FakeServer }>({
  server: [
    async ({ context }, use) => {
      const server = new FakeServer();
      server.data.set('h1', sampleData());
      await server.install(context);
      await use(server);
      expect(server.unknownCalls).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function signin(page: Page, email = 'camille@example.com') {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mot de passe *', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('heading', { name: /^Bonjour/ })).toBeVisible();
}

export async function signinElsewhere(browser: Browser, server: FakeServer, email: string) {
  const context = await browser.newContext();
  await server.install(context);
  const page = await context.newPage();
  await signin(page, email);
  return page;
}

export async function goTo(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Navigation principale' })
    .getByRole('button', { name })
    .click();
}

export async function addExpense(
  page: Page,
  budget: string,
  amount: string,
  text: string,
  isAddition = false,
) {
  await page.getByRole('button', { name: `Ajouter une dépense à ${budget}` }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Montant (€) *').fill(amount);
  await dialog.getByLabel('Description *').fill(text);
  if (isAddition) await dialog.getByRole('switch', { name: "Ajouter de l'argent" }).click();
  await dialog.getByRole('button', { name: 'Ajouter la dépense' }).click();
  await expect(dialog).toBeHidden();
}

/** Carte d'un budget sur l'Accueil. */
export const budgetCard = (page: Page, name: string) =>
  page
    .locator('[data-slot=card]')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });

export async function expectAccessible(page: Page) {
  // Contraste faussé tant qu'une fenêtre est en cours d'ouverture.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (item) => item.playState !== 'running' || item.effect?.getTiming().iterations === Infinity,
      ),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  const summary = violations.map(
    ({ id, nodes }) =>
      `${id}: ${nodes.map((node) => `${node.target.join(' ')} ${node.any[0]?.message ?? ''}`).join(' | ')}`,
  );
  expect(summary).toEqual([]);
}

export async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Actions d'une fenêtre : 48 px de haut, l'action principale en haut sur mobile, à droite sinon. */
export async function expectConsistentActions(page: Page) {
  const footer = page.locator('[data-slot=dialog-footer], [data-slot=alert-dialog-footer]');
  const boxes = await footer.getByRole('button').evaluateAll((buttons) =>
    buttons.map((button) => {
      const { x, y, height } = button.getBoundingClientRect();
      return { x, y, height };
    }),
  );
  expect(boxes.length).toBeGreaterThan(1);
  for (const { height } of boxes) expect(height).toBeCloseTo(48, 0);
  const [secondary, main] = boxes.slice(-2);
  if (page.viewportSize()!.width < 640) expect(main.y).toBeLessThan(secondary.y);
  else expect(main.x).toBeGreaterThan(secondary.x);
}

export async function expectPageTitleStyle(page: Page) {
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveCSS('font-size', page.viewportSize()!.width < 640 ? '24px' : '30px');
  await expect(title).toHaveCSS('font-weight', '500');
}
