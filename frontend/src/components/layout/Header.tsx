'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import {
  Bell,
  Settings,
  LogOut,
  User,
  Radio,
} from 'lucide-react';
import { useWebSocketStore, useAlertStore } from '@/store';

export function Header() {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const isConnected = useWebSocketStore((state) => state.isConnected);
  const reconnecting = useWebSocketStore((state) => state.isReconnecting || state.reconnecting);
  const alerts = useAlertStore((state) => state.alerts);
  const [showNotifications, setShowNotifications] = useState(false);

  const unreadCount = alerts.length;

  return (
    <header className="fixed top-0 right-0 left-0 md:left-64 h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6 z-30">
      {/* Left side - Title */}
      <div className="flex items-center gap-4">
        <h1 className="text-xl font-bold text-slate-100 hidden sm:block">
          Trading Dashboard
        </h1>
      </div>

      {/* Right side - Status & Actions */}
      <div className="flex items-center gap-6">
        {/* Connection Status */}
        <div className="flex items-center gap-2">
          <Radio
            className={cn(
              'w-4 h-4',
              isConnected && !reconnecting ? 'text-emerald-400' : 'text-amber-400'
            )}
            fill="currentColor"
          />
          <span className="text-xs text-slate-400">
            {isConnected && !reconnecting
              ? 'Connected'
              : reconnecting
                ? 'Reconnecting...'
                : 'Disconnected'}
          </span>
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 text-slate-400 hover:text-slate-300 transition-colors"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          {showNotifications && (
            <div className="absolute top-full right-0 mt-2 w-80 bg-slate-800 border border-slate-700 rounded-lg shadow-lg z-50 max-h-96 overflow-y-auto">
              {alerts.length === 0 ? (
                <div className="p-4 text-center text-slate-400 text-sm">No notifications</div>
              ) : (
                <div className="divide-y divide-slate-700">
                  {alerts.slice(0, 10).map((alert) => (
                    <div
                      key={alert.id}
                      className={cn(
                        'p-4 text-sm',
                        alert.type === 'error' && 'bg-red-500/10 text-red-400',
                        alert.type === 'warning' && 'bg-amber-500/10 text-amber-400',
                        alert.type === 'success' && 'bg-emerald-500/10 text-emerald-400',
                        alert.type === 'info' && 'bg-blue-500/10 text-blue-400'
                      )}
                    >
                      {alert.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Menu */}
        <div className="relative">
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-slate-400 hover:text-slate-300 hover:bg-slate-800 transition-colors"
          >
            <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-emerald-500 rounded-full flex items-center justify-center text-white font-bold text-sm">
              U
            </div>
            <span className="text-sm hidden sm:inline">User</span>
          </button>

          {/* User Menu Dropdown */}
          {showUserMenu && (
            <div className="absolute top-full right-0 mt-2 w-48 bg-slate-800 border border-slate-700 rounded-lg shadow-lg z-50">
              <div className="p-4 border-b border-slate-700 flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-emerald-500 rounded-full flex items-center justify-center text-white font-bold">
                  U
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-100">User Account</p>
                  <p className="text-xs text-slate-400">user@example.com</p>
                </div>
              </div>

              <div className="p-2 space-y-1">
                <button className="w-full flex items-center gap-3 px-4 py-2 text-sm text-slate-300 hover:text-slate-100 hover:bg-slate-700 rounded transition-colors">
                  <User className="w-4 h-4" />
                  Profile
                </button>
                <button className="w-full flex items-center gap-3 px-4 py-2 text-sm text-slate-300 hover:text-slate-100 hover:bg-slate-700 rounded transition-colors">
                  <Settings className="w-4 h-4" />
                  Settings
                </button>
              </div>

              <div className="p-2 border-t border-slate-700">
                <button className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded transition-colors">
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
