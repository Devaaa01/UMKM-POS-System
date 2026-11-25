import React from 'react';
import { usePos } from '../../context/PosContext';

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, activeQueueCount } = usePos();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface border-t border-border px-2 py-1 flex items-center justify-around">
      <button
        type="button"
        onClick={() => setActiveTab('dashboard')}
        className={`mobile-nav-tab btn-touch flex flex-col items-center justify-center flex-1 py-1 ${
          activeTab === 'dashboard' ? 'text-accent' : 'text-ink-tertiary'
        }`}
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect width="7" height="9" x="3" y="3" rx="1" />
          <rect width="7" height="5" x="14" y="3" rx="1" />
          <rect width="7" height="9" x="14" y="12" rx="1" />
          <rect width="7" height="5" x="3" y="16" rx="1" />
        </svg>
        <span className={`text-[10px] ${activeTab === 'dashboard' ? 'font-semibold' : 'font-medium'} mt-0.5`}>
          Home
        </span>
      </button>

      <button
        type="button"
        onClick={() => setActiveTab('cashier')}
        className={`mobile-nav-tab btn-touch flex flex-col items-center justify-center flex-1 py-1 ${
          activeTab === 'cashier' ? 'text-accent' : 'text-ink-tertiary'
        }`}
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 10a4 4 0 0 1-8 0M3.103 6.034h17.794" />
          <path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z" />
        </svg>
        <span className={`text-[10px] ${activeTab === 'cashier' ? 'font-semibold' : 'font-medium'} mt-0.5`}>
          Kasir
        </span>
      </button>

      <button
        type="button"
        onClick={() => setActiveTab('queue')}
        className={`mobile-nav-tab btn-touch flex flex-col items-center justify-center flex-1 py-1 ${
          activeTab === 'queue' ? 'text-accent' : 'text-ink-tertiary'
        }`}
      >
        <div className="relative">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="M7 8h10M7 12h10M7 16h6" />
          </svg>
          <span className="absolute -top-1 -right-2 font-mono text-[9px] bg-accent text-white px-1 rounded-full font-bold">
            {activeQueueCount}
          </span>
        </div>
        <span className={`text-[10px] ${activeTab === 'queue' ? 'font-semibold' : 'font-medium'} mt-0.5`}>
          Antrean
        </span>
      </button>

      <button
        type="button"
        onClick={() => setActiveTab('manage')}
        className={`mobile-nav-tab btn-touch flex flex-col items-center justify-center flex-1 py-1 ${
          activeTab === 'manage' ? 'text-accent' : 'text-ink-tertiary'
        }`}
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20m14-7V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7" />
        </svg>
        <span className={`text-[10px] ${activeTab === 'manage' ? 'font-semibold' : 'font-medium'} mt-0.5`}>
          Kelola
        </span>
      </button>

      <button
        type="button"
        onClick={() => setActiveTab('reports')}
        className={`mobile-nav-tab btn-touch flex flex-col items-center justify-center flex-1 py-1 ${
          activeTab === 'reports' ? 'text-accent' : 'text-ink-tertiary'
        }`}
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 3v18h18m-3-4V9m-5 8V5M8 17v-3" />
        </svg>
        <span className={`text-[10px] ${activeTab === 'reports' ? 'font-semibold' : 'font-medium'} mt-0.5`}>
          Rekap
        </span>
      </button>
    </nav>
  );
};
