import React from 'react';

export default function ProcessingSection({ results }) {
  const total = results.length;
  const processed = results.filter(r => r.status !== 'pending' && r.status !== 'processing').length;
  const success = results.filter(r => r.status === 'success').length;
  const failed = results.filter(r => r.status === 'failed').length;
  const pending = results.filter(r => r.status === 'pending').length;
  const current = results.find(r => r.status === 'processing');

  const progress = total > 0 ? (processed / total) * 100 : 0;

  return (
    <div className="section-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h3 style={{ margin: 0 }}>2. Processing Status</h3>
        {current && (
          <div style={{ fontSize: 13, color: '#818cf8', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="spinner-mini" /> 
            Processing: <strong>{current.employeeId}</strong>
          </div>
        )}
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#f8fafc' }}>{total}</div>
          <div className="stat-label">Total Employees</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#34d399' }}>{success}</div>
          <div className="stat-label">Successful</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#f87171' }}>{failed}</div>
          <div className="stat-label">Failed</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#94a3b8' }}>{pending}</div>
          <div className="stat-label">Pending</div>
        </div>
      </div>

      <div className="progress-bar-container">
        <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748b' }}>
        <span>{Math.round(progress)}% Complete</span>
        <span>{processed} of {total} employees processed</span>
      </div>
    </div>
  );
}
