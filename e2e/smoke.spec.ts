import { expect, test } from '@playwright/test';

function trackPageErrors(page: import('@playwright/test').Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test('landing page renders the hero and provider links', async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('A full product shoot');
  await expect(page.getByRole('link', { name: /Create product photos/i })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Amazon checker page renders without client errors', async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto('/tools/amazon-image-checker');
  await expect(page.getByText('Amazon image checker').first()).toBeVisible();
  await expect(page.getByText(/runs in your browser/i).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('studio loads the canvas and controls', async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto('/generate');
  await expect(page.getByRole('heading', { name: 'Canvas' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Show controls|Hide controls/ })).toBeVisible();
  await expect(page.getByText(/Drop product photo or browse/i).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('settings explains where API keys are stored', async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Your API keys' })).toBeVisible();
  await expect(page.getByText(/encrypted in an httpOnly cookie/i)).toBeVisible();
  expect(errors).toEqual([]);
});

test('theme toggle switches and persists without a hydration error', async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto('/');
  const toggle = page.getByRole('button', { name: /Switch to (light|dark) mode/ });
  const before = await toggle.getAttribute('aria-label');
  await toggle.click();
  await expect(toggle).not.toHaveAttribute('aria-label', before ?? '');
  const stored = await page.evaluate(() => localStorage.getItem('pixoshot-theme'));
  expect(stored === 'light' || stored === 'dark').toBe(true);
  expect(errors).toEqual([]);
});

test('gallery shows an empty state when nothing is saved', async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto('/gallery');
  await expect(page.getByText('No images yet')).toBeVisible();
  expect(errors).toEqual([]);
});
