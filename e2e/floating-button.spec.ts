import { type Page } from '@playwright/test';
import { expect, signin, test } from './helpers';

/** Distance entre le bouton et le bas de l'écran visible. */
const distanceToBottom = (page: Page) =>
  page.getByRole('button', { name: "Menu d'actions rapides" }).evaluate((button) => {
    const { offsetTop, height } = window.visualViewport!;
    return Math.round(offsetTop + height - button.parentElement!.getBoundingClientRect().bottom);
  });

/** Reproduit le décalage qu'iOS peut conserver après la fermeture du clavier. */
const shiftViewport = (page: Page, offsetTop: number, height: number) =>
  page.evaluate(
    (values) => {
      for (const [key, value] of Object.entries(values))
        Object.defineProperty(window.visualViewport, key, { value, configurable: true });
      window.visualViewport!.dispatchEvent(new Event('scroll'));
    },
    { offsetTop, height },
  );

for (const { width, height, margin } of [
  { width: 390, height: 844, margin: 16 },
  { width: 1280, height: 800, margin: 24 },
]) {
  test(`garde le bouton d'ajout en bas de l'écran en ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await signin(page);
    expect(await distanceToBottom(page)).toBe(margin);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    expect(await distanceToBottom(page)).toBe(margin);

    await shiftViewport(page, 24, height);
    expect(await distanceToBottom(page)).toBe(margin);
    await shiftViewport(page, 0, height - 24);
    expect(await distanceToBottom(page)).toBe(margin);
    await shiftViewport(page, 0, height);
    expect(await distanceToBottom(page)).toBe(margin);
  });
}
