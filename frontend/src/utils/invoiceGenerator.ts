import { Transaction } from '../types';
import { orderTypeLabel, paymentCode, paymentLabel, receiptTypeLabel } from './channels';

export const formatTxDate = (timestamp: string): string => {
  const d = new Date(
    timestamp.includes('/')
      ? timestamp.replace(/(\d{2})\/(\d{2})\/(\d{4})/, '$3-$2-$1')
      : timestamp
  );
  if (isNaN(d.getTime())) return timestamp;
  return `${d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })} ${d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })} WIB`;
};

/**
 * Format plain text receipt optimized for WhatsApp messages
 */
export const formatWhatsAppReceipt = (tx: Transaction): string => {
  const typeLabel = receiptTypeLabel(tx.orderType);
  const payLabel = paymentLabel(tx.paymentMethod).toUpperCase();
  const formattedDate = formatTxDate(tx.timestamp);
  const orderNum = tx.orderNumber ? `#${String(tx.orderNumber).padStart(3, '0')}` : tx.id;

  const itemLines = (tx.items || []).map((item) => {
    const unitPrice = (item.product?.price ?? 0).toLocaleString('id-ID');
    const subtotal = ((item.product?.price ?? 0) * item.quantity).toLocaleString('id-ID');
    const noteText = item.note ? `\n   _(Catatan: ${item.note})_` : '';
    return `▪ *${item.product?.name ?? 'Menu'}*\n   ${item.quantity}x @ Rp ${unitPrice} = *Rp ${subtotal}*${noteText}`;
  });

  const cashLines =
    tx.paymentMethod === 'cash' && tx.cashReceived !== undefined
      ? `\n*Uang Tunai* : Rp ${(tx.cashReceived ?? 0).toLocaleString('id-ID')}\n*Kembalian*   : Rp ${(tx.change ?? 0).toLocaleString('id-ID')}`
      : '';

  const noteLine = tx.customerNote ? `\n*Catatan Pesanan*:\n_${tx.customerNote}_\n` : '';

  return (
`*AYAM CABE IJO SEMESTA*
_Invoice Pembelian_
Jl. Raya Semesta No. 12 • Telp/WA: 0856-9529-9275
================================
*No. Pesanan* : ${orderNum}
*Waktu*       : ${formattedDate}
*Tipe*        : ${typeLabel}
*Metode Bayar*: ${payLabel}
================================
*DETAIL PESANAN:*
${itemLines.join('\n\n')}
================================
*TOTAL TAGIHAN : Rp ${(tx.total ?? 0).toLocaleString('id-ID')}*${cashLines}${noteLine}
================================
_Terima kasih atas kunjungan Anda!_ 🙏✨`
  );
};

/**
 * Generate WhatsApp share URL (wa.me)
 * Accepts phone number formatted e.g. 08123456789 or 628123456789
 */
export const getWhatsAppShareUrl = (tx: Transaction, phoneNumber?: string): string => {
  const text = formatWhatsAppReceipt(tx);
  const encodedText = encodeURIComponent(text);

  if (phoneNumber && phoneNumber.trim()) {
    let cleanPhone = phoneNumber.replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = '62' + cleanPhone.slice(1);
    } else if (!cleanPhone.startsWith('62')) {
      cleanPhone = '62' + cleanPhone;
    }
    return `https://wa.me/${cleanPhone}?text=${encodedText}`;
  }

  // Opens WhatsApp contact selector if no specific phone number provided
  return `https://api.whatsapp.com/send?text=${encodedText}`;
};

/**
 * Generate and download high-resolution PNG receipt image using HTML5 Canvas
 */
export const downloadReceiptAsImage = (tx: Transaction): void => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const width = 460;
  const scale = 2; // High-DPI crisp export
  const padding = 28;
  const contentWidth = width - padding * 2;

  // Measure dynamic height
  const itemsCount = tx.items?.length || 0;
  let dynamicHeight = 310 + itemsCount * 44;
  if (tx.customerNote) dynamicHeight += 35;
  if (tx.paymentMethod === 'cash') dynamicHeight += 35;

  canvas.width = width * scale;
  canvas.height = dynamicHeight * scale;
  ctx.scale(scale, scale);

  // Background Paper
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, dynamicHeight);

  // Outer border & subtle shadow effect
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1, 1, width - 2, dynamicHeight - 2);

  let y = padding + 10;

  // Header Logo & Brand
  ctx.fillStyle = '#14532D'; // Brand green
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AYAM CABE IJO SEMESTA', width / 2, y);

  y += 20;
  ctx.fillStyle = '#374151';
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Invoice Pembelian', width / 2, y);

  y += 18;
  ctx.fillStyle = '#6B7280';
  ctx.font = '11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Jl. Raya Semesta No. 12 • Telp/WA: 0856-9529-9275', width / 2, y);

  y += 18;
  // Dashed separator line
  const drawDashedLine = (currY: number) => {
    ctx.strokeStyle = '#D1D5DB';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padding, currY);
    ctx.lineTo(width - padding, currY);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  drawDashedLine(y);
  y += 18;

  // Order Metadata
  const orderNum = tx.orderNumber ? `#${String(tx.orderNumber).padStart(3, '0')}` : tx.id;
  const formattedDate = formatTxDate(tx.timestamp);
  const typeLabel = tx.orderType === 'dine_in' ? 'Makan di Tempat' : orderTypeLabel(tx.orderType);

  ctx.textAlign = 'left';
  ctx.font = '11px "JetBrains Mono", monospace';
  ctx.fillStyle = '#374151';
  ctx.fillText(`No. Nota : ${orderNum}`, padding, y);
  ctx.textAlign = 'right';
  ctx.fillText(formattedDate, width - padding, y);

  y += 16;
  ctx.textAlign = 'left';
  ctx.fillText(`Tipe     : ${typeLabel}`, padding, y);
  ctx.textAlign = 'right';
  ctx.fillText(`Metode : ${paymentCode(tx.paymentMethod)}`, width - padding, y);

  y += 16;
  drawDashedLine(y);
  y += 18;

  // Items Header
  ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'left';
  ctx.fillText('ITEM PESANAN', padding, y);
  ctx.textAlign = 'right';
  ctx.fillText('SUBTOTAL', width - padding, y);

  y += 14;

  // Item rows
  (tx.items || []).forEach((item) => {
    const unitPrice = (item.product?.price ?? 0).toLocaleString('id-ID');
    const subtotal = ((item.product?.price ?? 0) * item.quantity).toLocaleString('id-ID');

    ctx.textAlign = 'left';
    ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#111827';
    ctx.fillText(item.product?.name ?? 'Menu', padding, y);

    y += 15;
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#6B7280';
    ctx.fillText(`${item.quantity}x @ Rp ${unitPrice}`, padding, y);

    ctx.textAlign = 'right';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.fillStyle = '#111827';
    ctx.fillText(`Rp ${subtotal}`, width - padding, y);

    if (item.note) {
      y += 13;
      ctx.textAlign = 'left';
      ctx.font = 'italic 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#9CA3AF';
      ctx.fillText(`* Catatan: ${item.note}`, padding, y);
    }

    y += 18;
  });

  drawDashedLine(y);
  y += 20;

  // Summary block
  ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'left';
  ctx.fillText('TOTAL TAGIHAN', padding, y);
  ctx.textAlign = 'right';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.fillStyle = '#14532D';
  ctx.fillText(`Rp ${(tx.total ?? 0).toLocaleString('id-ID')}`, width - padding, y);

  if (tx.paymentMethod === 'cash' && tx.cashReceived !== undefined) {
    y += 18;
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#4B5563';
    ctx.textAlign = 'left';
    ctx.fillText('Uang Tunai Diterima', padding, y);
    ctx.textAlign = 'right';
    ctx.fillText(`Rp ${(tx.cashReceived ?? 0).toLocaleString('id-ID')}`, width - padding, y);

    y += 16;
    ctx.fillText('Kembalian', padding, y);
    ctx.textAlign = 'right';
    ctx.fillText(`Rp ${(tx.change ?? 0).toLocaleString('id-ID')}`, width - padding, y);
  }

  if (tx.customerNote) {
    y += 18;
    ctx.textAlign = 'left';
    ctx.font = 'italic 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#4B5563';
    ctx.fillText(`Catatan Pesanan: "${tx.customerNote}"`, padding, y);
  }

  y += 24;

  // Footer Message
  ctx.fillStyle = '#6B7280';
  ctx.font = '11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Terima kasih atas kunjungan Anda!', width / 2, y);

  y += 15;
  ctx.font = '10px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#9CA3AF';
  ctx.fillText('Simpan nota digital ini sebagai bukti pembayaran sah.', width / 2, y);

  // Trigger download
  const link = document.createElement('a');
  link.download = `nota-semesta-${orderNum.replace('#', '')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
};

/**
 * Trigger print dialog with clean receipt layout
 */
export const printReceipt = (tx: Transaction): void => {
  const printWindow = window.open('', '_blank', 'width=450,height=650');
  if (!printWindow) {
    window.print();
    return;
  }

  const typeLabel = tx.orderType === 'dine_in' ? 'Makan di Tempat' : orderTypeLabel(tx.orderType);
  const formattedDate = formatTxDate(tx.timestamp);
  const orderNum = tx.orderNumber ? `#${String(tx.orderNumber).padStart(3, '0')}` : tx.id;

  const itemsHtml = (tx.items || [])
    .map((item) => {
      const unitPrice = (item.product?.price ?? 0).toLocaleString('id-ID');
      const subtotal = ((item.product?.price ?? 0) * item.quantity).toLocaleString('id-ID');
      return `
        <div style="margin-bottom: 6px;">
          <div style="display: flex; justify-content: space-between; font-weight: bold;">
            <span>${item.product?.name ?? 'Menu'}</span>
            <span>Rp ${subtotal}</span>
          </div>
          <div style="font-size: 11px; color: #666;">
            ${item.quantity}x @ Rp ${unitPrice}
            ${item.note ? `<span style="font-style: italic;">(${item.note})</span>` : ''}
          </div>
        </div>
      `;
    })
    .join('');

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Nota #${orderNum} - Ayam Cabe Ijo Semesta</title>
        <style>
          body {
            font-family: 'Courier New', Courier, monospace;
            width: 320px;
            margin: 0 auto;
            padding: 16px;
            color: #111;
            font-size: 12px;
            line-height: 1.4;
          }
          .text-center { text-align: center; }
          .bold { font-weight: bold; }
          .dashed { border-top: 1px dashed #777; margin: 10px 0; }
          .row { display: flex; justify-content: space-between; margin-bottom: 3px; }
          @media print {
            body { width: 100%; padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="text-center">
          <div style="font-size: 16px; font-weight: bold;">AYAM CABE IJO SEMESTA</div>
          <div style="font-size: 11px; font-weight: 600; color: #444; margin-top: 2px;">Invoice Pembelian</div>
          <div style="font-size: 10px; color: #555; margin-top: 2px;">Jl. Raya Semesta No. 12 • Telp/WA: 0856-9529-9275</div>
        </div>
        <div class="dashed"></div>
        <div class="row">
          <span>No. Nota: ${orderNum}</span>
          <span>${typeLabel}</span>
        </div>
        <div class="row">
          <span>${formattedDate}</span>
          <span>${paymentCode(tx.paymentMethod)}</span>
        </div>
        <div class="dashed"></div>
        ${itemsHtml}
        <div class="dashed"></div>
        <div class="row bold" style="font-size: 14px;">
          <span>TOTAL</span>
          <span>Rp ${(tx.total ?? 0).toLocaleString('id-ID')}</span>
        </div>
        ${
          tx.paymentMethod === 'cash' && tx.cashReceived !== undefined
            ? `
          <div class="row" style="font-size: 11px; margin-top: 4px;">
            <span>Tunai</span>
            <span>Rp ${(tx.cashReceived ?? 0).toLocaleString('id-ID')}</span>
          </div>
          <div class="row" style="font-size: 11px;">
            <span>Kembalian</span>
            <span>Rp ${(tx.change ?? 0).toLocaleString('id-ID')}</span>
          </div>
        `
            : ''
        }
        ${
          tx.customerNote
            ? `
          <div style="font-size: 11px; font-style: italic; margin-top: 6px;">
            Catatan: "${tx.customerNote}"
          </div>
        `
            : ''
        }
        <div class="text-center" style="font-size: 11px; margin-top: 14px;">
          Terima kasih atas kunjungan Anda!
        </div>
      </body>
    </html>
  `);

  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
    printWindow.close();
  }, 250);
};
