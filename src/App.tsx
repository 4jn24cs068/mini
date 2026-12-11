import React, { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout, type NavPageId } from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SecurityDataProvider } from './context/SecurityDataContext';
import { ToastProvider } from './context/ToastContext';
import { AboutProjectPage } from './pages/AboutProjectPage';
import { AiDetectionPage } from './pages/AiDetectionPage';
import { AnalyticsReportsPage } from './pages/AnalyticsReportsPage';
import { ApiMonitoringPage } from './pages/ApiMonitoringPage';
import { DemoCenterPage } from './pages/DemoCenterPage';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { SecurityLogsPage } from './pages/SecurityLogsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ThreatIntelligencePage } from './pages/ThreatIntelligencePage';

const AuthenticatedApp: React.FC = () => {
  const { firebaseUser, loading } = useAuth();
  const [activePage, setActivePage] = useState<NavPageId>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex items-center justify-center">
        <div className="space-y-2 text-center">
          <div className="w-8 h-8 border-2 border-[#6366F1] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[#94A3B8]">Verifying Firebase session...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginPage />;
  }

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return <OverviewPage onNavigate={setActivePage} />;
      case 'monitoring':
        return <ApiMonitoringPage globalSearch={globalSearch} />;
      case 'threats':
        return <ThreatIntelligencePage globalSearch={globalSearch} />;
      case 'ai-detection':
        return <AiDetectionPage />;
      case 'logs':
        return <SecurityLogsPage globalSearch={globalSearch} />;
      case 'analytics':
        return <AnalyticsReportsPage />;
      case 'demo':
        return <DemoCenterPage />;
      case 'settings':
        return <SettingsPage />;
      case 'about':
        return <AboutProjectPage />;
      default:
        return <OverviewPage onNavigate={setActivePage} />;
    }
  };

  return (
    <SecurityDataProvider>
      <Layout
        activePage={activePage}
        onNavigate={setActivePage}
        globalSearch={globalSearch}
        onGlobalSearchChange={setGlobalSearch}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      >
        {renderPage()}
      </Layout>
    </SecurityDataProvider>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AuthenticatedApp />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
