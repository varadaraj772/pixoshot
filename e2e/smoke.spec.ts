import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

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

test('model page lists every declared capability and official sources', async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto('/providers/gemini/nano-banana-3');
  await expect(page.getByRole('heading', { name: 'What Nano Banana 3 can do' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Native upscaling' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Editable SVG layers' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Binary mask editing' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sources' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('capability guide explains every control', async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto('/guides/model-capabilities');
  await expect(
    page.getByRole('heading', { level: 1, name: /AI image model capabilities explained/i })
  ).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Binary mask' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Native upscaling' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Why the studio hides a capability' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('destructive actions use an accessible confirmation dialog', async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Clear local gallery' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName(/Clear the local gallery/i);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
});

for (const path of [
  '/',
  '/tools/amazon-image-checker',
  '/settings',
  '/gallery',
  '/guides/model-capabilities',
  '/guides/ai-image-disclosure',
  '/providers/gemini/nano-banana-3',
]) {
  test(`no serious accessibility violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const serious = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical'
    );
    expect(
      serious.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => node.target.join(' ')),
      }))
    ).toEqual([]);
  });
}
