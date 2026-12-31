import { test, expect } from '@playwright/test';

// Every page sits in the same shell: the masthead, the opener and the content share one column.
const pages = ['/', '/projects/', '/trends/', '/people/', '/quotes/', '/videos/', '/music/', '/brand/'];

for (const width of [320, 390, 845, 1440]) {
  for (const path of pages) {
    test(`${path} keeps the shared shell at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const layout = await page.evaluate(() => {
        const box = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return [Math.round(r.x), Math.round(r.width)]; };
        return {
          header: box('.site-header'), footer: box('.site-footer'),
          bodyPaddingTop: getComputedStyle(document.body).paddingTop,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      expect(layout.bodyPaddingTop, 'No extra space above the header').toBe('0px');
      expect(layout.footer, 'Footer lines up with the header').toEqual(layout.header);
      expect(layout.overflow, 'The page must not scroll sideways').toBeLessThanOrEqual(0);
    });
  }
}

test('the paper follows the system until the reader chooses, and the choice survives navigation', async ({ page }) => {
  const html = page.locator('html');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(html).toHaveClass(/mcc-light/);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).not.toHaveClass(/mcc-light/);
  await page.getByRole('button', { name: 'Switch to light view' }).click();
  await expect(html).toHaveClass(/mcc-light/);
  await page.goto('/quotes/');
  await expect(html).toHaveClass(/mcc-light/);
  await page.getByRole('button', { name: 'Switch to dark view' }).click();
  await expect(html).not.toHaveClass(/mcc-light/);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html, 'A stored choice wins over the system').not.toHaveClass(/mcc-light/);
});

test('copying the CV confirms with a toast', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByRole('button', { name: /Copy/ }).click();
  await expect(page.locator('#site-toast')).toHaveText('CV copied as Markdown');
});
