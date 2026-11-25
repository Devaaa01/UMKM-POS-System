import React, { useState, useEffect } from 'react';
import {
  X,
  Share2,
  Download,
  Printer,
  Copy,
  Check,
  Receipt,
  MessageCircle,
} from 'lucide-react';
import { Transaction } from '../../types';
import {
  formatTxDate,
  formatWhatsAppReceipt,
  getWhatsAppShareUrl,
  downloadReceiptAsImage,
  printReceipt,
} from '../../utils/invoiceGenerator';
import { usePos } from '../../context/PosContext';

export interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: Transaction | null;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  isOpen,
  onClose,
  transaction,
}) => {
  const { showToast } = usePos();
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setCustomerPhone('');
      setCopied(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !transaction) return null;

  const orderNum = transaction.orderNumber
    ? `#${String(transaction.orderNumber).padStart(3, '0')}`
    : transaction.id.slice(-6);
  const isDineIn = transaction.orderType === 'dine_in';
  const typeLabel = isDineIn ? 'Makan di Tempat' : 'Bungkus (Takeaway)';
  const formattedDate = formatTxDate(transaction.timestamp);
  const paymentLabel = transaction.paymentMethod === 'cash' ? 'Tunai' : 'QRIS';

  const handleSendWhatsApp = () => {
    const url = getWhatsAppShareUrl(transaction, customerPhone);
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast('Membuka WhatsApp untuk mengirim nota...');
  };

  const handleCopyText = async () => {
    const text = formatWhatsAppReceipt(transaction);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      showToast('Teks nota pesanan berhasil disalin ke clipboard!');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast('Gagal menyalin teks nota.');
    }
  };

  const handleDownloadImage = () => {
    downloadReceiptAsImage(transaction);
    showToast('Mengunduh nota sebagai gambar (PNG)...');
  };

  const handlePrint = () => {
    printReceipt(transaction);
  };

  return (
    <div
      id="invoice-modal-backdrop"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-surface w-full max-w-md rounded-2xl border border-border shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Top Header */}
        <div className="bg-subtle px-5 py-3 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2 text-ink">
            <div className="w-8 h-8 rounded-lg bg-accent-soft text-accent flex items-center justify-center">
              <Receipt size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold leading-tight">Nota Transaksi {orderNum}</h3>
              <p className="text-[11px] text-ink-secondary">Berhasil disimpan & stok terpotong</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-secondary hover:text-ink p-1.5 rounded-lg hover:bg-border/40 transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 sm:p-5 max-h-[75vh] overflow-y-auto space-y-4">
          {/* Printable Receipt Paper Card */}
          <div
            id="receipt-paper"
            className="bg-white text-gray-900 rounded-xl p-4 sm:p-5 border border-dashed border-gray-300 shadow-xs font-mono text-xs space-y-3"
          >
            {/* Warung Brand Header */}
            <div className="text-center pb-2 border-b border-dashed border-gray-200 font-sans">
              <h4 className="font-extrabold text-base tracking-wide text-green-950">
                AYAM CABE IJO SEMESTA
              </h4>
              <p className="text-[11px] text-gray-600 font-medium tracking-wide mt-0.5">
                Invoice Pembelian
              </p>
              <p className="text-[10px] text-gray-500 mt-0.5">
                Jl. Raya Semesta No. 12 • Telp/WA: 0856-9529-9275
              </p>
            </div>

            {/* Order Details Header */}
            <div className="space-y-1 text-[11px] text-gray-600 border-b border-dashed border-gray-200 pb-2">
              <div className="flex justify-between">
                <span>No. Nota: <strong className="text-gray-900">{orderNum}</strong></span>
                <span>{formattedDate}</span>
              </div>
              <div className="flex justify-between">
                <span>Tipe: <strong className="text-gray-900">{typeLabel}</strong></span>
                <span>Metode: <strong className="text-gray-900">{paymentLabel}</strong></span>
              </div>
            </div>

            {/* Items List */}
            <div className="space-y-2 py-1">
              {(transaction.items || []).map((item, idx) => (
                <div key={idx} className="flex justify-between items-start text-xs">
                  <div className="pr-2">
                    <span className="font-bold font-sans text-gray-900 block">
                      {item.product?.name ?? 'Menu'}
                    </span>
                    <span className="text-[11px] text-gray-500">
                      {item.quantity}x @ Rp {(item.product?.price ?? 0).toLocaleString('id-ID')}
                    </span>
                    {item.note && (
                      <span className="text-[10px] text-gray-400 italic block mt-0.5 font-sans">
                        (Catatan: {item.note})
                      </span>
                    )}
                  </div>
                  <span className="font-bold text-gray-900 shrink-0">
                    Rp {((item.product?.price ?? 0) * item.quantity).toLocaleString('id-ID')}
                  </span>
                </div>
              ))}
            </div>

            {/* Calculations & Totals */}
            <div className="border-t border-dashed border-gray-200 pt-2 space-y-1 text-[11px]">
              <div className="flex justify-between text-xs font-bold text-gray-900 pt-1">
                <span>TOTAL TAGIHAN</span>
                <span className="text-sm text-green-900">
                  Rp {(transaction.total ?? 0).toLocaleString('id-ID')}
                </span>
              </div>

              {transaction.paymentMethod === 'cash' && transaction.cashReceived !== undefined && (
                <>
                  <div className="flex justify-between text-gray-600 pt-1">
                    <span>Tunai Diterima</span>
                    <span>Rp {(transaction.cashReceived ?? 0).toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Kembalian</span>
                    <span>Rp {(transaction.change ?? 0).toLocaleString('id-ID')}</span>
                  </div>
                </>
              )}

              {transaction.customerNote && (
                <div className="pt-2 text-[10px] text-gray-500 font-sans italic border-t border-dotted border-gray-200">
                  Catatan: &ldquo;{transaction.customerNote}&rdquo;
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="text-center pt-2 border-t border-dashed border-gray-200 text-[10px] text-gray-400 font-sans">
              Terima kasih atas kunjungan Anda!
            </div>
          </div>

          {/* WhatsApp Sharing Controls */}
          <div className="bg-subtle p-3.5 rounded-xl border border-border space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <MessageCircle size={15} className="text-green-600" />
              <span>Kirim Nota ke WhatsApp</span>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="wa-phone-input" className="text-[11px] text-ink-secondary block">
                Nomor WhatsApp Pelanggan (opsional):
              </label>
              <div className="flex gap-2">
                <input
                  id="wa-phone-input"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Contoh: 08123456789"
                  className="flex-1 bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-ink placeholder:text-ink-tertiary focus:outline-hidden focus:border-accent font-mono"
                />
                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="bg-green-600 hover:bg-green-700 text-white font-semibold text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-xs"
                >
                  <Share2 size={13} />
                  <span>Kirim WA</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyText}
              className="w-full text-center text-[11px] text-ink-secondary hover:text-ink py-1 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? <Check size={12} className="text-green-600" /> : <Copy size={12} />}
              <span>{copied ? 'Teks Nota Berhasil Disalin!' : 'Salin Teks Nota WhatsApp'}</span>
            </button>
          </div>

          {/* Download & Print Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadImage}
              className="btn-touch w-full py-2.5 px-3 rounded-xl border border-border bg-surface hover:bg-subtle text-ink font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download size={14} className="text-accent" />
              <span>Unduh Gambar</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="btn-touch w-full py-2.5 px-3 rounded-xl border border-border bg-surface hover:bg-subtle text-ink font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Printer size={14} className="text-ink-secondary" />
              <span>Cetak Nota</span>
            </button>
          </div>
        </div>

        {/* Modal Bottom Action */}
        <div className="bg-subtle px-5 py-3 border-t border-border flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2 rounded-xl bg-ink text-surface font-semibold text-xs hover:bg-ink-secondary transition-colors cursor-pointer"
          >
            Selesai / Pesanan Baru
          </button>
        </div>
      </div>
    </div>
  );
};
