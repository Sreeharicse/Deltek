export function exportCSV(days) {
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const rows = [['Date', 'Day', 'Batch', 'Employee', 'Project Code', 'Project Name', 'Client', 'Labor Code', 'Reg Hours', 'OVT Hours', 'Posted', 'Note']];
  days.forEach(({ date, entries }) => {
    if (entries.length === 0) {
      rows.push([date.toLocaleDateString(), DAYS[date.getDay()], '', '', '', '', '', '', '0', '0', '', 'Missing']);
    } else {
      entries.forEach((e) => rows.push([
        date.toLocaleDateString(), DAYS[date.getDay()],
        e.Batch || '', e.Employee || '',
        e.WBS1 || '', e.WBS1Name || '', e.ClientName || '',
        e.LaborCode || '',
        (e.RegHours || 0).toFixed(1), (e.OvtHours || 0).toFixed(1),
        e.Posted || '', e.Note || '',
      ]));
    }
  });
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `timesheet_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
