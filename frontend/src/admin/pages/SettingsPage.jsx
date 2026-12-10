import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

const SETTING_TABS = ['General', 'Publishing', 'Hero', 'Integrations', 'Notifications', 'Ads'];

export default function SettingsPage() {
  const [tab, setTab] = useState('General');
  const [settings, setSettings] = useState(() => adminMockService.getSettings());
  const [saved, setSaved] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    adminMockService.saveSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="font-heading text-2xl font-bold">Settings</h1>
        <p className="text-xs text-[var(--wt-muted)]">Site identity, publishing cadence, hero scoring, masked integrations, alerts, and ad slots</p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--wt-line)] pb-3">
        {SETTING_TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`h-9 rounded-full px-4 text-xs font-semibold cursor-pointer ${
              tab === t ? 'bg-[var(--wt-teal)] text-white' : 'bg-[var(--wt-surface)] border border-[var(--wt-line)]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <form onSubmit={handleSave} className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-6 space-y-4 text-xs shadow-[var(--wt-shadow)]">
        {tab === 'General' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="font-semibold">Site Name</span>
              <input type="text" value={settings.general.siteName} onChange={(e) => setSettings({ ...settings, general: { ...settings.general, siteName: e.target.value } })} className="h-10 w-full rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Tagline</span>
              <input type="text" value={settings.general.tagline} onChange={(e) => setSettings({ ...settings, general: { ...settings.general, tagline: e.target.value } })} className="h-10 w-full rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3" />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="font-semibold">Grievance Officer</span>
              <input type="text" value={settings.general.grievanceOfficer} onChange={(e) => setSettings({ ...settings, general: { ...settings.general, grievanceOfficer: e.target.value } })} className="h-10 w-full rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3" />
            </label>
          </div>
        )}

        {tab === 'Publishing' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="space-y-1">
              <span className="font-semibold">Daily Target (min 200)</span>
              <input type="number" min={200} value={settings.publishing.dailyTarget} onChange={(e) => setSettings({ ...settings, publishing: { ...settings.publishing, dailyTarget: Math.max(200, Number(e.target.value)) } })} className="h-10 w-full rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Cadence Mode</span>
              <select value={settings.publishing.cadenceMode} onChange={(e) => setSettings({ ...settings, publishing: { ...settings.publishing, cadenceMode: e.target.value } })} className="h-10 w-full rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3">
                <option value="even_24h">Even 24h (Default)</option>
                <option value="daytime_weighted">Daytime Weighted (70% 06:00–23:00)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Ready Buffer Target</span>
              <input type="number" min={12} value={settings.publishing.bufferTarget} onChange={(e) => setSettings({ ...settings, publishing: { ...settings.publishing, bufferTarget: Number(e.target.value) } })} className="h-10 w-full rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3" />
            </label>
          </div>
        )}

        {tab === 'Hero' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="font-semibold">Freshness Half-Life (Hours)</span>
              <input type="number" value={settings.hero.halfLifeHours} onChange={(e) => setSettings({ ...settings, hero: { ...settings.hero, halfLifeHours: Number(e.target.value) } })} className="h-10 w-full rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Max Hero Time Without Pin (Hours)</span>
              <input type="number" value={settings.hero.maxHeroHours} onChange={(e) => setSettings({ ...settings, hero: { ...settings.hero, maxHeroHours: Number(e.target.value) } })} className="h-10 w-full rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3" />
            </label>
          </div>
        )}

        {tab === 'Integrations' && (
          <div className="space-y-2.5">
            {Object.entries(settings.integrations).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3.5 py-2.5">
                <span className="font-semibold">{k}</span>
                <span className="font-mono text-[var(--wt-muted)]">{v}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'Notifications' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="space-y-1 sm:col-span-2">
              <span className="font-semibold">Alert Recipients</span>
              <input type="email" value={settings.notifications.alertEmail} onChange={(e) => setSettings({ ...settings, notifications: { ...settings.notifications, alertEmail: e.target.value } })} className="h-10 w-full rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Buffer Warning Threshold</span>
              <input type="number" value={settings.notifications.bufferWarningThreshold} onChange={(e) => setSettings({ ...settings, notifications: { ...settings.notifications, bufferWarningThreshold: Number(e.target.value) } })} className="h-10 w-full rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3" />
            </label>
          </div>
        )}

        {tab === 'Ads' && (
          <div className="space-y-3">
            {['headerLeaderboard', 'inArticleSlot', 'sidebarSticky', 'endOfArticle'].map((slot) => (
              <label key={slot} className="flex items-center justify-between rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3.5 py-2.5">
                <span className="font-semibold">{slot}</span>
                <input
                  type="checkbox"
                  checked={settings.ads[slot]}
                  onChange={(e) => setSettings({ ...settings, ads: { ...settings.ads, [slot]: e.target.checked } })}
                />
              </label>
            ))}
            <label className="block space-y-1">
              <span className="font-semibold">ads.txt</span>
              <textarea rows={3} value={settings.ads.adsTxt} onChange={(e) => setSettings({ ...settings, ads: { ...settings.ads, adsTxt: e.target.value } })} className="w-full rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] p-3 font-mono" />
            </label>
          </div>
        )}

        <div className="pt-2 flex items-center gap-3">
          <button type="submit" className="h-10 rounded-full bg-[var(--wt-teal)] px-5 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer">
            <Save className="w-4 h-4" /> Save Settings
          </button>
          {saved && <span className="text-xs font-semibold text-emerald-700">Settings saved.</span>}
        </div>
      </form>
    </div>
  );
}
