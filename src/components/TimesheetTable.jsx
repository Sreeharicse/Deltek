const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function fmtDate(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function HoursCell({ hours }) {
  const cls = hours >= 8 ? 'good' : hours > 0 ? 'low' : 'none';
  return <td className={`cell-hours ${cls}`}>{hours.toFixed(1)} h</td>;
}

export default function TimesheetTable({ days, searchQuery }) {
  const allEntries = days.flatMap(d =>
    d.entries.map(e => ({ ...e, _date: d.date, _status: d.status }))
  );

  const filtered = allEntries.filter(e => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (e.WBS1Name || '').toLowerCase().includes(q) ||
      (e.WBS1 || '').toLowerCase().includes(q) ||
      (e.ClientName || '').toLowerCase().includes(q) ||
      fmtDate(e.TransDate).toLowerCase().includes(q)
    );
  });

  if (filtered.length === 0) {
    return (
      <div className="table-container">
        <div className="empty-state">
          <div className="empty-icon">🔍</div>
          <p className="empty-title">No matching records</p>
          <p className="empty-desc">Try adjusting your search query.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="table-container">
      <table className="data-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Date</th>
            <th>WBS / Project Code</th>
            <th>Project Name</th>
            <th>Client</th>
            <th>Reg Hours</th>
            <th>OVT Hours</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((e, i) => (
            <tr key={e.PKey || i}>
              <td style={{ color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>{i + 1}</td>
              <td className="cell-date">{fmtDate(e.TransDate)}</td>
              <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--color-indigo)' }}>
                {e.WBS1 || '—'}
              </td>
              <td className="cell-project">{e.WBS1Name || '—'}</td>
              <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{e.ClientName || '—'}</td>
              <HoursCell hours={e.RegHours || 0} />
              <td style={{ color: (e.OvtHours || 0) > 0 ? 'var(--color-warning)' : 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                {(e.OvtHours || 0).toFixed(1)} h
              </td>
              <td>
                <span className={`status-chip ${e._status}`}>
                  {e._status === 'submitted' ? 'Submitted' : e._status === 'partial' ? 'Partial' : 'Missing'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
