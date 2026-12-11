import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  FlaskConical,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSecurityData } from '../context/SecurityDataContext';
import { RiskBadge } from './StatusBadge';

export type NavPageId =
  | 'overview'
  | 'monitoring'
  | 'threats'
  | 'ai-detection'
  | 'logs'
  | 'analytics'
  | 'demo'
  | 'settings'
  | 'about';

export const NAV_ITEMS: Array<{
  id: NavPageId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'monitoring', label: 'API Monitoring', icon: Activity },
  { id: 'threats', label: 'Threat Intelligence', icon: ShieldAlert },
  { id: 'ai-detection', label: 'AI Detection', icon: Cpu },
  { id: 'logs', label: 'Security Logs', icon: FileText },
  { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { id: 'demo', label: 'Demo Center', icon: FlaskConical },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'about', label: 'About Project', icon: Info },
];

interface LayoutProps {
  activePage: NavPageId;
  onNavigate: (page: NavPageId) => void;
  globalSearch: string;
  onGlobalSearchChange: (val: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activePage,
  onNavigate,
  globalSearch,
  onGlobalSearchChange,
  theme,
  onToggleTheme,
  children,
}) => {
  const { profile, isAdmin, logout } = useAuth();
  const { recentIncidents, summary, loading, refreshAll, mlStatus } = useSecurityData();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const activeAlertsCount = summary?.activeAlerts ?? 0;
  const activeItem = NAV_ITEMS.find((n) => n.id === activePage) || NAV_ITEMS[0];

  const handleNavClick = (id: NavPageId) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim() && activePage === 'overview') {
      onNavigate('monitoring');
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-[#F8FAFC]">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen flex flex-col bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800/80 transition-[width,transform] duration-200 ${
          collapsed ? 'lg:w-[72px]' : 'lg:w-[252px]'
        } ${mobileOpen ? 'translate-x-0 w-[252px]' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Row */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#6366F1] flex items-center justify-center text-white shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            {!collapsed && (
              <span className="text-base font-bold tracking-tight truncate">
                AegisAPI
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#6366F1] text-white'
                    : 'text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && (
                  <span className="truncate whitespace-nowrap flex-1 text-left">
                    {item.label}
                  </span>
                )}
                {!collapsed && item.id === 'threats' && activeAlertsCount > 0 && (
                  <span
                    className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-red-500/15 text-red-600 dark:text-[#EF4444]'
                    }`}
                  >
                    {activeAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: ML Service Connectivity Summary */}
        {!collapsed && (
          <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 text-xs">
            <div className="p-3 rounded-lg bg-slate-100 dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  ML Microservice
                </span>
                <span
                  className={`font-mono text-[11px] font-medium ${
                    mlStatus?.online
                      ? 'text-emerald-600 dark:text-[#22C55E]'
                      : 'text-amber-600 dark:text-[#F59E0B]'
                  }`}
                >
                  {mlStatus?.online ? 'ONLINE' : 'OFFLINE'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate">
                {mlStatus?.online ? 'IsolationForest Ready' : 'Fallback Rules Active'}
              </p>
            </div>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-white/90 dark:bg-[#111827]/90 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                {activeItem.label}
              </h1>
            </div>
          </div>

          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="hidden md:flex flex-1 max-w-md">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => onGlobalSearchChange(e.target.value)}
                placeholder="Search endpoints, threat IDs, or logs..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg text-sm bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
              />
            </div>
          </form>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Live Monitoring Indicator & Manual Refresh */}
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-[#22C55E] border border-emerald-500/20 hover:bg-emerald-500/15 transition-colors cursor-pointer"
              title="Refresh live security telemetry"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="whitespace-nowrap">Live Monitoring</span>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Toggle light or dark theme"
              title={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((p) => !p);
                  setProfileMenuOpen(false);
                }}
                className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Open security notifications"
              >
                <Bell className="w-4 h-4" />
                {activeAlertsCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-mono tabular-nums flex items-center justify-center">
                    {activeAlertsCount > 9 ? '9+' : activeAlertsCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-sm font-semibold">Security Notifications</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotificationsOpen(false);
                        onNavigate('threats');
                      }}
                      className="text-xs text-[#6366F1] hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
                    {recentIncidents.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500 dark:text-[#94A3B8]">
                        No active security incidents recorded.
                      </p>
                    ) : (
                      recentIncidents.slice(0, 5).map((inc) => (
                        <button
                          key={inc.alertId}
                          type="button"
                          onClick={() => {
                            setNotificationsOpen(false);
                            onNavigate('threats');
                          }}
                          className="w-full text-left p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold truncate">
                              {inc.category.replace(/_/g, ' ')}
                            </span>
                            <RiskBadge level={inc.riskLevel} score={inc.riskScore} />
                          </div>
                          <p className="text-xs text-slate-600 dark:text-[#94A3B8] line-clamp-2">
                            {inc.endpoint} · {inc.reason}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((p) => !p);
                  setNotificationsOpen(false);
                }}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {profile?.photoURL ? (
                  <img
                    src={profile.photoURL}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#6366F1]/15 text-[#6366F1] flex items-center justify-center">
                    <User className="w-4 h-4" />
                  </div>
                )}
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-medium leading-none truncate max-w-[120px]">
                    {profile?.displayName || 'Analyst'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] leading-tight mt-0.5">
                    {isAdmin ? 'Admin' : 'Standard User'}
                  </p>
                </div>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 p-2 space-y-1">
                  <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-semibold truncate">{profile?.displayName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate">
                      {profile?.email}
                    </p>
                    <p className="text-[11px] font-medium text-[#6366F1] mt-1">
                      Role: {isAdmin ? 'Administrator (RBAC)' : 'Standard Analyst'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onNavigate('settings');
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    Platform Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void logout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-red-600 dark:text-[#EF4444] hover:bg-red-500/10"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
