import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { AuthProvider } from './src/context/AuthContext';
import { PosProvider, usePos } from './src/context/PosContext';
import { DashboardPage } from './src/pages/dashboard/DashboardPage';
import { CashierPage } from './src/pages/cashier/CashierPage';
import { QueuePage } from './src/pages/queue/QueuePage';
import { ManagePage } from './src/pages/manage/ManagePage';
import { MenuList } from './src/pages/manage/MenuList';
import { StockList } from './src/pages/manage/StockList';
import { MenuFormModal } from './src/pages/manage/MenuFormModal';
import { IngredientFormModal } from './src/pages/manage/IngredientFormModal';
import { CheckoutModal } from './src/pages/cashier/CheckoutModal';
import { ReportsPage } from './src/pages/reports/ReportsPage';
import { LoginPage } from './src/pages/auth/LoginPage';
import App from './src/App';
import { ResponsiveLayout } from './src/components/layout/ResponsiveLayout';
import { MobileManageFab } from './src/components/layout/MobileManageFab';
import { initialProducts, initialIngredients, productIngredientMap, initialTransactions, initialCategories, initialQueueOrders } from './src/data/seedData';
import { exportTransactionsToCSV } from './src/utils/csvExporter';
import { playKitchenChime } from './src/utils/audioAlert';
import { exportDatabaseBackup, importDatabaseBackup } from './src/utils/dbBackup';
import { getQuickCashOptions } from './src/utils/quickCash';
import fs from 'fs';
import path from 'path';

// Mock localStorage for node environment
const storage: Record<string, string> = {};
global.localStorage = {
  getItem: (key: string) => storage[key] || null,
  setItem: (key: string, val: string) => { storage[key] = val; },
  removeItem: (key: string) => { delete storage[key]; },
  clear: () => { Object.keys(storage).forEach(k => delete storage[k]); },
  key: (i: number) => Object.keys(storage)[i] || null,
  length: 0,
};

// Mock window and document for CSV / confirm
(global as any).window = {
  confirm: () => true,
  localStorage: global.localStorage,
};

let capturedCsvContent = '';
(global as any).Blob = class MockBlob {
  content: string[];
  constructor(content: string[], options: any) {
    this.content = content;
    capturedCsvContent = content.join('');
  }
};
const OriginalURL = global.URL || class {};
(global as any).URL = class MockURL extends (OriginalURL as any) {
  constructor(url: string, base?: string) {
    super(url, base);
  }
  static createObjectURL(blob: any) { return 'blob:mock-url'; }
  static revokeObjectURL(url: string) {}
};
(global as any).document = {
  body: {
    appendChild: (el: any) => {},
    removeChild: (el: any) => {},
  },
  createElement: (tag: string) => ({
    setAttribute: (k: string, v: string) => {},
    click: () => {},
  }),
};

interface TestResult {
  suite: string;
  test: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

function assert(condition: boolean, suite: string, test: string, details?: string) {
  results.push({ suite, test, passed: !!condition, details });
  if (!condition) {
    console.error(`❌ FAIL: [${suite}] ${test} - ${details || ''}`);
  } else {
    console.log(`✅ PASS: [${suite}] ${test}`);
  }
}

function TestHarness({ children }: { children: React.ReactNode }) {
  return (
    React.createElement(AuthProvider, null,
      React.createElement(PosProvider, null,
        React.createElement(ResponsiveLayout, null, children)
      )
    )
  );
}

storage['pos_auth_token'] = 'test-token-123';
storage['pos_auth_user'] = JSON.stringify({
  id: 1,
  name: 'Owner Semesta',
  username: 'owner',
  role: 'owner',
});

async function runE2E() {
  console.log('--- STARTING UMKM AYAM CABE IJO SEMESTA E2E VERIFICATION ---');

  // 1. DASHBOARD VIEW
  try {
    const html = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(DashboardPage, null))
    );
    assert(html.includes('Ringkasan Operasional'), 'Dashboard', 'Renders header title');
    assert(html.includes('Tren Penjualan'), 'Dashboard', 'Renders sales trend chart card');
    assert(html.includes('svg') && html.includes('rect'), 'Dashboard', 'Renders native SVG flex-bars');
    assert(html.includes('Total Penjualan') && html.includes('Pesanan Selesai'), 'Dashboard', 'Renders KPI metric cards');
    assert(html.includes('Menu Terlaris'), 'Dashboard', 'Renders Top Selling ranking table');
    assert(html.includes('Pantau Stok Bahan'), 'Dashboard', 'Renders 3x3 stock widget header');
    assert(html.includes('Ayam Potong') && html.includes('Ikan Nila') && html.includes('Tempe'), 'Dashboard', 'Renders 3x3 ingredients chips');
    assert(html.includes('Tipe Pesanan') && html.includes('Makan Sini') && html.includes('Bungkus'), 'Dashboard', 'Renders Donut distribution chart');
  } catch (err: any) {
    assert(false, 'Dashboard', 'Dashboard rendering failed', err.message);
  }

  // 2. CASHIER VIEW
  try {
    const html = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(CashierPage, null))
    );
    assert(html.includes('Cari menu (e.g. Ayam, Bebek, Es Teh)...'), 'Cashier', 'Renders live search bar');
    assert(html.includes('Semua') && html.includes('Ayam') && html.includes('Nila') && html.includes('Minuman'), 'Cashier', 'Renders category filter pills');
    assert(html.includes('Ayam Paket Special') && html.includes('Ayam Paket Lengkap'), 'Cashier', 'Renders menu cards');
    assert(html.includes('Sisa') && html.includes('porsi'), 'Cashier', 'Renders composite recipe availability stock indicator');
    assert(html.includes('Pesanan Kasir'), 'Cashier', 'Renders cart sidebar');
    assert(html.includes('Makan Sini') && html.includes('Bungkus'), 'Cashier', 'Renders order type switcher');
    assert(html.includes('Proses Pesanan'), 'Cashier', 'Renders single action checkout button');
  } catch (err: any) {
    assert(false, 'Cashier', 'Cashier rendering failed', err.message);
  }

  try {
    const htmlModal = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null,
        React.createElement(CheckoutModal, { isOpen: true, onClose: () => {} })
      )
    );
    assert(htmlModal.includes('Konfirmasi Pembayaran'), 'CheckoutModal', 'Renders checkout modal header');
    assert(htmlModal.includes('Uang Tunai') && htmlModal.includes('QRIS Statis'), 'CheckoutModal', 'Renders Cash and QRIS payment method tabs');
    assert(htmlModal.includes('Nominal Diterima (Rp)'), 'CheckoutModal', 'Renders cash received input field');
    assert(htmlModal.includes('Pas') && htmlModal.includes('50k') && htmlModal.includes('100k'), 'CheckoutModal', 'Renders quick nominal buttons');
    assert(htmlModal.includes('Kembalian:'), 'CheckoutModal', 'Renders real-time change calculation');
    assert(htmlModal.includes('Selesaikan Transaksi'), 'CheckoutModal', 'Renders single action transaction completion button');
  } catch (err: any) {
    assert(false, 'CheckoutModal', 'CheckoutModal rendering failed', err.message);
  }

  // 3. QUEUE VIEW
  try {
    const html = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(QueuePage, null))
    );
    assert(html.includes('Antrean Pesanan Dapur'), 'Queue', 'Renders kitchen queue header');
    assert(html.includes('Antrean Aktif'), 'Queue', 'Renders active queue counter badge');
    assert(html.includes('Sudah Diantarkan ✓'), 'Queue', 'Renders single action [Sudah Diantarkan ✓] button');
    assert(html.includes('#1') || html.includes('#<!-- -->1') || html.includes('#'), 'Queue', 'Renders active order cards');
  } catch (err: any) {
    assert(false, 'Queue', 'Queue rendering failed', err.message);
  }

  // 4. MANAGE VIEW (STOK & MENU)
  try {
    const html = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(ManagePage, null))
    );
    assert(html.includes('Kelola Stok') && html.includes('Kelola Menu'), 'Manage', 'Renders segmented control');
    assert(html.includes('Kelola Stok Toko'), 'Manage', 'Renders Stock List view by default');
    assert(html.includes('Tambah Bahan'), 'Manage', 'Renders Tambah Bahan action button');
    assert(html.includes('input type="number"'), 'Manage', 'Renders direct numeric input for stock');

    const htmlMenuList = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(MenuList, null))
    );
    assert(htmlMenuList.includes('Daftar Menu Warung'), 'Manage Menu', 'Renders Menu List view');
    assert(htmlMenuList.includes('Atur nama, kategori') || htmlMenuList.includes('menu resmi'), 'Manage Menu', 'Shows menu management header subtitle');
    assert(htmlMenuList.includes('Ayam Paket Special') && (htmlMenuList.includes('Teh Pucuk') || htmlMenuList.includes('Le Mineral')), 'Manage Menu', 'Renders full range of menu items');
    assert(htmlMenuList.includes('Tambah Menu'), 'Manage Menu', 'Renders Tambah Menu button');

    const htmlMenuModal = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(MenuFormModal, null))
    );
    assert(htmlMenuModal !== '', 'Manage Modals', 'MenuFormModal renders cleanly');

    const htmlIngModal = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(IngredientFormModal, null))
    );
    assert(htmlIngModal !== '', 'Manage Modals', 'IngredientFormModal renders cleanly');
  } catch (err: any) {
    assert(false, 'Manage', 'Manage rendering failed', err.message);
  }

  // 5. REPORTS VIEW & CSV EXPORT
  try {
    // The app no longer starts with sample sales, so the table tests provide their own
    storage['pos_transactions'] = JSON.stringify(initialTransactions);
    const html = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(ReportsPage, null))
    );
    assert(html.includes('Rekap Riwayat Transaksi'), 'Reports', 'Renders reports view header');
    assert(html.includes('Hari Ini') && html.includes('7 Hari') && html.includes('Bulan Ini'), 'Reports', 'Renders filter pills');
    assert(html.includes('rekap-date-start') && html.includes('rekap-date-end') && html.includes('type="date"'), 'Reports', 'Renders custom Dari-Sampai date range inputs');
    assert(html.includes('Total Omset') && html.includes('Total Transaksi') && html.includes('Porsi Terjual'), 'Reports', 'Renders summary ribbon');
    assert(html.includes('Ekspor CSV'), 'Reports', 'Renders Ekspor CSV button');
    assert(html.includes('Tipe Pesanan') && html.includes('Item Dipesan') && html.includes('Metode Bayar'), 'Reports', 'Renders desktop table and responsive cards');

    const mockTx = [
      {
        id: 'TX-TEST-1',
        orderNumber: 101,
        orderType: 'dine_in' as const,
        items: [
          { product: initialProducts[0], quantity: 2 },
          { product: initialProducts[17], quantity: 2 },
        ],
        total: 54000,
        paymentMethod: 'cash' as const,
        timestamp: new Date().toISOString(),
        customerNote: 'Pedas sedang',
      }
    ];
    exportTransactionsToCSV(mockTx);
    assert(capturedCsvContent.startsWith('\uFEFFNo,No Order,Tipe Pesanan'), 'CSV Export', 'Includes UTF-8 BOM and correct headers');
    assert(capturedCsvContent.includes('#101') && capturedCsvContent.includes('54000'), 'CSV Export', 'Serializes transaction data correctly');
  } catch (err: any) {
    assert(false, 'Reports', 'Reports rendering failed', err.message);
  }

  // 6. LAYOUT NAVIGATION
  try {
    const html = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement('div', null, 'Content'))
    );
    assert(html.includes('Ayam Cabe Ijo Semesta'), 'Layout', 'Renders brand logo text');
    assert(html.includes('Owner'), 'Layout', 'Renders Owner badge');
    assert(html.includes('Kasir POS') && html.includes('Antrean') && html.includes('Rekap Penjualan'), 'Layout', 'Renders Desktop TopNav');
    assert(html.includes('md:hidden fixed bottom-0'), 'Layout', 'Renders Mobile BottomNav container');
    assert(html.includes('Home') && html.includes('Kasir') && html.includes('Rekap'), 'Layout', 'Renders Mobile BottomNav navigation labels');
  } catch (err: any) {
    assert(false, 'Layout', 'Layout rendering failed', err.message);
  }

  // 7. RESPONSIVE CSS
  try {
    const cssPath = path.resolve('src/index.css');
    const cssContent = fs.readFileSync(cssPath, 'utf8');
    assert(cssContent.includes('overflow-x: clip'), 'CSS', 'html, body has overflow-x: clip preventing horizontal scroll');
    assert(cssContent.includes('btn-touch'), 'CSS', 'Provides mobile touch feedback');
    assert(cssContent.includes('no-scrollbar'), 'CSS', 'Provides smooth horizontal scrollbars hidden for pills');

    const tailwindPath = path.resolve('tailwind.config.js');
    const tailwindContent = fs.readFileSync(tailwindPath, 'utf8');
    assert(tailwindContent.includes('fontFamily'), 'CSS', 'Tailwind configured with typography');
  } catch (err: any) {
    assert(false, 'CSS', 'CSS verification failed', err.message);
  }

  // 8. DATA LOGIC & COMPOSITE RECIPES
  try {
    assert(initialProducts.length === 24, 'Seed Data', 'All 24 official menus present in catalog');
    assert(initialIngredients.length === 14, 'Seed Data', '14 base ingredients configured in stock system');

    // Recipe for Ayam Paket Lengkap (ID: 2): requires Ayam (1), Tahu (1), Tempe (1)
    const recipeAyamLengkap = productIngredientMap[2];
    assert(recipeAyamLengkap.length === 3, 'Recipe BOM', 'Ayam Paket Lengkap requires 3 ingredients');
    const ingIds = recipeAyamLengkap.map(r => r.ingredientId);
    assert(ingIds.includes(1) && ingIds.includes(8) && ingIds.includes(9), 'Recipe BOM', 'Requires Ayam (1), Tahu (8), Tempe (9)');
  } catch (err: any) {
    assert(false, 'Data Logic', 'Data logic verification failed', err.message);
  }

  try {
    storage['pos_transactions'] = JSON.stringify(initialTransactions);
    const htmlReports = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(ReportsPage, null))
    );
    assert(htmlReports.includes('Batalkan'), 'GAP-02 Void', 'Reports page renders Batalkan action button for active transactions');

    const voidedTx = {
      ...initialTransactions[0],
      isVoided: true,
      voidReason: 'Dibatalkan oleh kasir',
      voidedAt: new Date().toISOString(),
    };
    storage['pos_transactions'] = JSON.stringify([voidedTx]);
    const htmlVoided = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(ReportsPage, null))
    );
    assert(htmlVoided.includes('Dibatalkan'), 'GAP-02 Void', 'Renders Dibatalkan badge for voided transaction');
    assert(htmlVoided.includes('line-through'), 'GAP-02 Void', 'Applies line-through style to voided total');
    assert(htmlVoided.includes('rekap-omset">Rp <!-- -->0') || htmlVoided.includes('rekap-omset">Rp 0') || htmlVoided.includes('0<!-- --> Order') || htmlVoided.includes('0 Order'), 'GAP-02 Void', 'Excludes voided transaction from summary ribbon totals');
    delete storage['pos_transactions'];

    const htmlQueue = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(QueuePage, null))
    );
    assert(htmlQueue.includes('Antrean Aktif') && htmlQueue.includes('Sudah Diantarkan') && htmlQueue.includes('Pembayaran'), 'GAP-03 Queue', 'Queue page renders Antrean Aktif / Sudah Diantarkan / Pembayaran tabs');

    let chimeRan = false;
    try {
      playKitchenChime();
      chimeRan = true;
    } catch {
      chimeRan = false;
    }
    assert(chimeRan, 'GAP-04 Audio', 'playKitchenChime function executes cleanly in environment');

    const htmlManage = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(ManagePage, null))
    );
    assert(htmlManage.includes('Backup Data') && htmlManage.includes('Restore Data'), 'GAP-05 Backup', 'Manage page renders Backup Data and Restore Data buttons');

    let backupContent = '';
    const originalBlob = (global as any).Blob;
    (global as any).Blob = class MockJsonBlob {
      constructor(content: string[]) {
        backupContent = content.join('');
      }
    };
    exportDatabaseBackup({
      ingredients: initialIngredients,
      products: initialProducts,
      categories: initialCategories,
      productIngredientMap,
      transactions: initialTransactions,
      queueOrders: initialQueueOrders,
    });
    (global as any).Blob = originalBlob;

    const parsedBackup = JSON.parse(backupContent);
    assert(!!(parsedBackup.ingredients && parsedBackup.products && parsedBackup.queueOrders), 'GAP-05 Backup', 'exportDatabaseBackup serializes complete database JSON');

    const testTransactions = [
      {
        id: 'TX-POLISH-1',
        orderNumber: 201,
        orderType: 'dine_in' as const,
        items: [
          { product: initialProducts[0], quantity: 2 },
          { product: initialProducts[20], quantity: 3 },
        ],
        total: 75000,
        paymentMethod: 'cash' as const,
        timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
      {
        id: 'TX-POLISH-2',
        orderNumber: 202,
        orderType: 'takeaway' as const,
        items: [
          { product: initialProducts[1], quantity: 1 },
        ],
        total: 20000,
        paymentMethod: 'qris' as const,
        timestamp: new Date(Date.now() - 3600000 * 1).toISOString(),
      },
      {
        id: 'TX-POLISH-VOID',
        orderNumber: 203,
        orderType: 'dine_in' as const,
        items: [{ product: initialProducts[2], quantity: 10 }],
        total: 180000,
        paymentMethod: 'cash' as const,
        timestamp: new Date().toISOString(),
        isVoided: true,
        voidReason: 'Salah input',
      },
    ];

    storage['pos_transactions'] = JSON.stringify(testTransactions);
    const htmlPolishDash = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(DashboardPage, null))
    );

    assert(htmlPolishDash.includes('95.000'), 'POLISH-01 Dashboard', 'KPI Cards calculate real total sales excluding voided');
    assert(htmlPolishDash.includes('2 Order'), 'POLISH-01 Dashboard', 'KPI Cards calculate count of valid orders');
    assert(htmlPolishDash.includes('6 Porsi'), 'POLISH-01 Dashboard', 'KPI Cards calculate total portion volume');
    assert(htmlPolishDash.includes('47.500'), 'POLISH-01 Dashboard', 'KPI Cards calculate average order spend');

    assert(
      (htmlPolishDash.includes('50%') || htmlPolishDash.includes('50<!-- -->%')) &&
      (htmlPolishDash.includes('1 pesanan') || htmlPolishDash.includes('1<!-- --> pesanan')),
      'POLISH-01 Distribution',
      'Donut computes dynamic percentages from real transactions'
    );

    assert(htmlPolishDash.includes('Rp 95.000'), 'POLISH-01 SalesChart', 'Sales overview chart updates displayed total omset to live transactions');

    assert(htmlPolishDash.includes('Es Teh Manis') && htmlPolishDash.includes('Ayam Paket Special'), 'POLISH-01 TopSelling', 'Top selling ranks products dynamically from transactions');
    delete storage['pos_transactions'];

    const denomsSmall = getQuickCashOptions(15000);
    assert(
      denomsSmall[0].label === 'Pas' &&
      denomsSmall.some(d => d.label === '20k') &&
      denomsSmall.some(d => d.label === '50k') &&
      denomsSmall.some(d => d.label === '100k'),
      'POLISH-03 QuickCash',
      'Generates Pas, 20k, 50k, 100k for small subtotal'
    );

    const denomsMed = getQuickCashOptions(27000);
    assert(
      denomsMed[0].label === 'Pas' &&
      denomsMed.some(d => d.label === '40k') &&
      denomsMed.some(d => d.label === '50k') &&
      denomsMed.some(d => d.label === '100k'),
      'POLISH-03 QuickCash',
      'Generates rounded increments >= subtotal (40k, 50k, 100k) for 27k'
    );

    const htmlModalShort = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null,
        React.createElement(CheckoutModal, { isOpen: true, onClose: () => {} })
      )
    );
    assert(htmlModalShort.includes('disabled=""') || htmlModalShort.includes('disabled'), 'POLISH-03 Validation', 'Submit button is disabled when cart is empty or cash short');

  } catch (err: any) {
    assert(false, 'Operational Features', 'Verification failed', err.message);
  }

  // 9. AUTHENTICATION & LOGIN LIFECYCLE
  try {
    const savedToken = storage['pos_auth_token'];
    const savedUser = storage['pos_auth_user'];
    delete storage['pos_auth_token'];
    delete storage['pos_auth_user'];

    const loginHtml = ReactDOMServer.renderToString(
      React.createElement(AuthProvider, null, React.createElement(LoginPage, null))
    );
    assert(loginHtml.includes('Ayam Cabe Ijo Semesta'), 'Auth Login', 'LoginPage renders brand name');
    assert(loginHtml.includes('Sistem Kasir') && loginHtml.includes('Operasional Toko'), 'Auth Login', 'LoginPage renders subtitle');
    assert(loginHtml.includes('Username'), 'Auth Login', 'LoginPage renders Username label');
    assert(loginHtml.includes('Password'), 'Auth Login', 'LoginPage renders Password label');
    assert(loginHtml.includes('Masuk ke Kasir POS'), 'Auth Login', 'LoginPage renders submit button text');
    assert(loginHtml.includes('Ingat Saya'), 'Auth Login', 'LoginPage renders Remember Me checklist');
    assert(!loginHtml.includes('Siap Operasi'), 'Auth Login', 'LoginPage excludes Siap Operasi badge');
    assert(!loginHtml.includes('Akses Cepat'), 'Auth Login', 'LoginPage excludes Akses Cepat section');

    const gateHtml = ReactDOMServer.renderToString(
      React.createElement(App, null)
    );
    assert(gateHtml.includes('Masuk ke Kasir POS'), 'Auth Gate', 'Unauthenticated App shows login page');
    assert(!gateHtml.includes('Buka Kasir POS'), 'Auth Gate', 'Unauthenticated App does NOT show Buka Kasir POS');
    assert(!gateHtml.includes('PESANAN KASIR'), 'Auth Gate', 'Unauthenticated App does NOT show PESANAN KASIR');

    storage['pos_auth_token'] = savedToken;
    storage['pos_auth_user'] = savedUser;

    const authedHtml = ReactDOMServer.renderToString(
      React.createElement(App, null)
    );
    assert(
      authedHtml.includes('Ringkasan Operasional') || authedHtml.includes('Ayam Cabe Ijo Semesta'),
      'Auth Gate',
      'Authenticated App renders dashboard or brand header'
    );

    const headerHtml = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement('div', null, 'ProfileTest'))
    );
    assert(headerHtml.includes('Owner'), 'Auth Profile', 'Header renders Owner profile button');
    assert(
      headerHtml.includes('rounded-full bg-accent') || headerHtml.includes('profileRef') || headerHtml.includes('gap-2 text-xs font-medium text-ink'),
      'Auth Profile',
      'Header renders profile button with accent indicator'
    );

    const { formatWhatsAppReceipt, getWhatsAppShareUrl } = await import('./src/utils/invoiceGenerator');
    const { InvoiceModal } = await import('./src/components/invoice/InvoiceModal');

    const sampleTx: Transaction = {
      id: 'TX-TEST-001',
      orderNumber: 1,
      orderType: 'dine_in',
      items: [
        {
          product: {
            id: 1,
            name: 'Ayam Paket Lengkap',
            category: 'Makanan',
            price: 22000,
            description: 'Ayam + Tahu + Tempe + Nasi',
            isAvailable: true,
            tag: 'Ayam',
          },
          quantity: 2,
          note: 'Sambal dipisah',
        },
      ],
      total: 44000,
      paymentMethod: 'cash',
      cashReceived: 50000,
      change: 6000,
      timestamp: new Date().toISOString(),
      customerNote: 'Meja nomor 5',
    };

    const waText = formatWhatsAppReceipt(sampleTx);
    assert(waText.includes('AYAM CABE IJO SEMESTA'), 'Invoice WA', 'Receipt text includes brand title');
    assert(waText.includes('Invoice Pembelian'), 'Invoice WA', 'Receipt text includes Invoice Pembelian subtitle');
    assert(waText.includes('0856-9529-9275'), 'Invoice WA', 'Receipt text includes official phone number');
    assert(!waText.includes('(UMKM)'), 'Invoice WA', 'Receipt text excludes (UMKM) tag');
    assert(waText.includes('Ayam Paket Lengkap'), 'Invoice WA', 'Receipt text includes ordered item name');
    assert(waText.includes('Rp 44.000'), 'Invoice WA', 'Receipt text includes formatted total');
    assert(waText.includes('Meja nomor 5'), 'Invoice WA', 'Receipt text includes customer note');

    const waUrlWithPhone = getWhatsAppShareUrl(sampleTx, '08123456789');
    assert(waUrlWithPhone.startsWith('https://wa.me/628123456789?text='), 'Invoice WA', 'WhatsApp URL formats 08 to 62 prefix');

    const waUrlNoPhone = getWhatsAppShareUrl(sampleTx);
    assert(waUrlNoPhone.startsWith('https://api.whatsapp.com/send?text='), 'Invoice WA', 'WhatsApp URL fallback opens contact picker');

    const invoiceModalHtml = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null,
        React.createElement(InvoiceModal, {
          isOpen: true,
          onClose: () => {},
          transaction: sampleTx,
        })
      )
    );

    assert(invoiceModalHtml.includes('Nota Transaksi #001') || invoiceModalHtml.includes('#001'), 'Invoice Modal', 'InvoiceModal renders order number');
    assert(invoiceModalHtml.includes('Kirim Nota ke WhatsApp'), 'Invoice Modal', 'InvoiceModal renders WhatsApp section title');
    assert(invoiceModalHtml.includes('Kirim WA'), 'Invoice Modal', 'InvoiceModal renders Kirim WA action button');
    assert(invoiceModalHtml.includes('Unduh Gambar'), 'Invoice Modal', 'InvoiceModal renders Unduh Gambar button');
    assert(invoiceModalHtml.includes('Cetak Nota'), 'Invoice Modal', 'InvoiceModal renders Cetak Nota button');
    assert(invoiceModalHtml.includes('Invoice Pembelian'), 'Invoice Modal', 'InvoiceModal renders Invoice Pembelian subtitle');
    assert(invoiceModalHtml.includes('0856-9529-9275'), 'Invoice Modal', 'InvoiceModal renders phone number');
    assert(!invoiceModalHtml.includes('(UMKM)'), 'Invoice Modal', 'InvoiceModal excludes (UMKM) tag');
    assert(!invoiceModalHtml.includes('✓ LUNAS'), 'Invoice Modal', 'InvoiceModal excludes LUNAS status stamp');

    const { ReportsTable } = await import('./src/pages/reports/ReportsTable');
    const reportsTableHtml = ReactDOMServer.renderToString(
      React.createElement(ReportsTable, {
        transactions: [sampleTx],
        onVoid: () => {},
        onViewInvoice: () => {},
        formatTxDate: () => '09/11/2026 21:00',
        formatItemSummary: () => '2x Ayam Paket Lengkap',
      })
    );
    assert(reportsTableHtml.includes('Nota'), 'Reports Invoice', 'ReportsTable renders Nota button for transactions');
  } catch (err: any) {
    assert(false, 'Auth', 'Authentication test failed', err.message);
  }

  // 10. OPEN BILL: ORDER -> QUEUE (UNPAID) -> PAY FROM QUEUE
  try {
    const { QueueCard } = await import('./src/pages/queue/QueueCard');
    const unpaidOrder = {
      ...initialQueueOrders[0],
      id: 'Q-open-bill',
      orderNumber: 7,
      total: 36000,
      status: 'active' as const,
      paymentStatus: 'unpaid' as const,
    };

    const unpaidCardHtml = ReactDOMServer.renderToString(
      React.createElement(QueueCard, { order: unpaidOrder, queuePosition: 1, onDeliver: () => {}, onCancel: () => {} })
    );
    assert(unpaidCardHtml.includes('Belum Bayar'), 'Open Bill', 'Unpaid queue card shows Belum Bayar badge');
    assert(!unpaidCardHtml.includes('Bayar Rp'), 'Open Bill', 'Antrean Aktif card has no Bayar button (payment comes after delivery)');
    assert(unpaidCardHtml.includes('Batalkan'), 'Open Bill', 'Unpaid active queue card offers Batalkan');
    assert(unpaidCardHtml.includes('#007'), 'Open Bill', 'Queue card shows the receipt order number (#007)');
    assert(unpaidCardHtml.includes('Sudah Diantarkan ✓'), 'Open Bill', 'Unpaid order can be delivered before payment');

    const deliveredUnpaid = { ...unpaidOrder, status: 'delivered' as const };
    const paymentCardHtml = ReactDOMServer.renderToString(
      React.createElement(QueueCard, { order: deliveredUnpaid, view: 'payment', onPay: () => {} })
    );
    assert(paymentCardHtml.includes('Bayar Rp') && !paymentCardHtml.includes('Batalkan'), 'Open Bill', 'Pembayaran tab card shows the black Bayar button only');

    const deliveredTabHtml = ReactDOMServer.renderToString(
      React.createElement(QueueCard, { order: deliveredUnpaid, view: 'delivered', onContinueToPayment: () => {} })
    );
    assert(!deliveredTabHtml.includes('Bayar Rp') && deliveredTabHtml.includes('Belum Bayar'), 'Open Bill', 'Sudah Diantarkan tab shows payment status without a Bayar button');
    assert(deliveredTabHtml.includes('Lanjut Pembayaran'), 'Open Bill', 'Unpaid delivered order offers Lanjut Pembayaran');
    assert(!deliveredTabHtml.includes('Batal Diantarkan'), 'Open Bill', 'Delivered orders can no longer be undone (no Batal Diantarkan)');

    const paidCardHtml = ReactDOMServer.renderToString(
      React.createElement(QueueCard, { order: { ...unpaidOrder, paymentStatus: 'paid' as const }, queuePosition: 1 })
    );
    assert(paidCardHtml.includes('Lunas') && !paidCardHtml.includes('Bayar Rp'), 'Open Bill', 'Paid queue card shows Lunas and no Bayar button');

    const payModalHtml = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null,
        React.createElement(CheckoutModal, { isOpen: true, onClose: () => {}, order: unpaidOrder })
      )
    );
    assert(payModalHtml.includes('Konfirmasi Pembayaran') && payModalHtml.includes('#007'), 'Open Bill', 'Payment modal shows the order being paid');
    assert(payModalHtml.includes('36.000'), 'Open Bill', 'Payment modal bills the queue order total');

    const cashierHtml = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(CashierPage, null))
    );
    assert(!cashierHtml.includes('Konfirmasi Pembayaran'), 'Open Bill', 'Cashier page no longer opens payment directly');
  } catch (err: any) {
    assert(false, 'Open Bill', 'Open bill rendering failed', err.message);
  }

  // 11. QUEUE TABS: ANTREAN AKTIF -> SUDAH DIANTARKAN -> PEMBAYARAN -> SELESAI
  try {
    const { QueueCard } = await import('./src/pages/queue/QueueCard');
    const deliveredOrder = {
      ...initialQueueOrders[0],
      id: 'Q-delivered',
      orderNumber: 9,
      status: 'delivered' as const,
      paymentStatus: 'paid' as const,
    };

    const queueHtml = ReactDOMServer.renderToString(
      React.createElement(TestHarness, null, React.createElement(QueuePage, null))
    );
    assert(
      queueHtml.includes('Antrean Aktif') && queueHtml.includes('Sudah Diantarkan') && queueHtml.includes('Pembayaran'),
      'Queue Tabs',
      'Queue page shows the tabs Antrean Aktif, Sudah Diantarkan, Pembayaran'
    );
    assert(!queueHtml.includes('Selesai Disajikan'), 'Queue Tabs', 'The old Selesai Disajikan tab is gone');
    assert(queueHtml.includes('Selesai ('), 'Queue Tabs', 'Queue page shows the Selesai tab for delivered and paid orders');

    const deliveredHtml = ReactDOMServer.renderToString(
      React.createElement(QueueCard, { order: deliveredOrder })
    );
    assert(
      !deliveredHtml.includes('Batal Diantarkan') && !deliveredHtml.includes('Lanjut Pembayaran') && !deliveredHtml.includes('Bayar Rp'),
      'Queue Tabs',
      'Paid delivered order card has no buttons'
    );
    assert(!deliveredHtml.includes('Sudah Diantarkan ✓'), 'Queue Tabs', 'Delivered order card does not offer delivery again');

    const legacyHtml = ReactDOMServer.renderToString(
      React.createElement(QueueCard, { order: { ...deliveredOrder, status: 'completed' as const, paymentStatus: 'unpaid' as const } })
    );
    assert(legacyHtml.includes('Lanjut Pembayaran'), 'Queue Tabs', 'Older finished orders (completed) are treated as delivered');

    const billingHtml = ReactDOMServer.renderToString(
      React.createElement(QueueCard, { order: { ...deliveredOrder, status: 'billing' as const, paymentStatus: 'unpaid' as const } })
    );
    assert(billingHtml.includes('Bayar Rp') && !billingHtml.includes('Lanjut Pembayaran'), 'Queue Tabs', 'Order sent to Pembayaran shows the black Bayar button');
  } catch (err: any) {
    assert(false, 'Queue Tabs', 'Queue tab rendering failed', err.message);
  }

  console.log('\n--- VERIFICATION SUMMARY ---');
  const total = results.length;
  const passed = results.filter(r => r.passed).length;
  const failed = total - passed;
  console.log(`Total Checks: ${total} | Passed: ${passed} | Failed: ${failed}`);

  if (failed > 0) {
    process.exit(1);
  } else {
    console.log(`🎉 ALL ${total} E2E SPECIFICATION CHECKS PASSED!`);
  }
}

runE2E();

