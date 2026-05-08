import React, { useState } from 'react';

export default function CredentialsPage({ loginToken, accessToken }) {
  const [showLogin, setShowLogin] = useState(false);
  const [showAccess, setShowAccess] = useState(false);

  const TokenCard = ({ title, token, show, toggle, color }) => (
    <div className="card" style={{ marginBottom: 24, padding: 32 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'white', marginBottom: 4 }}>{title}</h3>
          <p className="muted" style={{ fontSize: '0.875rem' }}>This token is required for authorized Deltek API requests.</p>
        </div>
        <button 
          className="secondary" 
          onClick={toggle}
          style={{ minWidth: 100 }}
        >
          {show ? 'Hide Token' : 'Reveal Token'}
        </button>
      </div>

      <div style={{ 
        background: 'rgba(15, 23, 42, 0.5)', 
        border: '1px solid var(--border)', 
        borderRadius: 16, 
        padding: 24,
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 4,
          height: '100%',
          background: color
        }}></div>
        
        <div style={{ 
          fontFamily: 'monospace', 
          fontSize: '1rem', 
          wordBreak: 'break-all',
          color: token ? (show ? '#e2e8f0' : '#475569') : '#475569',
          letterSpacing: show ? 'normal' : '0.2em'
        }}>
          {token ? (show ? token : '••••••••••••••••••••••••••••••••••••••••••••••••••••') : 'No token generated. Please go to Dashboard > Settings to connect.'}
        </div>
      </div>

      {token && (
        <div style={{ marginTop: 20, display: 'flex', gap: 12 }}>
          <button 
            className="secondary" 
            style={{ fontSize: '0.8rem', padding: '8px 16px' }}
            onClick={() => {
              navigator.clipboard.writeText(token);
              alert(`${title} copied to clipboard!`);
            }}
          >
            Copy to Clipboard
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="page animate-fade-in">
      <div style={{ marginBottom: 40 }}>
        <h1>API Credentials</h1>
        <p className="muted">Securely view and manage your Deltek Vantagepoint session tokens.</p>
      </div>

      <div style={{ maxWidth: 800 }}>
        <TokenCard 
          title="Login Token" 
          token={loginToken} 
          show={showLogin} 
          toggle={() => setShowLogin(!showLogin)} 
          color="#6366f1"
        />
        
        <TokenCard 
          title="Access Token" 
          token={accessToken} 
          show={showAccess} 
          toggle={() => setShowAccess(!showAccess)} 
          color="#a855f7"
        />

        <div className="banner" style={{
          background: 'rgba(99, 102, 241, 0.05)',
          border: '1px solid rgba(99, 102, 241, 0.1)',
          padding: 24,
          borderRadius: 20,
          marginTop: 40
        }}>
          <h4 style={{ color: '#818cf8', marginBottom: 8, fontSize: '1rem' }}>Security Note</h4>
          <p className="muted" style={{ fontSize: '0.875rem', lineHeight: 1.6 }}>
            These tokens are session-based and expire after a period of inactivity. 
            Never share these tokens with unauthorized personnel. They provide direct 
            access to your Deltek environment.
          </p>
        </div>
      </div>
    </div>
  );
}
