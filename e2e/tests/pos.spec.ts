import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const remote = Boolean(process.env.E2E_BASE_URL);
// The default password exists only in a fresh local database
const password = process.env.E2E_PASSWORD ?? (remote ? '' : 'semesta123');

async function login(page: Page) {
  expect(password, 'Set E2E_PASSWORD to test a deployed site').not.toBe('');
  await page.goto('/');
  await page.locator('#login-username').fill('owner');
  await page.locator('#login-password').fill(password);
  await page.getByRole('button', { name: 'Masuk ke Kasir POS' }).click();
  await expect(page.locator('header')).toBeVisible();
  // An unreachable server also lets the owner in, offline. That is not a pass.
  const token = await page.evaluate(() => localStorage.getItem('pos_auth_token'));
  expect(token).toBeTruthy();
  expect(token).not.toContain('offline');
}

async function openTab(page: Page, name: string) {
  await page.locator('header').getByRole('button', { name: new RegExp(`^${name}`) }).click();
}

test('order goes from the cashier to the kitchen and gets paid', async ({ page }) => {
  await login(page);
  await openTab(page, 'Kasir POS');
  await page.getByRole('button', { name: 'Tambah', exact: true }).first().click();

  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/orders') && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Proses Pesanan' }).click();
  const response = await saved;
  expect(response.status()).toBe(201);
  const { order } = await response.json();
  const label = `Pesanan #${String(order.order_number).padStart(3, '0')}`;

  // The innermost box that holds both the order number and the button
  const card = (button: RegExp) =>
    page
      .locator('div')
      .filter({ has: page.getByText(label, { exact: true }) })
      .filter({ has: page.getByRole('button', { name: button }) })
      .last();

  await openTab(page, 'Antrean');
  await card(/Sudah Diantarkan ✓/).getByRole('button', { name: /Sudah Diantarkan ✓/ }).click();

  await page.getByRole('button', { name: /^Sudah Diantarkan \(/ }).click();
  await card(/Lanjut Pembayaran/).getByRole('button', { name: /Lanjut Pembayaran/ }).click();

  await card(/^Bayar Rp/).getByRole('button', { name: /^Bayar Rp/ }).click();
  const paid = page.waitForResponse((r) => r.url().endsWith(`/orders/${order.id}/pay`));
  await page.getByRole('button', { name: 'Selesaikan Transaksi' }).click();
  expect((await paid).status()).toBe(200);

  // Delivered and paid: the order is in Selesai and no longer in Sudah Diantarkan
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Sudah Diantarkan \(/ }).click();
  await expect(page.getByText(label, { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /^Selesai \(/ }).click();
  await expect(page.getByText(label, { exact: true })).toBeVisible();
});

test('sales recap downloads as a CSV that Excel can read', async ({ page }) => {
  await login(page);
  await openTab(page, 'Rekap Penjualan');

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Ekspor CSV' }).click();
  const download = await downloading;

  expect(download.suggestedFilename()).toMatch(/^rekap-penjualan-.+-\d{4}-\d{2}-\d{2}\.csv$/);
  const text = await readFile(await download.path(), 'utf8');
  expect(text.startsWith('﻿')).toBe(true);
  const lines = text.slice(1).split('\r\n');
  expect(lines[0]).toBe(
    'No,No Order,Tipe Pesanan,Waktu (WIB),Item Pesanan,Metode Bayar,Total,Status,Omset,Catatan',
  );
  expect(lines.length).toBeGreaterThan(1);
});

test('owner gets a sales summary from the AI assistant', async ({ page }) => {
  await login(page);
  await openTab(page, 'Dashboard');
  await page.getByRole('button', { name: '7 hari', exact: true }).last().click();
  await page.getByRole('button', { name: 'Buat ringkasan' }).click();

  const box = page.locator('#ai-insight');
  if (remote) {
    // Gemini may be busy or out of quota; then the automatic summary must show
    await expect(box).toContainText(/Dibuat AI|Tersimpan hari ini|Ringkasan otomatis/);
  } else {
    await expect(box).toContainText('Ringkasan dari mock.');
    await expect(box).toContainText('Dibuat AI');
  }
});
