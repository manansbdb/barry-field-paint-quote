import { expect, test } from '@playwright/test';

const root = '/barry-field-paint-quote/?fresh=1';

async function fillGolf(page: import('@playwright/test').Page, payer: 'private' | 'insurance') {
  await page.getByRole('button', { name: 'Get a quote' }).click();
  await page.getByRole('radio', { name: payer === 'private' ? 'Private' : 'Insurance claim' }).check();
  await page.getByLabel('Reg plate').fill('241-C-12345');
  await page.getByLabel('Make').fill('Volkswagen');
  await page.getByRole('button', { name: 'Golf', exact: true }).click();
  await page.getByRole('radio', { name: 'SUV' }).check();
  await expect(page.locator('#stage')).toHaveAttribute('data-body', 'suv');
  await page.getByRole('radio', { name: 'Hatchback' }).check();
  await page.getByLabel('Full name').fill('Seán Murphy');
  await page.getByLabel('Mobile (WhatsApp)').fill('+353871234567');
  await page.getByLabel('Email').fill('sean@example.ie');
}

test('private quote builds live and hands off', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop flow');
  test.setTimeout(120_000);
  await page.goto(root);
  await page.waitForSelector('canvas.gl-canvas');
  await page.screenshot({ path: 'docs/screenshots/01-landing-en.png', fullPage: true });
  await fillGolf(page, 'private');
  await page.screenshot({ path: 'docs/screenshots/02-vehicle-en.png', fullPage: true });
  await page.getByRole('button', { name: 'Continue: mark the damage' }).click();
  await page.getByRole('button', { name: 'Front door (left)', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden();
  await page.getByRole('button', { name: 'Pin in the centre' }).click();
  await expect(page.getByTestId('live-total')).toHaveAttribute('data-cents', '10301');
  await page.getByRole('button', { name: 'Clear marks' }).click();
  await expect(page.getByTestId('live-total')).toHaveAttribute('data-mode', 'empty');
  await page.getByRole('button', { name: 'Pin in the centre' }).click();
  await expect(page.getByTestId('live-total')).toHaveAttribute('data-cents', '10301');
  await expect(page.locator('#blend-note')).toBeHidden();
  await page.getByRole('button', { name: 'Pin near the Rear door (left)' }).click();
  await expect(page.getByTestId('live-total')).toHaveAttribute('data-cents', '22017');
  await expect(page.locator('#hud-note')).toHaveText('2 items');
  await expect(page.locator('#blend-note')).toContainText('seam');
  await expect(page.locator('#blend-note')).toContainText('Rear door (left)');
  await page.getByRole('button', { name: 'Undo mark' }).click();
  await expect(page.getByTestId('live-total')).toHaveAttribute('data-cents', '10301');
  await page.getByRole('button', { name: 'Pin near the Rear door (left)' }).click();
  await expect(page.getByTestId('live-total')).toHaveAttribute('data-cents', '22017');
  await page.screenshot({ path: 'docs/screenshots/03-damage-en.png' });
  await page.getByRole('button', { name: 'See the estimate' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('estimate');
  await expect(page.getByTestId('quote-total')).toHaveAttribute('data-cents', '22017');
  await page.screenshot({ path: 'docs/screenshots/04-quote-en.png', fullPage: true });
  const href = await page.getByTestId('whatsapp').getAttribute('href');
  const text = new URL(href || '').searchParams.get('text') || '';
  expect(text).toContain('241-C-12345');
  expect(text).toContain('220.17');
  expect(text.toLowerCase()).toContain('snapshot');
  const download = page.waitForEvent('download');
  await page.getByTestId('pdf').click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.pdf$/);
  expect(file.suggestedFilename()).not.toContain('·');
});

test('insurance and large damage hide the price', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop flow');
  await page.goto(root);
  await fillGolf(page, 'insurance');
  await page.getByRole('button', { name: 'Continue: mark the damage' }).click();
  await page.getByRole('button', { name: 'Front door (left)', exact: true }).click();
  await page.getByRole('radio', { name: /Crack/ }).check();
  await expect(page.getByTestId('live-total')).toHaveAttribute('data-mode', 'assessment');
  await expect(page.getByTestId('live-total')).not.toContainText('€');
  await page.getByRole('button', { name: 'Request an assessment' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('assess');
  await expect(page.locator('#stage')).toBeHidden();
  const href = await page.getByTestId('whatsapp').getAttribute('href');
  const text = new URL(href || '').searchParams.get('text') || '';
  expect(text).toContain('241-C-12345');
  expect(text).not.toMatch(/€|\bEUR\b/);
});

test('quote pdf includes the customer photos', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop flow');
  await page.goto(root);
  await fillGolf(page, 'private');
  await page.getByRole('button', { name: 'Continue: mark the damage' }).click();
  await page.getByRole('button', { name: 'Front door (left)', exact: true }).click();
  await page.getByRole('button', { name: 'Pin in the centre' }).click();
  await page.locator('[data-photos="panel:frontDoorL"]').setInputFiles([
    'tests/fixtures/scratch-a.png',
    'tests/fixtures/scratch-b.png',
  ]);
  await expect(page.locator('[data-thumbs="panel:frontDoorL"] img')).toHaveCount(2);
  await page.getByRole('button', { name: 'See the estimate' }).click();
  const download = page.waitForEvent('download');
  await page.getByTestId('pdf').click();
  await download;
  const dataUrl = await page.evaluate(() => (window as Window & { __quotePdf?: string }).__quotePdf || '');
  const binary = atob(dataUrl.split(',')[1] || '');
  const sizes: string[] = [];
  for (let i = 0; i < binary.length - 9; i += 1) {
    if (binary.charCodeAt(i) === 0xff && binary.charCodeAt(i + 1) === 0xc0) {
      const height = (binary.charCodeAt(i + 5) << 8) | binary.charCodeAt(i + 6);
      const width = (binary.charCodeAt(i + 7) << 8) | binary.charCodeAt(i + 8);
      sizes.push(`${width}x${height}`);
    }
  }
  expect(sizes).toContain('200x120');
  expect(sizes).toContain('160x200');
  expect(binary).toContain('Photos');
});

test('irish english mobile quote', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'mobile flow');
  await page.goto(root);
  await page.waitForSelector('canvas.gl-canvas');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-IE');
  await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'PT' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Pick the panel');
  await page.screenshot({ path: 'docs/screenshots/05-landing-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Start my paint quote' }).click();
  await expect(page.getByLabel('Reg plate')).toBeVisible();
  await expect(page.getByText('241-C-12345')).toBeVisible();
  await page.getByRole('radio', { name: 'Private' }).check();
  await page.getByLabel('Reg plate').fill('241-C-12345');
  await page.getByLabel('Make').fill('Volkswagen');
  await page.getByRole('button', { name: 'Golf', exact: true }).click();
  await page.getByLabel('Full name').fill('Aoife Nolan');
  await page.getByLabel('Mobile (WhatsApp)').fill('+353 87 123 4567');
  await page.getByLabel('Email').fill('aoife@example.ie');
  await page.getByRole('button', { name: 'Continue: mark the damage' }).click();
  await page.getByRole('button', { name: 'Front door (left)', exact: true }).click();
  await page.getByRole('button', { name: 'Pin in the centre' }).click();
  await expect(page.getByTestId('live-total')).toHaveAttribute('data-cents', '10301');
  await expect(page.getByTestId('live-total')).toContainText('€');
  await page.screenshot({ path: 'docs/screenshots/06-damage-mobile.png' });
});
