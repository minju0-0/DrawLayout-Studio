import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';

test('public local compiler edits, restores and exports all targets', async ({ page, context }, testInfo) => {
  const api: string[] = [];
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {
    if (new URL(r.url()).pathname.startsWith('/api/')) api.push(r.url());
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.screenshot({ path: testInfo.outputPath('landing.png') });
  await page.getByRole('main').getByRole('link', { name: 'Try Sandbox' }).click();
  await expect(page).toHaveURL(/\/sandbox$/);
  const field = page.getByLabel('Text content');
  const original = await field.inputValue();
  const frame = page.frameLocator('iframe[title="Layout preview"]');
  await expect(frame.getByText(original)).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Saved');
  await page.screenshot({ path: testInfo.outputPath('sandbox.png') });
  await field.fill('Build with DrawLayout');
  await expect(frame.getByText('Build with DrawLayout')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(field).toHaveValue(original);
  await page.getByRole('button', { name: 'Redo' }).click();
  await page.reload();
  await expect(field).toHaveValue('Build with DrawLayout');
  await page.getByRole('button', { name: 'Diff', exact: true }).click();
  await expect(page.getByText(/1 file changed/)).toBeVisible();
  const tabMetrics = await page.locator('[aria-label="Compiler output"] .overflow-x-auto button').evaluateAll(buttons =>
    buttons.map(btn => {
      const r = btn.getBoundingClientRect();
      return { left: r.left, right: r.right, clientWidth: btn.clientWidth, scrollWidth: btn.scrollWidth };
    })
  );
  expect(tabMetrics.length).toBeGreaterThan(1);
  for (let i = 0; i < tabMetrics.length; i++) {
    expect(tabMetrics[i].scrollWidth).toBeLessThanOrEqual(tabMetrics[i].clientWidth + 2);
    if (i > 0) expect(tabMetrics[i - 1].right).toBeLessThanOrEqual(tabMetrics[i].left + 1);
  }
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(page.getByText('Copied', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Build with DrawLayout');

  const template = page.getByLabel('Starter template');
  await template.selectOption('dashboard-grid');
  await expect(frame.getByText('Platform Telemetry')).toBeVisible();
  await template.selectOption('saas-hero');
  await expect(field).toHaveValue('Build with DrawLayout');
  for (const [target, extension] of Object.entries({
    'react-tailwind': '.tsx', 'react-css-modules': '.module.css',
    'vue-sfc': '.vue', flutter: '.dart', 'html-css': '.html',
  })) {
    await page.getByLabel('Export target').selectOption(target);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download ZIP' }).click();
    const archive = await JSZip.loadAsync(await readFile(await (await download).path()));
    expect(Object.keys(archive.files).some(name => name.endsWith(extension))).toBeTruthy();
    const files = await Promise.all(Object.values(archive.files).map(file => file.async('string')));
    expect(files.join('\n')).toContain('Build with DrawLayout');
    if (target === 'html-css') expect(archive.file('styles.css')).toBeTruthy();
  }
  const ast = page.waitForEvent('download');
  await page.getByRole('button', { name: 'AST JSON' }).click();
  const doc = JSON.parse(await readFile(await (await ast).path(), 'utf8'));
  expect(doc.version).toBe('1.0.0');
  expect(doc.metadata.targetFramework).toBe('html-css');
  await page.getByRole('button', { name: 'Canvas', exact: true }).click();
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await expect(field).toHaveValue('New text');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(field).toHaveValue(original);
  expect(errors).toEqual([]);
  expect(api).toEqual([]);
});

test('small screens and blocked browser storage', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw Error('blocked'); } }));
  await page.goto('/sandbox');
  await expect(page.getByRole('status')).toContainText('Storage unavailable');
  await page.getByLabel('Text content').fill('Mobile preview');
  await expect(page.frameLocator('iframe').getByText('Mobile preview')).toBeVisible();
  const fileBox = await page.getByLabel('Generated file').boundingBox();
  const copyBox = await page.getByRole('button', { name: 'Copy', exact: true }).boundingBox();
  expect(fileBox && copyBox && fileBox.x + fileBox.width <= copyBox.x + 1).toBeTruthy();
  await page.screenshot({ path: testInfo.outputPath('mobile.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('keyless server keeps cloud APIs closed', async ({ request }) => {
  for (const endpoint of ['/api/compile', '/api/layouts']) {
    expect((await request.post(endpoint, { data: {} })).status()).toBe(503);
  }
});

test('previews stay isolated in the studio and a separate tab', async ({ page, context }) => {
  const response = await page.goto('/sandbox');
  expect(response?.headers()['x-content-type-options']).toBe('nosniff');
  expect(response?.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  const frame = page.locator('iframe[title="Layout preview"]');
  await expect(frame).toHaveAttribute('sandbox', 'allow-scripts');
  const preview = frame.contentFrame();
  await preview.getByText('Start Building', { exact: true }).click();
  await expect(page.getByLabel('Text content')).toHaveValue('Start Building');
  const tab = context.waitForEvent('page');
  await page.getByTitle('Open in new tab').click();
  const external = await tab;
  const child = external.locator('iframe');
  await expect(child).toHaveAttribute('sandbox', 'allow-scripts');
  await expect(child.contentFrame().getByText('Start Building')).toBeVisible();
  expect(await child.contentFrame().locator('body').evaluate(() => window.origin)).toBe('null');
  await external.close();
});
