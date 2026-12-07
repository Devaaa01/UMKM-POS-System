import React, { useState } from 'react';
import { MenuGrid } from './MenuGrid';
import { CartSidebar } from './CartSidebar';
import { CartDrawer } from './CartDrawer';
import { MenuSuggestions, useMenuSuggestions } from './MenuSuggestions';
import { usePos } from '../../context/PosContext';

export const CashierPage: React.FC = () => {
  const { placeOrder } = usePos();
  // Fetched once here and shown in both the sidebar and the drawer
  const suggestionData = useMenuSuggestions();
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // "Proses Pesanan" sends the order to the kitchen queue first (unpaid).
  // Payment happens later from the Antrean page.
  const handleProcessOrder = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    const order = await placeOrder();
    setIsProcessing(false);
    if (order) {
      setIsCartDrawerOpen(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row items-start gap-4 pb-24 md:pb-6">
      {/* Main Menu Catalog Section */}
      <div className="w-full lg:flex-1">
        <MenuGrid />
      </div>

      {/* Persistent Desktop Cart Sidebar (>= lg) */}
      <div className="hidden lg:flex">
        <CartSidebar
          onProcessOrder={handleProcessOrder}
          isProcessing={isProcessing}
          suggestions={<MenuSuggestions data={suggestionData} />}
        />
      </div>

      {/* Mobile Floating Cart & BottomSheet Drawer (< lg) */}
      <CartDrawer
        isOpen={isCartDrawerOpen}
        onOpen={() => setIsCartDrawerOpen(true)}
        onClose={() => setIsCartDrawerOpen(false)}
        onProcessOrder={handleProcessOrder}
        isProcessing={isProcessing}
        suggestions={<MenuSuggestions data={suggestionData} />}
      />
    </div>
  );
};
