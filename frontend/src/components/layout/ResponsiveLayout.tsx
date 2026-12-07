import React from 'react';
import { Header } from './Header';
import { BottomNav } from './BottomNav';
import { MobileManageFab } from './MobileManageFab';
import { ToastNotification } from '../ui/ToastNotification';
import { SyncStatus } from './SyncStatus';
import { DatabaseWarning } from './DatabaseWarning';

export interface ResponsiveLayoutProps {
  children: React.ReactNode;
}

export const ResponsiveLayout: React.FC<ResponsiveLayoutProps> = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink antialiased">
      <Header />
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 flex-1 py-4 sm:py-6 flex flex-col">
        <DatabaseWarning />
        <SyncStatus />
        {children}
      </main>
      <BottomNav />
      <MobileManageFab />
      <ToastNotification />
    </div>
  );
};
