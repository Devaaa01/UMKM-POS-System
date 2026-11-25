import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PosProvider, usePos } from './context/PosContext';
import { ResponsiveLayout } from './components/layout';
import { LoginPage } from './pages/auth/LoginPage';
import { CashierPage } from './pages/cashier/CashierPage';
import { QueuePage } from './pages/queue/QueuePage';
import { ManagePage } from './pages/manage/ManagePage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { ReportsPage } from './pages/reports/ReportsPage';

function PosApp() {
  const { isAuthenticated } = useAuth();
  const { activeTab } = usePos();

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage />;
      case 'cashier':
        return <CashierPage />;
      case 'queue':
        return <QueuePage />;
      case 'manage':
        return <ManagePage />;
      case 'reports':
        return <ReportsPage />;
      default:
        return null;
    }
  };

  return <ResponsiveLayout>{renderContent()}</ResponsiveLayout>;
}

export default function App() {
  return (
    <AuthProvider>
      <PosProvider>
        <PosApp />
      </PosProvider>
    </AuthProvider>
  );
}
