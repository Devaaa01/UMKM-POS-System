import React, { useState } from 'react';
import { MenuGrid } from './MenuGrid';
import { CartSidebar } from './CartSidebar';
import { CartDrawer } from './CartDrawer';
import { CheckoutModal } from './CheckoutModal';
import { InvoiceModal } from '../../components/invoice/InvoiceModal';
import { Transaction } from '../../types';

export const CashierPage: React.FC = () => {
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState<boolean>(false);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState<boolean>(false);
  const [completedTx, setCompletedTx] = useState<Transaction | null>(null);

  return (
    <div className="flex flex-col lg:flex-row items-start gap-4 pb-24 md:pb-6">
      {/* Main Menu Catalog Section */}
      <div className="w-full lg:flex-1">
        <MenuGrid />
      </div>

      {/* Persistent Desktop Cart Sidebar (>= lg) */}
      <div className="hidden lg:flex">
        <CartSidebar onOpenCheckout={() => setIsCheckoutModalOpen(true)} />
      </div>

      {/* Mobile Floating Cart & BottomSheet Drawer (< lg) */}
      <CartDrawer
        isOpen={isCartDrawerOpen}
        onOpen={() => setIsCartDrawerOpen(true)}
        onClose={() => setIsCartDrawerOpen(false)}
        onOpenCheckout={() => setIsCheckoutModalOpen(true)}
      />

      {/* Payment & Checkout Modal */}
      <CheckoutModal
        isOpen={isCheckoutModalOpen}
        onClose={() => setIsCheckoutModalOpen(false)}
        onSuccess={(tx) => {
          setIsCheckoutModalOpen(false);
          setIsCartDrawerOpen(false);
          setCompletedTx(tx);
        }}
      />

      {/* Post-order Invoice & WhatsApp Sharing Modal */}
      <InvoiceModal
        isOpen={completedTx !== null}
        onClose={() => setCompletedTx(null)}
        transaction={completedTx}
      />
    </div>
  );
};
