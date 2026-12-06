import React, { useEffect, useState } from 'react';
import {
  Download,
  Info,
  Palette,
  Search,
  Settings as SettingsIcon,
  Shield,
  Trash2,
} from 'lucide-react';
import { SEARCH_ENGINE_OPTIONS } from '../database/database';
import { settingsService } from '../services/settingsService';
import {
  BrowserSettings,
  CookiePolicy,
  PermissionStatus,
  SearchEngineId,
  StartupBehavior,
  ThemeMode,
  WebsitePermission,
} from '../types/browser';

interface SettingsProps {
  settings: BrowserSettings;
}

type SettingsTab = 'general' | 'search' | 'appearance' | 'downloads' | 'privacy' | 'about';

export const Settings: React.FC<SettingsProps> = ({ settings }) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [permissions, setPermissions] = useState<WebsitePermission[]>([]);
  const [clearOpts, setClearOpts] = useState({
    history: true,
    cookies: true,
    cache: true,
    downloads: false,
  });
  const [clearNotice, setClearNotice] = useState('');
  const [startupText, setStartupText] = useState((settings.startup_urls || []).join('\n'));

  useEffect(() => {
    setStartupText((settings.startup_urls || []).join('\n'));
  }, [settings.startup_urls]);

  useEffect(() => {
    if (activeTab === 'privacy') {
      settingsService.getPermissions().then(setPermissions);
    }
  }, [activeTab]);

  const update = (patch: Partial<BrowserSettings>) => settingsService.updateSettings(patch);

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Customize CHROMIX appearance, privacy, search, and browser behavior.</p>
        </div>
      </div>

      <div className="settings-layout">
        <nav className="settings-nav">
          <button
            type="button"
            className={`settings-nav-item ${activeTab === 'general' ? 'active' : ''}`}
            onClick={() => setActiveTab('general')}
          >
            <SettingsIcon size={16} /> General & Startup
          </button>
          <button
            type="button"
            className={`settings-nav-item ${activeTab === 'search' ? 'active' : ''}`}
            onClick={() => setActiveTab('search')}
          >
            <Search size={16} /> Search Engine
          </button>
          <button
            type="button"
            className={`settings-nav-item ${activeTab === 'appearance' ? 'active' : ''}`}
            onClick={() => setActiveTab('appearance')}
          >
            <Palette size={16} /> Appearance & Zoom
          </button>
          <button
            type="button"
            className={`settings-nav-item ${activeTab === 'downloads' ? 'active' : ''}`}
            onClick={() => setActiveTab('downloads')}
          >
            <Download size={16} /> Downloads
          </button>
          <button
            type="button"
            className={`settings-nav-item ${activeTab === 'privacy' ? 'active' : ''}`}
            onClick={() => setActiveTab('privacy')}
          >
            <Shield size={16} /> Privacy & Permissions
          </button>
          <button
            type="button"
            className={`settings-nav-item ${activeTab === 'about' ? 'active' : ''}`}
            onClick={() => setActiveTab('about')}
          >
            <Info size={16} /> About CHROMIX
          </button>
        </nav>

        <div className="card">
          {activeTab === 'general' && (
            <div>
              <div className="setting-row">
                <div>
                  <div className="setting-label">Show Home button</div>
                  <div className="setting-desc">Display the Home shortcut in the browser toolbar.</div>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${settings.show_home_button ? 'on' : ''}`}
                  onClick={() => update({ show_home_button: !settings.show_home_button })}
                />
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Homepage URL</div>
                  <div className="setting-desc">Destination opened when clicking the Home button.</div>
                </div>
                <input
                  type="text"
                  className="input-control"
                  style={{ width: 260 }}
                  value={settings.homepage}
                  onChange={(e) => update({ homepage: e.target.value })}
                />
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Show Bookmarks Bar</div>
                  <div className="setting-desc">Keep your saved bookmarks visible below the address bar.</div>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${settings.show_bookmarks_bar ? 'on' : ''}`}
                  onClick={() => update({ show_bookmarks_bar: !settings.show_bookmarks_bar })}
                />
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">On startup</div>
                  <div className="setting-desc">Choose what CHROMIX opens when launched.</div>
                </div>
                <select
                  className="select-control"
                  value={settings.startup_behavior}
                  onChange={(e) => update({ startup_behavior: e.target.value as StartupBehavior })}
                >
                  <option value="new_tab">Open the New Tab page</option>
                  <option value="restore_session">Continue where you left off (Restore session)</option>
                  <option value="custom_urls">Open a specific page or set of pages</option>
                </select>
              </div>

              {settings.startup_behavior === 'custom_urls' && (
                <div style={{ paddingTop: 12 }}>
                  <div className="setting-label" style={{ marginBottom: 6 }}>
                    Startup URLs (one per line)
                  </div>
                  <textarea
                    className="input-control"
                    style={{ width: '100%', height: 90, padding: 10 }}
                    value={startupText}
                    onChange={(e) => setStartupText(e.target.value)}
                    onBlur={() =>
                      update({
                        startup_urls: startupText
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === 'search' && (
            <div>
              <div className="setting-row">
                <div>
                  <div className="setting-label">Default search engine</div>
                  <div className="setting-desc">Search engine used in the address bar and New Tab page.</div>
                </div>
                <select
                  className="select-control"
                  value={settings.search_engine}
                  onChange={(e) => update({ search_engine: e.target.value as SearchEngineId })}
                >
                  {Object.values(SEARCH_ENGINE_OPTIONS).map((eng) => (
                    <option key={eng.id} value={eng.id}>
                      {eng.name}
                    </option>
                  ))}
                  <option value="custom">Custom Search Engine</option>
                </select>
              </div>

              {settings.search_engine === 'custom' && (
                <div className="setting-row">
                  <div>
                    <div className="setting-label">Custom search URL template</div>
                    <div className="setting-desc">Use %s as the query placeholder.</div>
                  </div>
                  <input
                    type="text"
                    className="input-control"
                    style={{ width: 320 }}
                    value={settings.custom_search_url}
                    onChange={(e) => update({ custom_search_url: e.target.value })}
                    placeholder="https://example.com/search?q=%s"
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === 'appearance' && (
            <div>
              <div className="setting-row">
                <div>
                  <div className="setting-label">Theme</div>
                  <div className="setting-desc">Switch between Light, Dark, or follow your OS theme.</div>
                </div>
                <select
                  className="select-control"
                  value={settings.theme}
                  onChange={(e) => update({ theme: e.target.value as ThemeMode })}
                >
                  <option value="system">System default</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Accent color</div>
                  <div className="setting-desc">Highlight color for active controls and focus rings.</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {['#3b82f6', '#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4'].map((color) => (
                    <button
                      key={color}
                      type="button"
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        background: color,
                        border: settings.accent_color === color ? '3px solid var(--text-primary)' : 'none',
                      }}
                      onClick={() => update({ accent_color: color })}
                    />
                  ))}
                </div>
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Default page zoom</div>
                  <div className="setting-desc">Applied to newly opened tabs.</div>
                </div>
                <select
                  className="select-control"
                  value={settings.default_zoom}
                  onChange={(e) => update({ default_zoom: Number(e.target.value) })}
                >
                  {[0.75, 0.9, 1.0, 1.1, 1.25, 1.5, 1.75, 2.0].map((z) => (
                    <option key={z} value={z}>
                      {Math.round(z * 100)}%
                    </option>
                  ))}
                </select>
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Default font size</div>
                  <div className="setting-desc">Base font size for web pages (new tabs).</div>
                </div>
                <select
                  className="select-control"
                  value={settings.font_size}
                  onChange={(e) => update({ font_size: Number(e.target.value) })}
                >
                  <option value={12}>Very small (12px)</option>
                  <option value={14}>Small (14px)</option>
                  <option value={16}>Medium (16px)</option>
                  <option value={18}>Large (18px)</option>
                  <option value={22}>Very large (22px)</option>
                </select>
              </div>
            </div>
          )}

          {activeTab === 'downloads' && (
            <div>
              <div className="setting-row">
                <div>
                  <div className="setting-label">Download location</div>
                  <div className="setting-desc">{settings.download_path || 'System Downloads folder'}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={async () => {
                    const folder = await settingsService.selectDownloadFolder();
                    if (folder) await update({ download_path: folder });
                  }}
                >
                  Change folder
                </button>
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Ask where to save each file before downloading</div>
                  <div className="setting-desc">Prompt with a Save As dialog for every file download.</div>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${settings.ask_download_location ? 'on' : ''}`}
                  onClick={() => update({ ask_download_location: !settings.ask_download_location })}
                />
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div>
              <div className="setting-row">
                <div>
                  <div className="setting-label">Enable JavaScript</div>
                  <div className="setting-desc">Allow websites to run JavaScript in newly opened tabs.</div>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${settings.javascript_enabled ? 'on' : ''}`}
                  onClick={() => update({ javascript_enabled: !settings.javascript_enabled })}
                />
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Cookie policy</div>
                  <div className="setting-desc">Control how websites store and send cookies.</div>
                </div>
                <select
                  className="select-control"
                  value={settings.cookie_policy}
                  onChange={(e) => update({ cookie_policy: e.target.value as CookiePolicy })}
                >
                  <option value="allow_all">Allow all cookies</option>
                  <option value="block_third_party">Block third-party cookies</option>
                  <option value="block_all">Block all cookies</option>
                </select>
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Send “Do Not Track” request</div>
                  <div className="setting-desc">Include DNT: 1 header with outgoing web requests.</div>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${settings.do_not_track ? 'on' : ''}`}
                  onClick={() => update({ do_not_track: !settings.do_not_track })}
                />
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Clear cookies and cache on exit</div>
                  <div className="setting-desc">Automatically wipe normal session storage when closing CHROMIX.</div>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${settings.clear_data_on_exit ? 'on' : ''}`}
                  onClick={() => update({ clear_data_on_exit: !settings.clear_data_on_exit })}
                />
              </div>

              <div style={{ padding: '16px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                <div className="setting-label" style={{ marginBottom: 8 }}>Clear Browsing Data</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 12, fontSize: 13 }}>
                  <label>
                    <input
                      type="checkbox"
                      checked={clearOpts.history}
                      onChange={(e) => setClearOpts((o) => ({ ...o, history: e.target.checked }))}
                    />{' '}
                    Browsing history
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={clearOpts.cookies}
                      onChange={(e) => setClearOpts((o) => ({ ...o, cookies: e.target.checked }))}
                    />{' '}
                    Cookies & site data
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={clearOpts.cache}
                      onChange={(e) => setClearOpts((o) => ({ ...o, cache: e.target.checked }))}
                    />{' '}
                    Cached images & files
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={clearOpts.downloads}
                      onChange={(e) => setClearOpts((o) => ({ ...o, downloads: e.target.checked }))}
                    />{' '}
                    Download history
                  </label>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={async () => {
                      await settingsService.clearBrowsingData(clearOpts);
                      setClearNotice('Selected browsing data cleared.');
                      setTimeout(() => setClearNotice(''), 3000);
                    }}
                  >
                    Clear selected data
                  </button>
                  {clearNotice && <span style={{ fontSize: 13, color: 'var(--success)' }}>{clearNotice}</span>}
                </div>
              </div>

              <div style={{ paddingTop: 16 }}>
                <div className="setting-label" style={{ marginBottom: 8 }}>Website Permissions</div>
                {permissions.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
                    No site-specific permissions saved yet.
                  </p>
                ) : (
                  permissions.map((p) => (
                    <div key={p.id} className="list-row">
                      <div>
                        <div className="list-row-title">{p.origin}</div>
                        <div className="list-row-sub" style={{ textTransform: 'capitalize' }}>
                          {p.permission}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <select
                          className="select-control"
                          style={{ height: 30 }}
                          value={p.status}
                          onChange={async (e) => {
                            await settingsService.setPermission(
                              p.origin,
                              p.permission,
                              e.target.value as PermissionStatus
                            );
                            setPermissions(await settingsService.getPermissions());
                          }}
                        >
                          <option value="allow">Allow</option>
                          <option value="deny">Block</option>
                          <option value="ask">Ask</option>
                        </select>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={async () => {
                            await settingsService.deletePermission(p.id);
                            setPermissions(await settingsService.getPermissions());
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'about' && (
            <div style={{ padding: 10 }}>
              <h2 style={{ marginTop: 0 }}>CHROMIX Desktop Browser</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>
                Version 1.0.0 — Powered by Electron, Chromium WebContentsView, React, TypeScript, and SQLite.
              </p>
              <ul style={{ color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.8 }}>
                <li>Process Isolation: Context isolation enabled, Node integration disabled in renderers.</li>
                <li>Persistence: Local SQLite database storing bookmarks, folders, history, downloads, settings, and permissions.</li>
                <li>Privacy: Ephemeral in-memory Incognito partitions cleared upon window close.</li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
