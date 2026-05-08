import React from 'react';

export default function EmployeeStatusTable({ results, onRetry, onView }) {
  if (results.length === 0) return null;

  return (
    <div className="section-card" style={{ padding: '12px 24px' }}>
      <div style={{ overflowX: 'auto' }}>
        <table className="status-table">
          <thead>
            <tr>
              <th>Employee ID</th>
              <th>Name</th>
              <th>Status</th>
              <th>Total Hours</th>
              <th>Message</th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {results.map((res, idx) => (
              <tr key={`${res.employeeId}-${idx}`}>
                <td style={{ fontWeight: 600 }}>{res.employeeId}</td>
                <td>{res.employeeName || '—'}</td>
                <td>
                  <span className={`status-badge ${res.status}`}>
                    {res.status.charAt(0).toUpperCase() + res.status.slice(1)}
                  </span>
                </td>
                <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {res.status === 'success' ? `${res.hours.toFixed(1)} h` : '—'}
                </td>
                <td style={{ fontSize: 12, color: res.status === 'failed' ? '#f87171' : '#94a3b8', maxWidth: 300 }}>
                  {res.error || (res.status === 'success' ? 'Data fetched successfully' : '')}
                </td>
                <td style={{ textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    {res.status === 'success' && (
                      <button 
                        className="btn-ghost"
                        onClick={() => onView(res)}
                      >
                        View
                      </button>
                    )}
                    {res.status === 'failed' && (
                      <button 
                        className="btn-ghost"
                        onClick={() => onRetry(res.employeeId)}
                      >
                        Retry
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
