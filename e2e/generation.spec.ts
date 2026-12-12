import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

async function makeMockPng(): Promise<string> {
  const width = 640;
  const height = 640;
  const raw = Buffer.alloc(width * height * 3);
  for (let index = 0; index < raw.length; index += 1) {
    raw[index] = Math.floor(Math.random() * 256);
  }
  const png = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer();
  return `data:image/png;base64,${png.toString('base64')}`;
}

test('generates through a mocked provider, saves to the gallery and exports a ZIP', async ({ page }) => {
  const mockPng = await makeMockPng();
  const failedRequests: string[] = [];
  page.on('requestfailed', (request) => {
    failedRequests.push(`${request.url()} :: ${request.failure()?.errorText ?? 'unknown'}`);
  });
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    // The dev server logs a nonce hydration diff for next/script; production builds do not.
    if (message.type() === 'error' && !/nonce|hydrat/i.test(message.text())) {
      consoleErrors.push(`${message.text()} @ ${message.location().url}`);
    }
  });

  await page.route('**/api/generate', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        images: [
          {
            id: 'mock_generated_1',
            url: mockPng,
            template: 'Ecommerce',
            template_id: 'ecommerce',
            aspect_ratio: '1:1',
            resolution: '1K',
            quality: 'high',
            model: 'nano-banana-3',
            preset: 'studio',
            timestamp: new Date().toISOString(),
            isFavorite: false,
            source_input_index: 0,
            source_input_name: 'sample-product.jpeg',
            width: 1,
            height: 1,
            export_name: 'sample-product_mock.png',
            fidelity: {
              score: 88,
              passed: true,
              checks: [
                { id: 'fidelity_shape', label: 'Product shape', status: 'pass', detail: 'silhouette difference 4%' },
                { id: 'fidelity_color', label: 'Product colour', status: 'pass', detail: 'average colour delta 9/441' },
                { id: 'fidelity_proportions', label: 'Proportions', status: 'pass', detail: 'aspect change 3%' },
              ],
              note: 'Approximate check of the product shape, colour and proportions against the source photo.',
            },
          },
        ],
      }),
    });
  });

  await page.goto('/generate');
  await page.getByRole('button', { name: /Try a sample photo/i }).click();
  await page.getByRole('tab', { name: 'Single image' }).click();

  await page.getByRole('button', { name: /^Create / }).first().click();
  await expect(page.getByText(/Batch complete: 1 image\(s\) saved/)).toBeVisible();
  await expect(page.locator('img[alt^="sample-product"]').first()).toBeVisible();

  await page.goto('/gallery');
  await expect(page.locator('img[alt^="sample-product"]').first()).toBeVisible();

  // Full images are stored as Blobs; the preview creates an object URL on demand.
  await page.getByRole('button', { name: 'Preview' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('img')).toHaveAttribute('src', /^blob:/);
  await expect(dialog.getByText('Product fidelity 88/100')).toBeVisible();
  await dialog.getByLabel('Source type').selectOption('compositeSynthetic');
  await expect(dialog.getByLabel('Source type')).toHaveValue('compositeSynthetic');
  await dialog.getByLabel(/Contains an AI-generated person/i).click();
  await expect(dialog.getByLabel(/Contains an AI-generated person/i)).toBeChecked();

  const imageDownloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Download' }).click();
  const imageDownload = await imageDownloadPromise;
  expect(imageDownload.suggestedFilename()).toBe('sample-product_mock.png');
  const imagePath = await imageDownload.path();
  expect(imagePath).toBeTruthy();
  const imageText = (await readFile(imagePath!)).toString('latin1');
  expect(imageText).toContain('DigitalSourceType');
  expect(imageText).toContain('compositeSynthetic');
  expect(imageText).toContain('contains-synthetic-performer');

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'ZIP', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^pixoshot_export_\d+\.zip$/);

  expect(consoleErrors, failedRequests.join('\n')).toEqual([]);
});
