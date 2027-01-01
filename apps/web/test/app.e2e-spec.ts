import { expect, test } from '@playwright/test';

// Unit tests run in Node.js, so they cannot notice code that only fails in browsers.
test('the built application starts in a browser', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));

  await page.goto('/');

  await expect(page.getByLabel('Open a GEDCOM file')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the built application serves its favicon', async ({ page, request }) => {
  await page.goto('/');

  const href = await page.locator('link[rel="icon"]').getAttribute('href');
  const response = await request.get(href ?? '');

  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/svg+xml');
});
