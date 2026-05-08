/**
 * Service for fetching timesheet data from the local proxy server.
 * Reuses the logic and endpoints from App.jsx.
 */

async function apiJson(url, options = {}) {
  const response = await fetch(url, { ...options, cache: 'no-store' });
  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      if (!response.ok) {
        throw new Error(`Request failed (${response.status}): ${text.slice(0, 180)}`);
      }
      throw new Error(`Invalid JSON response from ${url}`);
    }
  }
  if (!response.ok) {
    const detail = payload?.endpoint
      ? ` [endpoint=${payload.endpoint}, method=${payload.method || '-'}, mode=${payload.mode || '-'}]`
      : '';
    throw new Error((payload?.error || payload?.Message || `Request failed (${response.status})`) + detail);
  }
  return payload;
}

// Build the list of active day-columns from a timesheet period
function getActiveDays(startDateStr, endDateStr) {
  if (!startDateStr) return [];
  const start = new Date(startDateStr);
  const end = endDateStr ? new Date(endDateStr) : new Date(startDateStr);
  if (isNaN(start.getTime())) return [];
  const days = [];
  const cur = new Date(start);
  while (cur <= end) {
    days.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

export function buildTimesheetRows(rawPayload) {
  const payload = Array.isArray(rawPayload) ? rawPayload[0] : rawPayload;
  if (!payload) return { rows: [], days: [] };

  const timesheetRows = Array.isArray(payload.TimesheetRows)
    ? payload.TimesheetRows
    : Array.isArray(payload.Rows)
      ? payload.Rows
      : [];

  const periodStart = payload.StartDate ||
    (timesheetRows[0] && timesheetRows[0].StartDate) || '';
  const periodEnd = payload.EndDate ||
    (timesheetRows[0] && timesheetRows[0].EndDate) || '';

  const days = getActiveDays(periodStart, periodEnd);

  const rows = timesheetRows.map((row, idx) => {
    const startDate = new Date(row.StartDate || periodStart);
    const dailyHours = {};
    let rowTotal = 0;
    for (let d = 1; d <= 31; d++) {
      const total = Number(row[`T_day${d}`] || 0);
      if (total === 0) continue;
      const dateObj = new Date(startDate);
      dateObj.setDate(startDate.getDate() + (d - 1));
      const dateStr = dateObj.toISOString().slice(0, 10);
      dailyHours[dateStr] = {
        regular: Number(row[`R_day${d}`] || 0),
        overtime: Number(row[`O_day${d}`] || 0),
        special: Number(row[`S_day${d}`] || 0),
        total,
      };
      rowTotal += total;
    }
    return {
      id: `row-${idx}`,
      projectCode: (row.WBS1 || '').trim(),
      projectName: (row.WBS1Name || '').trim(),
      category: (row.Category || '').trim(),
      laborCode: (row.LaborCode || row.LCName || '').trim(),
      company: row.EmployeeCompany || payload.Company || '',
      lineStatus: row.LineApprovalStatus || '',
      rowTotal,
      dailyHours,
    };
  });

  return { rows, days, periodStart, periodEnd, payload };
}

export async function fetchEmployeeTimesheet({ employeeId, company, startDate, endDate, loginToken }) {
  if (!loginToken) throw new Error('No login token provided.');
  if (!employeeId) throw new Error('Employee ID is required.');
  if (!startDate || !endDate) throw new Error('Start and end dates are required.');

  const query = new URLSearchParams({
    startDate,
    endDate,
    employee: employeeId,
    company: company || '',
  });

  const payload = await apiJson(`/api/timesheet?${query.toString()}`, {
    method: 'GET',
    headers: { Token: loginToken },
  });

  return {
    raw: payload,
    processed: buildTimesheetRows(payload)
  };
}
