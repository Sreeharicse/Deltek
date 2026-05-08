import React from 'react';

export default function TimesheetModal({ employee, onClose }) {
  if (!employee || !employee.timesheet) {
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" style={{ textAlign: 'center' }}>
          <p>No timesheet data available for this employee.</p>
          <button className="btn-primary" onClick={onClose}>Close</button>
        </div>
      </div>
    );
  }

  const { rows = [], days = [] } = employee.timesheet;
  const employeeName = employee.employeeName || 'Unknown Employee';
  const employeeId = employee.employeeId;

  if (rows.length === 0) {
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" style={{ textAlign: 'center' }}>
          <h3>{employeeName}</h3>
          <p className="muted">No timesheet entries found for the selected period.</p>
          <button className="btn-primary" onClick={onClose} style={{ marginTop: 20 }}>Close</button>
        </div>
      </div>
    );
  }

  // Calculate grand total
  const grandTotal = rows.reduce((sum, row) => sum + (row.rowTotal || 0), 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: '90vw', width: '1200px' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div>
            <h2 style={{ margin: 0 }}>{employeeName}</h2>
            <p className="muted" style={{ margin: '4px 0 0 0' }}>Employee ID: {employeeId} | Total Hours: {grandTotal.toFixed(1)}h</p>
          </div>
          <button className="btn-ghost" onClick={onClose} style={{ fontSize: 24 }}>&times;</button>
        </div>

        <div className="table-wrap" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
          <table className="timesheet-table">
            <thead>
              <tr>
                <th style={{ textAlign: 'left', minWidth: 200 }}>Project / Task</th>
                {days.map(day => (
                  <th key={day} style={{ textAlign: 'center', minWidth: 45 }}>
                    <div style={{ fontSize: 10, opacity: 0.6 }}>{new Date(day).toLocaleDateString('en-US', { weekday: 'short' })}</div>
                    <div>{new Date(day).getDate()}</div>
                  </th>
                ))}
                <th style={{ textAlign: 'center', minWidth: 60, background: 'rgba(99,102,241,0.05)' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={idx}>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{row.projectName || row.projectCode}</div>
                    <div style={{ fontSize: 11, opacity: 0.5 }}>{row.projectCode} • {row.category}</div>
                  </td>
                  {days.map(day => {
                    const hours = row.dailyHours[day]?.total || 0;
                    return (
                      <td key={day} style={{ textAlign: 'center', color: hours > 0 ? '#818cf8' : '#475569', fontSize: 13 }}>
                        {hours > 0 ? hours.toFixed(1) : '—'}
                      </td>
                    );
                  })}
                  <td style={{ textAlign: 'center', fontWeight: 700, background: 'rgba(99,102,241,0.03)' }}>
                    {row.rowTotal.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
                <td style={{ fontWeight: 700, padding: '12px 16px' }}>Grand Total</td>
                {days.map(day => {
                  const dayTotal = rows.reduce((sum, row) => sum + (row.dailyHours[day]?.total || 0), 0);
                  return (
                    <td key={day} style={{ textAlign: 'center', fontWeight: 700, color: dayTotal > 0 ? '#34d399' : '#475569' }}>
                      {dayTotal > 0 ? dayTotal.toFixed(1) : '—'}
                    </td>
                  );
                })}
                <td style={{ textAlign: 'center', fontWeight: 800, color: '#818cf8', background: 'rgba(99,102,241,0.1)' }}>
                  {grandTotal.toFixed(1)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div style={{ marginTop: 24, display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn-primary" onClick={onClose}>Close Viewer</button>
        </div>
      </div>
    </div>
  );
}
