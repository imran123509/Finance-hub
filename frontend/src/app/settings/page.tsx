'use client';

import { useState } from 'react';
import { Save, AlertCircle, CheckCircle } from 'lucide-react';

interface Settings {
  apiKey: string;
  tradingMode: 'LIVE' | 'PAPER';
  riskPerTrade: number;
  maxPositionSize: number;
  maxDailyLoss: number;
  enableAlerts: boolean;
  theme: 'dark' | 'light';
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings>({
    apiKey: '***hidden***',
    tradingMode: 'PAPER',
    riskPerTrade: 2,
    maxPositionSize: 100000,
    maxDailyLoss: 5000,
    enableAlerts: true,
    theme: 'dark',
  });

  const [isEditing, setIsEditing] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'success' | 'error' | null>(null);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, type } = e.target;
    const value = type === 'checkbox'
      ? (e.target as HTMLInputElement).checked
      : e.target.value;

    setSettings((prev) => ({
      ...prev,
      [name]: name === 'riskPerTrade' || name === 'maxPositionSize' || name === 'maxDailyLoss'
        ? parseFloat(value as string)
        : value,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // TODO: Submit settings to API
      setSaveStatus('success');
      setIsEditing(false);
      setTimeout(() => setSaveStatus(null), 3000);
    } catch {
      setSaveStatus('error');
      setTimeout(() => setSaveStatus(null), 3000);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold text-slate-100 mb-2">Settings</h1>
        <p className="text-slate-400">Manage your trading preferences and API keys.</p>
      </div>

      {/* Save Status Messages */}
      {saveStatus === 'success' && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-lg flex items-center gap-3 text-emerald-400">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>Settings saved successfully!</span>
        </div>
      )}

      {saveStatus === 'error' && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-3 text-red-400">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>Failed to save settings. Please try again.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* API Configuration */}
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-slate-100 mb-4">API Configuration</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                API Key
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={settings.apiKey}
                  placeholder="••••••••••••••••"
                  disabled
                  className="input-base flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => alert('Regenerate API key')}
                  disabled={!isEditing}
                >
                  Regenerate
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-2">
                Your API key is stored securely. Never share it with anyone.
              </p>
            </div>
          </div>
        </div>

        {/* Trading Configuration */}
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-slate-100 mb-4">Trading Configuration</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Trading Mode
              </label>
              <select
                name="tradingMode"
                value={settings.tradingMode}
                onChange={handleChange}
                disabled={!isEditing}
                className="input-base disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="PAPER">Paper Trading (Simulator)</option>
                <option value="LIVE">Live Trading (Real Money)</option>
              </select>
              {settings.tradingMode === 'LIVE' && (
                <div className="mt-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded flex items-center gap-2 text-amber-400 text-sm">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>Live trading is enabled. Use caution!</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Risk Per Trade (%)
                </label>
                <input
                  type="number"
                  name="riskPerTrade"
                  value={settings.riskPerTrade}
                  onChange={handleChange}
                  disabled={!isEditing}
                  className="input-base disabled:opacity-50 disabled:cursor-not-allowed"
                  step="0.1"
                  min="0.1"
                  max="10"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Max Position Size ($)
                </label>
                <input
                  type="number"
                  name="maxPositionSize"
                  value={settings.maxPositionSize}
                  onChange={handleChange}
                  disabled={!isEditing}
                  className="input-base disabled:opacity-50 disabled:cursor-not-allowed"
                  step="1000"
                  min="1000"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Max Daily Loss ($)
              </label>
              <input
                type="number"
                name="maxDailyLoss"
                value={settings.maxDailyLoss}
                onChange={handleChange}
                disabled={!isEditing}
                className="input-base disabled:opacity-50 disabled:cursor-not-allowed"
                step="100"
                min="100"
              />
            </div>
          </div>
        </div>

        {/* Notification Settings */}
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-slate-100 mb-4">Notifications</h3>
          <div className="space-y-4">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                name="enableAlerts"
                checked={settings.enableAlerts}
                onChange={handleChange}
                disabled={!isEditing}
                className="w-4 h-4 rounded disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <span className="text-slate-300">Enable trading alerts and notifications</span>
            </label>
          </div>
        </div>

        {/* UI Settings */}
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-slate-100 mb-4">UI Settings</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Theme
              </label>
              <select
                name="theme"
                value={settings.theme}
                onChange={handleChange}
                disabled={!isEditing}
                className="input-base disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="dark">Dark Mode</option>
                <option value="light">Light Mode</option>
              </select>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 justify-end">
          {isEditing ? (
            <>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="button-secondary"
              >
                Cancel
              </button>
              <button type="submit" className="button-primary">
                <Save className="w-4 h-4 mr-2" />
                Save Changes
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="button-primary"
            >
              Edit Settings
            </button>
          )}
        </div>
      </form>

      {/* Danger Zone */}
      <div className="card p-6 border-red-500/20">
        <h3 className="text-lg font-semibold text-red-400 mb-4">Danger Zone</h3>
        <p className="text-slate-400 mb-4">
          These actions are irreversible. Proceed with caution.
        </p>
        <button
          type="button"
          className="button-danger"
          onClick={() => alert('Clear all trading history')}
        >
          Clear Trading History
        </button>
      </div>
    </div>
  );
}
