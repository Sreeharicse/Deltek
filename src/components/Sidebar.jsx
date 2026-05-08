import React, { useEffect, useState } from 'react';
import { useMsal } from "@azure/msal-react";
import { getUserProfile, getUserPhoto } from '../services/graphService';

export default function Sidebar({ currentPage, onPageChange, loginToken, accessToken }) {
  const { instance } = useMsal();
  const [user, setUser] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [showTokens, setShowTokens] = useState(false);

  useEffect(() => {
    async function loadData() {
      const profile = await getUserProfile(instance);
      if (profile) setUser(profile);
      
      const photoUrl = await getUserPhoto(instance);
      if (photoUrl) setPhoto(photoUrl);
    }
    loadData();
  }, [instance]);

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'bulk-export', label: 'Bulk Timesheet Export', icon: '📁' },
    { id: 'credentials', label: 'Credentials', icon: '🔑' },
  ];

  return (
    <div style={{
      width: 260,
      background: '#0f172a',
      borderRight: '1px solid rgba(255,255,255,0.05)',
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      position: 'sticky',
      top: 0,
      zIndex: 50
    }}>
      <div style={{ padding: '24px 20px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{
          width: 32,
          height: 32,
          background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
          borderRadius: 8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white',
          fontWeight: 'bold',
          fontSize: 18
        }}>D</div>
        <div style={{ fontWeight: 700, fontSize: 18, color: '#f8fafc' }}>Deltek Pro</div>
      </div>

      <nav style={{ flex: 1, padding: '12px' }}>
        {menuItems.map(item => (
          <button
            key={item.id}
            onClick={() => onPageChange(item.id)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 16px',
              borderRadius: 10,
              border: 'none',
              background: currentPage === item.id ? 'rgba(99, 102, 241, 0.1)' : 'transparent',
              color: currentPage === item.id ? '#818cf8' : '#94a3b8',
              cursor: 'pointer',
              transition: 'all 0.2s',
              marginBottom: 4,
              textAlign: 'left',
              fontSize: 14,
              fontWeight: currentPage === item.id ? 600 : 500
            }}
          >
            <span style={{ fontSize: 18 }}>{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>

      <div style={{ padding: 20, borderTop: '1px solid rgba(255,255,255,0.05)' }}>
        {user && (
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: 12, 
            marginBottom: 20,
            padding: '12px',
            background: 'rgba(255,255,255,0.03)',
            borderRadius: '12px',
            border: '1px solid rgba(255,255,255,0.05)'
          }}>
            {photo ? (
              <img 
                src={photo} 
                alt="Profile" 
                style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', border: '2px solid #6366f1' }} 
              />
            ) : (
              <div style={{ 
                width: 36, 
                height: 36, 
                borderRadius: '50%', 
                background: '#4f46e5', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                fontSize: 14,
                fontWeight: 600,
                color: 'white'
              }}>
                {user.displayName?.[0] || 'U'}
              </div>
            )}
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#f8fafc', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user.displayName}
              </div>
              <div style={{ fontSize: 11, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user.mail || user.userPrincipalName}
              </div>
            </div>
          </div>
        )}

        <button
          onClick={() => {
            // Local logout: Clear application session and reload
            sessionStorage.clear();
            // Also clear any MSAL specific items just in case
            Object.keys(sessionStorage).forEach(key => {
              if (key.startsWith('msal')) sessionStorage.removeItem(key);
            });
            window.location.href = window.location.origin;
          }}
          style={{
            width: '100%',
            padding: '10px',
            borderRadius: 8,
            border: '1px solid #ef4444',
            background: 'transparent',
            color: '#f87171',
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 600,
            transition: 'all 0.2s'
          }}
          onMouseOver={(e) => { e.target.style.background = 'rgba(239, 68, 68, 0.1)' }}
          onMouseOut={(e) => { e.target.style.background = 'transparent' }}
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
