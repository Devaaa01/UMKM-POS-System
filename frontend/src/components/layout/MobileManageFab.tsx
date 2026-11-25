import React from 'react';
import { usePos } from '../../context/PosContext';

export const MobileManageFab: React.FC = () => {
  const {
    activeTab,
    manageSubTab,
    setIsAddIngredientModalOpen,
    setIsAddMenuModalOpen,
    setEditingIngredient,
    setEditingProduct,
  } = usePos();

  const handleClick = () => {
    if (manageSubTab === 'stock') {
      setEditingIngredient(null);
      setIsAddIngredientModalOpen(true);
    } else if (manageSubTab === 'menu') {
      setEditingProduct(null);
      setIsAddMenuModalOpen(true);
    }
  };

  return (
    <div
      id="mobile-manage-fab"
      className={`${activeTab === 'manage' ? '' : 'hidden'} md:hidden fixed bottom-20 right-5 z-50`}
    >
      <button
        id="mobile-fab-btn"
        type="button"
        onClick={handleClick}
        className="btn-touch w-14 h-14 rounded-full bg-accent hover:bg-accent-hover text-white flex items-center justify-center shadow-2xl border-2 border-white active:scale-95"
        title="Tambah"
        aria-label={manageSubTab === 'stock' ? 'Tambah Bahan Baku' : 'Tambah Menu'}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12h14M12 5v14" />
        </svg>
      </button>
    </div>
  );
};
