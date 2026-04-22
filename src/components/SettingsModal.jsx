import React, { useState } from 'react';
import {
  getSettings,
  saveSettings,
  authenticate,
  getAccessToken,
  setAccessToken,
  clearAccessToken,
} from '../services/api';

export default function SettingsModal({ onClose, onLoginSuccess }) {
  const [settings, setSettings] = useState(getSettings());
  const [password, setPassword] = useState('');
  const [saved, setSaved]           = useState(false);
  const [testing, setTesting]       = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  function update(key, val) { setSettings(s => ({ ...s, [key]: val })); }

  function handleSave() {
    saveSettings(settings);
    setSaved(true);
    setTimeout(() => { setSaved(false); onClose(); }, 800);
  }

  async function handleTestConnection() {
    if (!settings.username || !password) {
      setTestResult({ ok: false, msg: 'Please fill in Username and Password.' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const auth = await authenticate({ ...settings, password });
      setAccessToken(auth.accessToken);
      saveSettings({ ...settings, tokenExpiry: Date.now() + (auth.expiresIn || 3600) * 1000 });
      setTestResult({ ok: true, msg: `✓ Connected! Token received. Expires in ${auth.expiresIn}s.` });
      if (onLoginSuccess) onLoginSuccess(auth.accessToken, password);
    } catch (e) {
      setTestResult({ ok: false, msg: e.message });
    } finally {
      setTesting(false);
    }
  }

  const inputStyle = {
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: 8,
    padding: '9px 12px',
    color: 'var(--text-primary)',
    fontSize: 13,
    width: '100%',
    outline: 'none',
    fontFamily: 'inherit',
    transition: 'border-color 0.2s',
  };

  const labelStyle = {
    fontSize: 11,
    fontWeight: 700,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.6px',
    marginBottom: 5,
    display: 'block',
  };

  const fieldBox = { marginBottom: 14 };

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 560, maxHeight: '90vh', overflowY: 'auto' }}>

        {/* Header */}
        <div className="modal-header">
          <h2 className="modal-title">⚙️ Deltek REST API Credentials</h2>
          <button className="modal-close" onClick={onClose} title="Close">✕</button>
        </div>

        <div className="modal-body">

          {/* API Flow Info */}
          <div style={{
            background: 'linear-gradient(135deg, rgba(99,102,241,0.1), rgba(6,182,212,0.08))',
            border: '1px solid rgba(99,102,241,0.25)',
            borderRadius: 10, padding: '12px 16px', marginBottom: 18,
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-accent)', marginBottom: 6 }}>
              🔗 REST API — axleinfo.deltekfirst.com
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {['POST /token','GET /tsLanding','GET /tsMaster','GET /tsDetail'].map((step, i) => (
                <React.Fragment key={step}>
                  {i > 0 && <span style={{ color: 'var(--text-muted)', fontSize: 10 }}>→</span>}
                  <code style={{
                    fontSize: 10, padding: '2px 7px',
                    background: 'rgba(99,102,241,0.15)', borderRadius: 4,
                    color: 'var(--color-info)',
                  }}>{step}</code>
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Credentials section label */}
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 10 }}>
            🔐 Login Credentials
          </div>

          {/* Username */}
          <div style={fieldBox}>
            <label style={labelStyle}>Username</label>
            <input
              style={inputStyle}
              type="text"
              placeholder="Your Deltek username"
              value={settings.username}
              onChange={e => update('username', e.target.value)}
              autoComplete="username"
            />
          </div>

          {/* Password */}
          <div style={fieldBox}>
            <label style={labelStyle}>Password</label>
            <div style={{ position: 'relative' }}>
              <input
                style={{ ...inputStyle, paddingRight: 40 }}
                type={showPassword ? 'text' : 'password'}
                placeholder="Your Deltek password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button
                onClick={() => setShowPassword(v => !v)}
                style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, color: 'var(--text-muted)' }}
              >{showPassword ? '🙈' : '👁️'}</button>
            </div>
          </div>

          {/* Database */}
          <div style={fieldBox}>
            <label style={labelStyle}>Database Name</label>
            <input
              style={inputStyle}
              type="text"
              placeholder="e.g. AxleInfo (from API Authorization form)"
              value={settings.database}
              onChange={e => update('database', e.target.value)}
            />
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              ℹ️ Utilities → Integrations → API Authorization → Database Name
            </div>
          </div>



          {/* Test Result */}
          {testResult && (
            <div style={{
              padding: '10px 14px', borderRadius: 8, marginTop: 8,
              background: testResult.ok ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
              border: `1px solid ${testResult.ok ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
              fontSize: 12,
              color: testResult.ok ? '#10b981' : '#ef4444',
            }}>
              {testResult.msg}
            </div>
          )}

          {/* Active token indicator */}
          {getAccessToken() && (
            <div style={{
              marginTop: 10, padding: '8px 12px', borderRadius: 8,
              background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)',
              fontSize: 11, color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
              <span>✓ Access token is stored</span>
              <button
                style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: 11, padding: 0 }}
                onClick={() => {
                  clearAccessToken();
                  setTestResult({ ok: true, msg: 'Token cleared from current browser session.' });
                }}
              >Clear (force re-auth)</button>
            </div>
          )}

          {/* Demo note */}
          <div style={{ marginTop: 16, background: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 10, padding: '10px 14px' }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
              <strong style={{ color: '#f59e0b' }}>💡 No credentials?</strong>{' '}
              Close this window and click <strong>"Load Demo Data"</strong> to explore with sample data — no login needed.
            </p>
          </div>

          {/* Security note */}
          <div style={{ marginTop: 8, fontSize: 11, color: 'var(--text-muted)', textAlign: 'center' }}>
            🔒 All credentials are stored locally in your browser only.
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-ghost"
            onClick={handleTestConnection}
            disabled={testing}
            style={{ borderColor: 'rgba(6,182,212,0.4)', color: 'var(--color-info)' }}
          >
            {testing ? '⏳ Testing…' : '🔌 Test Connection'}
          </button>
          <button className="btn btn-primary" onClick={handleSave}>
            {saved ? '✓ Saved!' : '💾 Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
