import React, { useState, useRef, useEffect } from 'react';
import { LogOut, User } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { useAuth } from '../../context/AuthContext';
import { ConfirmModal } from '../ui/ConfirmModal';
import { BrandLogo } from '../ui/BrandLogo';
import { ActiveTab } from '../../types';

interface NavItem {
  id: ActiveTab;
  label: string;
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'cashier', label: 'Kasir POS' },
  { id: 'queue', label: 'Antrean' },
  { id: 'manage', label: 'Kelola' },
  { id: 'reports', label: 'Rekap Penjualan' },
];

export const Header: React.FC = () => {
  const { activeTab, setActiveTab, activeQueueCount } = usePos();
  const { user, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [profileOpen]);

  return (
    <>
      <header className="sticky top-0 z-40 bg-surface border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={28} rounded="rounded-lg" />
            <span className="text-sm font-bold tracking-tight text-ink">Ayam Cabe Ijo Semesta</span>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const isQueue = item.id === 'queue';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`desktop-nav-tab btn-touch px-3 py-1.5 rounded-md text-xs ${
                    isActive
                      ? 'font-semibold text-accent-text bg-accent-soft'
                      : 'font-medium text-ink-secondary hover:text-ink'
                  }${isQueue ? ' flex items-center' : ''}`}
                >
                  <span>{item.label}</span>
                  {isQueue && (
                    <span className="font-mono text-[10px] bg-accent text-white px-1.5 py-0.2 rounded-full font-bold ml-1.5">
                      {activeQueueCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                className="flex items-center gap-2 text-xs font-medium text-ink px-3 py-1.5 rounded-lg border border-border bg-subtle hover:bg-border/50 transition cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-accent" />
                <span>Owner</span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-52 bg-surface border border-border rounded-xl shadow-lg p-2.5 z-50">
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <div className="w-7 h-7 rounded-lg bg-accent-soft text-accent flex items-center justify-center flex-shrink-0">
                      <User className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink truncate">
                        {user?.name || 'Owner Semesta'}
                      </p>
                      <p className="text-[11px] text-ink-tertiary truncate">
                        @{user?.username || 'owner'}
                      </p>
                    </div>
                  </div>

                  <div className="px-2 pb-1.5">
                    <span className="inline-block text-[10px] font-semibold text-accent-text bg-accent-soft px-2 py-0.5 rounded-md">
                      Owner (Pengelola Toko)
                    </span>
                  </div>

                  <div className="border-t border-border my-1" />

                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setLogoutConfirmOpen(true);
                    }}
                    className="btn-touch w-full py-1.5 px-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Keluar</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <ConfirmModal
        isOpen={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={logout}
        title="Keluar dari Sistem Kasir?"
        message="Apakah Anda yakin ingin keluar? Anda harus login kembali untuk mengakses sistem kasir."
        confirmLabel="Keluar"
        cancelLabel="Batal"
        variant="danger"
      />
    </>
  );
};
