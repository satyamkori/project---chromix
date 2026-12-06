import React, { useEffect, useState } from 'react';
import { FolderOpen, Info, Puzzle, Settings as SettingsIcon, Trash2 } from 'lucide-react';
import { settingsService } from '../services/settingsService';
import { InstalledExtension } from '../types/browser';

export const Extensions: React.FC = () => {
  const [extensions, setExtensions] = useState<InstalledExtension[]>([]);
  const [selectedExt, setSelectedExt] = useState<InstalledExtension | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const load = async () => {
    const list = await settingsService.getExtensions();
    setExtensions(list);
  };

  useEffect(() => {
    load();
  }, []);

  const handleLoadUnpacked = async () => {
    setErrorMsg('');
    const result = await settingsService.loadUnpackedExtension();
    if (result && 'error' in result) {
      setErrorMsg(result.error || 'Failed to load extension.');
      return;
    }
    await load();
  };

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">Extensions</h1>
          <p className="page-subtitle">
            Manage unpacked Chromium extensions loaded into CHROMIX’s session engine.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleLoadUnpacked}>
          <FolderOpen size={15} /> Load unpacked extension
        </button>
      </div>

      {errorMsg && (
        <div
          className="card"
          style={{ marginBottom: 16, borderColor: 'var(--danger)', color: 'var(--danger)', fontSize: 13.5 }}
        >
          {errorMsg}
        </div>
      )}

      <div
        className="card"
        style={{
          marginBottom: 20,
          display: 'flex',
          alignItems: 'flex-start',
          gap: 12,
          background: 'var(--accent-soft)',
          borderColor: 'transparent',
        }}
      >
        <Info size={18} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
        <div style={{ fontSize: 13, lineHeight: 1.55 }}>
          <strong>Extension Architecture & Compatibility Note:</strong> CHROMIX loads unpacked Chromium
          Manifest V2/V3 extensions via Electron’s <code>session.extensions.loadExtension</code> API. Content
          scripts, CSS injection, and supported <code>chrome.*</code> APIs execute natively in Chromium tabs.
          Full Chrome Web Store CRX installation, Google Account sync, and proprietary Chrome-only APIs are
          intentionally not claimed or simulated.
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
        {extensions.map((ext) => (
          <div key={ext.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', gap: 12 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    background: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Puzzle size={20} />
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>
                    {ext.name}{' '}
                    <span className="badge" style={{ marginLeft: 4 }}>
                      v{ext.version}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    MV{ext.manifestVersion} {ext.isBuiltIn ? '• Built-in' : '• Unpacked'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className={`toggle-switch ${ext.enabled ? 'on' : ''}`}
                title={ext.enabled ? 'Disable extension' : 'Enable extension'}
                onClick={async () => {
                  const updated = await settingsService.toggleExtension(ext.id, !ext.enabled);
                  setExtensions(updated);
                }}
              />
            </div>

            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {ext.description || 'No description provided in manifest.json.'}
            </p>

            {ext.error && (
              <div style={{ fontSize: 12, color: 'var(--danger)' }}>Error: {ext.error}</div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => setSelectedExt(selectedExt?.id === ext.id ? null : ext)}
              >
                <SettingsIcon size={13} /> Details
              </button>

              <div style={{ display: 'flex', gap: 6 }}>
                {ext.optionsPage && ext.enabled && (
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => settingsService.openExtensionOptions(ext.id)}
                  >
                    Options
                  </button>
                )}
                {!ext.isBuiltIn && (
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={async () => {
                      const updated = await settingsService.removeExtension(ext.id);
                      setExtensions(updated);
                      if (selectedExt?.id === ext.id) setSelectedExt(null);
                    }}
                  >
                    <Trash2 size={13} /> Remove
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {selectedExt && (
        <div className="card" style={{ marginTop: 20 }}>
          <h3 style={{ marginTop: 0 }}>Extension Details: {selectedExt.name}</h3>
          <div style={{ fontSize: 13, display: 'grid', gap: 8 }}>
            <div><strong>Extension ID:</strong> {selectedExt.electronId || selectedExt.id}</div>
            <div><strong>Manifest Version:</strong> {selectedExt.manifestVersion}</div>
            <div><strong>Disk Path:</strong> <code>{selectedExt.path}</code></div>
            <div>
              <strong>Permissions:</strong>{' '}
              {selectedExt.permissions.length > 0 ? selectedExt.permissions.join(', ') : 'None declared'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
