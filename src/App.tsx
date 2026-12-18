import React from 'react';
import { AdminPanel } from './components/AdminPanel';
import { ArtistDashboard } from './components/ArtistDashboard';
import { AuthModal } from './components/AuthModal';
import { CheckoutModal } from './components/CheckoutModal';
import { LandingPage } from './components/LandingPage';
import { SmartLinkPage } from './components/SmartLinkPage';
import { SupportHubModal } from './components/SupportHubModal';
import { ToastContainer } from './components/ToastContainer';
import { TopNav } from './components/TopNav';
import { StoreProvider, useStore } from './context/StoreContext';

const AppShell: React.FC = () => {
  const { activeView, smartLinkSlug } = useStore();

  if (smartLinkSlug) {
    return (
      <div className="min-h-screen bg-[#121418] text-[#F8FAFC]">
        <SmartLinkPage slug={smartLinkSlug} />
        <SupportHubModal />
        <ToastContainer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#121418] text-[#F8FAFC] flex flex-col">
      <TopNav />
      <div className="flex-1">
        {activeView === 'landing' && <LandingPage />}
        {activeView === 'artist' && <ArtistDashboard />}
        {activeView === 'admin' && <AdminPanel />}
      </div>
      <AuthModal />
      <CheckoutModal />
      <SupportHubModal />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
