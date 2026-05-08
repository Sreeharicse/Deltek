import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { AuthenticatedTemplate, UnauthenticatedTemplate, useMsal } from "@azure/msal-react";
import EmployeeSelect from './components/EmployeeSelect';
import { saveEmployee } from './services/employeeService';
import { getAttendanceCode, ATTENDANCE_CODE_STYLE } from './constants/attendanceCodes';
import { generatePayPeriods, getPayPeriodDates, detectPayPeriod } from './utils/payPeriod';
import Sidebar from './components/Sidebar';
import BulkTimesheetExportPage from './pages/BulkTimesheetExportPage';
import LoginPage from './pages/LoginPage';
import CredentialsPage from './pages/CredentialsPage';

// Helper to ensure we only use the short 2-letter company code
function getShortCompanyCode(raw) {
  const code = String(raw.EmployeeCompany || raw.Company || raw.company || '').trim();
  // If the code is long (contains dashes), take only the first part
  if (code.includes('-')) {
    return code.split('-')[0].toUpperCase();
  }
  return code.toUpperCase();
}

function normalizeEmployee(raw) {
  const companyCode = getShortCompanyCode(raw);

  return {
    employeeId: String(raw.Employee || raw.employeeId || raw.ID || raw.id || raw.EmployeeID || '').trim(),
    company: companyCode,
    name: String(
      raw.EmployeeName ||
      raw.Name ||
      raw.name ||
      raw.DisplayName ||
      [raw.FirstName, raw.LastName].filter(Boolean).join(' ') ||
      ''
    ).trim(),
  };
}

function extractEmployees(payload) {
  const rows = Array.isArray(payload) ? payload : payload?.Data || payload?.value || payload?.items || [];
  return rows
    .map(normalizeEmployee)
    .filter((row) => row.employeeId) // Only require ID; Name/Company might be optional in some Deltek setups
    .sort((a, b) => (a.name || a.employeeId).localeCompare(b.name || b.employeeId));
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

// Build project-level rows (one per TimesheetRow) with per-day hours
function buildTimesheetRows(rawPayload) {
  const payload = Array.isArray(rawPayload) ? rawPayload[0] : rawPayload;
  if (!payload) return { rows: [], days: [] };

  const timesheetRows = Array.isArray(payload.TimesheetRows)
    ? payload.TimesheetRows
    : Array.isArray(payload.Rows)
      ? payload.Rows
      : [];

  // Use first row's StartDate/EndDate for the period (all rows share the same period)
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
      // Calculate the actual date for this column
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

function extractToken(payload) {
  if (!payload || typeof payload !== 'object') return '';
  const direct = payload.token || payload.Token || payload.access_token || payload.AccessToken;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  for (const value of Object.values(payload)) {
    if (value && typeof value === 'object') {
      const nested = extractToken(value);
      if (nested) return nested;
    }
  }
  return '';
}

function maskToken(value, show) {
  if (!value) return '(empty)';
  if (show) return value;
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}

function sanitizeSettings(settings) {
  return {
    username: String(settings.username || '').trim(),
    password: String(settings.password || '').trim(),
    database: String(settings.database || '').trim(),
  };
}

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

export default function App() {
  const [loginToken, setLoginToken] = useState(() => sessionStorage.getItem('deltek_login_token') || '');
  const [accessToken, setAccessToken] = useState(() => sessionStorage.getItem('deltek_access_token') || '');
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showLoginToken, setShowLoginToken] = useState(false);
  const [showAccessToken, setShowAccessToken] = useState(false);
  const [employeesEnabled, setEmployeesEnabled] = useState(true);
  const [settings, setSettings] = useState(() => ({
    username: localStorage.getItem('deltek_username') || '',
    password: '',
    database: localStorage.getItem('deltek_database') || '',
  }));
  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [manualEmployeeId, setManualEmployeeId] = useState(() => localStorage.getItem('deltek_manual_employee_id') || '');
  const [manualCompany, setManualCompany] = useState(() => localStorage.getItem('deltek_manual_company') || '');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedPeriod, setSelectedPeriod] = useState(1); // 1 or 2
  const [timesheet, setTimesheet] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState({ message: '', visible: false });
  const [lastFetchTime, setLastFetchTime] = useState(() => localStorage.getItem('deltek_last_fetch') || '');

  // Auto-hide toast after 4 seconds
  useEffect(() => {
    if (toast.visible) {
      const timer = setTimeout(() => setToast({ ...toast, visible: false }), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast.visible]);

  const showToast = (message) => {
    setToast({ message, visible: true });
  };

  const selectedEmployeeObj = useMemo(
    () => employees.find((employee) => `${employee.employeeId}::${employee.company}` === selectedEmployee),
    [employees, selectedEmployee]
  );

  const effectiveEmployee = useMemo(() => {
    if (!employeesEnabled) {
      return {
        employeeId: manualEmployeeId.trim(),
        company: manualCompany.trim(),
        name: manualEmployeeId.trim(),
      };
    }

    // Try to find in current state
    if (selectedEmployeeObj) return selectedEmployeeObj;

    // If not in state (e.g. refresh), parse from the selectedEmployee string "id::company"
    if (selectedEmployee && selectedEmployee.includes('::')) {
      const [id, company] = selectedEmployee.split('::');
      return { employeeId: id, company: company, name: id };
    }

    // Final fallback: use the raw value as the ID (e.g. if just typed manually)
    if (selectedEmployee) {
      return { employeeId: selectedEmployee, company: '', name: selectedEmployee };
    }

    return null;
  }, [employeesEnabled, selectedEmployeeObj, selectedEmployee, manualEmployeeId, manualCompany]);

  async function loadEmployees(currentAccessToken) {
    if (!currentAccessToken) {
      setError('No access token found. Please reconnect from Settings.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const payload = await apiJson('/api/employees', {
        headers: { Authorization: `Bearer ${currentAccessToken}` },
      });
      const list = extractEmployees(payload);

      // Save to local database for searchability
      list.forEach(emp => {
        saveEmployee(emp.employeeId, emp.name, emp.company);
      });

      setEmployees(list);
      if (list.length && !selectedEmployee) {
        setSelectedEmployee(`${list[0].employeeId}::${list[0].company}`);
      }
      showToast('✅ Employees synchronized successfully!');
    } catch (err) {
      setError(`Failed to fetch employees: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleTestConnection(event) {
    event.preventDefault();
    setSettingsError('');
    setError('');
    const sanitized = sanitizeSettings(settings);
    const missing = ['username', 'password', 'database'].filter((field) => !sanitized[field]);
    if (missing.length) {
      setSettingsError(`Missing required fields: ${missing.join(', ')}`);
      return;
    }
    setLoading(true);
    try {
      const loginPayload = await apiJson('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sanitized),
      });

      const newLoginToken = extractToken(loginPayload);
      if (!newLoginToken) {
        throw new Error('Login token not returned.');
      }

      setLoginToken(newLoginToken);
      sessionStorage.setItem('deltek_login_token', newLoginToken);
      localStorage.setItem('deltek_username', sanitized.username);
      localStorage.setItem('deltek_database', sanitized.database);

      const accessPayload = await apiJson('/api/access-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sanitized),
      });
      const newAccessToken = extractToken(accessPayload);
      if (!newAccessToken) {
        throw new Error('Access token not returned.');
      }

      setAccessToken(newAccessToken);
      sessionStorage.setItem('deltek_access_token', newAccessToken);

      showToast('✅ Connection successful! Tokens have been generated.');
      setSettingsOpen(false);
    } catch (err) {
      setSettingsError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const getActiveDates = () => {
    const lastDay = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    if (selectedPeriod === 1) {
      return {
        start: `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-01`,
        end: `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-15`
      };
    }
    return {
      start: `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-16`,
      end: `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${lastDay}`
    };
  };

  const currentDates = getActiveDates();

  async function handleFetchTimesheet(event) {
    event.preventDefault();
    setError('');
    setTimesheet(null);
    setRows([]);

    const { start, end } = currentDates;

    if (!loginToken) {
      setError('No login token found. Please reconnect from Settings.');
      setSettingsOpen(true);
      return;
    }
    if (!effectiveEmployee?.employeeId) {
      setError(employeesEnabled ? 'Please select an employee from the search results.' : 'Please enter employee ID.');
      return;
    }

    setLoading(true);
    try {
      const query = new URLSearchParams({
        startDate: start,
        endDate: end,
        employee: effectiveEmployee.employeeId,
        company: effectiveEmployee.company, // Use the code directly (e.g. ZT)
      });
      const payload = await apiJson(`/api/timesheet?${query.toString()}`, {
        method: 'GET',
        headers: { Token: loginToken },
      });
      setTimesheet(payload);
      setRows(buildTimesheetRows(payload));
      const now = new Date().toLocaleString();
      setLastFetchTime(now);
      localStorage.setItem('deltek_last_fetch', now);
      showToast('✅ Timesheet fetched successfully!');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleClearSession() {
    sessionStorage.removeItem('deltek_login_token');
    sessionStorage.removeItem('deltek_access_token');
    setLoginToken('');
    setAccessToken('');
    setEmployees([]);
    setSelectedEmployee('');
    setTimesheet(null);
    setRows([]);
    setSettings((prev) => ({ ...prev, password: '' }));
    setError('');
    setSettingsError('');
  }

  useEffect(() => {
    if (!employeesEnabled || !accessToken) return;
    // loadEmployees(accessToken).catch((err) => setError(err.message));
  }, [accessToken, employeesEnabled]);

  const { accounts } = useMsal();
  const userName = accounts[0]?.name?.split(' ')[0] || 'there';

  return (
    <>
      <AuthenticatedTemplate>
        <div className="app-container">
          {/* Toast Notification */}
          {toast.visible && (
            <div className="toast-container animate-slide-down">
              <div className="toast success">
                <span className="toast-icon">✅</span>
                <span className="toast-message">{toast.message}</span>
                <button className="toast-close" onClick={() => setToast({ ...toast, visible: false })}>×</button>
              </div>
            </div>
          )}

          <Sidebar 
            currentPage={currentPage} 
            onPageChange={setCurrentPage} 
            loginToken={loginToken}
            accessToken={accessToken}
          />

          <main className="main-content">
            {currentPage === 'dashboard' ? (
              <div className="page">
                <div className="welcome-section" style={{ marginBottom: 40 }}>
                  <h1 style={{ marginBottom: 4 }}>Good morning, {userName} 👋</h1>
                  <p className="muted">Here's what's happening with your Deltek timesheets today.</p>
                </div>

                <div className="card">
                  <div className="header-row" style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center',
                    marginBottom: 32,
                    paddingBottom: 24,
                    borderBottom: '1px solid var(--border)'
                  }}>
                    <div>
                      <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Timesheet Management</h2>
                      <p className="muted" style={{ fontSize: '0.875rem' }}>Fetch and review your organizational timesheet entries.</p>
                    </div>
                    <div className="actions" style={{ display: 'flex', gap: 12 }}>
                      <button
                        type="button"
                        className="secondary"
                        disabled={loading}
                        onClick={() => loadEmployees(accessToken)}
                      >
                        {loading ? 'Fetching...' : 'Sync Employees'}
                      </button>
                      <button type="button" className="secondary" onClick={() => setSettingsOpen(true)}>Settings</button>
                      <button type="button" className="secondary" style={{ color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.2)' }} onClick={handleClearSession}>Clear Session</button>
                    </div>
                  </div>

                  {(!loginToken || (employeesEnabled && !accessToken)) && (
                    <div className="banner" style={{
                      background: 'rgba(245, 158, 11, 0.1)',
                      border: '1px solid rgba(245, 158, 11, 0.2)',
                      padding: '16px 20px',
                      borderRadius: '16px',
                      color: '#fbbf24',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      marginBottom: 32,
                      fontSize: '0.9rem'
                    }}>
                      <span style={{ fontSize: '1.2rem' }}>⚠️</span>
                      <strong>Connection Required:</strong> Open Settings to authenticate your Deltek session.
                    </div>
                  )}

                  <form onSubmit={handleFetchTimesheet} className="form filters">
                    {employeesEnabled ? (
                      <label style={{ flex: 2 }}>
                        Search Employee
                        <EmployeeSelect
                          value={(selectedEmployee || '').split('::')[0]}
                          onChange={(id) => {
                            // Check current state first, then local DB
                            const emp = employees.find(e => e.employeeId === id) ||
                              JSON.parse(localStorage.getItem('deltek_employees_db') || '[]').find(e => e.id === id);

                            if (emp) {
                              const company = emp.company || emp.Company || '';
                              setSelectedEmployee(`${emp.employeeId || emp.id}::${company}`);
                            } else {
                              setSelectedEmployee(id);
                            }
                          }}
                        />
                      </label>
                    ) : (
                      <>
                        <label>
                          Employee ID
                          <input
                            type="text"
                            value={manualEmployeeId}
                            onChange={(e) => {
                              const value = e.target.value;
                              setManualEmployeeId(value);
                              localStorage.setItem('deltek_manual_employee_id', value);
                            }}
                            required
                          />
                        </label>
                        <label>
                          Company
                          <input
                            type="text"
                            value={manualCompany}
                            onChange={(e) => {
                              const value = e.target.value;
                              setManualCompany(value);
                              localStorage.setItem('deltek_manual_company', value);
                            }}
                            required
                          />
                        </label>
                      </>
                    )}
                    <label style={{ flex: 1.5 }}>
                      Select Month
                      <select
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(Number(e.target.value))}
                        disabled={loading}
                        style={{ width: '100%', background: '#0b1220', color: 'white', border: '1px solid #334155' }}
                      >
                        {monthNames.map((name, idx) => (
                          <option key={idx} value={idx}>{name} {selectedYear}</option>
                        ))}
                      </select>
                    </label>

                    <label style={{ flex: 1 }}>
                      Pay Period
                      <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                        <button
                          type="button"
                          className={selectedPeriod === 1 ? 'primary' : 'secondary'}
                          style={{ flex: 1, padding: '8px 4px', fontSize: 11, minWidth: 60 }}
                          onClick={() => setSelectedPeriod(1)}
                          disabled={loading}
                        >
                          P1 (1-15)
                        </button>
                        <button
                          type="button"
                          className={selectedPeriod === 2 ? 'primary' : 'secondary'}
                          style={{ flex: 1, padding: '8px 4px', fontSize: 11, minWidth: 60 }}
                          onClick={() => setSelectedPeriod(2)}
                          disabled={loading}
                        >
                          P2 (16+)
                        </button>
                      </div>
                    </label>
                    <button type="submit" disabled={loading} style={{ height: 42, alignSelf: 'flex-end' }}>
                      {loading ? 'Fetching...' : 'Get Timesheet'}
                    </button>
                  </form>

                  {error && <p className="error">{error}</p>}

                  {/* ── Employee & Period summary ───────────────────────────── */}
                  {timesheet && (() => {
                    const data = Array.isArray(timesheet) ? timesheet[0] : timesheet;
                    const statusColor = data?.ApprovalStatus === 'A' ? '#34d399'
                      : data?.ApprovalStatus === 'R' ? '#f87171'
                        : '#94a3b8';
                    return (
                      <div style={{
                        background: 'rgba(255,255,255,0.04)',
                        border: '1px solid rgba(255,255,255,0.09)',
                        borderRadius: '12px',
                        padding: '16px 20px',
                        marginBottom: '20px',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                        gap: '12px',
                      }}>
                        <div><span style={{ color: '#94a3b8', fontSize: 11 }}>EMPLOYEE</span><br /><strong style={{ fontSize: 14 }}>{data?.EmployeeName || data?.Employee || '-'}</strong></div>
                        <div><span style={{ color: '#94a3b8', fontSize: 11 }}>COMPANY</span><br /><strong style={{ fontSize: 14 }}>{data?.Company || '-'}</strong></div>
                        <div><span style={{ color: '#94a3b8', fontSize: 11 }}>PERIOD</span><br /><strong style={{ fontSize: 14 }}>{(data?.StartDate || '').slice(0, 10)} → {(data?.EndDate || '').slice(0, 10)}</strong></div>
                        <div><span style={{ color: '#94a3b8', fontSize: 11 }}>FIRM</span><br /><strong style={{ fontSize: 13 }}>{data?.FirmName?.replace(/^\*+\s*/, '') || '-'}</strong></div>
                        <div><span style={{ color: '#94a3b8', fontSize: 11 }}>LAST SYNC</span><br /><strong style={{ fontSize: 13, color: '#818cf8' }}>{lastFetchTime || 'Never'}</strong></div>
                      </div>
                    );
                  })()}

                  {/* ── Timesheet Grid ─────────────────────────────────────── */}
                  {timesheet ? (() => {
                    const { rows: tsRows, days } = buildTimesheetRows(timesheet);

                    // Calculate column totals
                    const colTotals = {};
                    days.forEach(d => { colTotals[d] = 0; });
                    tsRows.forEach(row => {
                      days.forEach(d => {
                        colTotals[d] = (colTotals[d] || 0) + (row.dailyHours[d]?.total || 0);
                      });
                    });
                    const grandTotal = tsRows.reduce((s, r) => s + r.rowTotal, 0);

                    return (
                      <div className="table-wrap">
                        {tsRows.length === 0 ? (
                          <p style={{ textAlign: 'center', color: '#94a3b8', padding: '32px' }}>No timesheet rows found for the selected period.</p>
                        ) : (
                          <table style={{ minWidth: `${200 + days.length * 52}px` }}>
                            <thead>
                              <tr>
                                <th style={{ minWidth: 160, textAlign: 'left' }}>Project / Category</th>
                                <th style={{ minWidth: 80, textAlign: 'left' }}>Labor Code</th>
                                {days.map(d => {
                                  const dt = new Date(d + 'T00:00:00');
                                  const isWeekend = dt.getDay() === 0 || dt.getDay() === 6;
                                  return (
                                    <th key={d} style={{
                                      minWidth: 48, textAlign: 'center',
                                      background: isWeekend ? 'rgba(239,68,68,0.08)' : undefined,
                                      color: isWeekend ? '#f87171' : undefined,
                                      fontSize: 11,
                                    }}>
                                      <div>{dt.toLocaleDateString('en', { weekday: 'short' })}</div>
                                      <div>{dt.getDate()}</div>
                                    </th>
                                  );
                                })}
                                <th style={{ minWidth: 60, textAlign: 'center', background: 'rgba(99,102,241,0.12)' }}>Total</th>
                                <th style={{ minWidth: 60, textAlign: 'center' }}>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {tsRows.map(row => (
                                <tr key={row.id}>
                                  <td>
                                    <div style={{ fontWeight: 600, fontSize: 13 }}>{row.projectName || row.projectCode}</div>
                                    {row.projectName && row.projectCode && (
                                      <div style={{ fontSize: 11, color: '#64748b' }}>{row.projectCode}</div>
                                    )}
                                    <div style={{ fontSize: 11, color: '#818cf8', marginTop: 2 }}>{row.category}</div>
                                  </td>
                                  <td style={{ fontSize: 12, color: '#94a3b8' }}>{row.laborCode || '-'}</td>
                                  {days.map(d => {
                                    const h = row.dailyHours[d];
                                    const dt = new Date(d + 'T00:00:00');
                                    const isWeekend = dt.getDay() === 0 || dt.getDay() === 6;
                                    return (
                                      <td key={d} style={{
                                        textAlign: 'center',
                                        fontSize: 13,
                                        fontWeight: h?.total > 0 ? 600 : 400,
                                        color: h?.total > 0 ? '#34d399' : '#334155',
                                        background: isWeekend ? 'rgba(239,68,68,0.04)' : undefined,
                                      }}>
                                        {h?.total > 0 ? h.total.toFixed(1) : '—'}
                                      </td>
                                    );
                                  })}
                                  <td style={{
                                    textAlign: 'center',
                                    fontWeight: 700,
                                    color: row.rowTotal > 0 ? '#a5b4fc' : '#475569',
                                    background: 'rgba(99,102,241,0.08)',
                                  }}>
                                    {row.rowTotal > 0 ? row.rowTotal.toFixed(1) : '—'}
                                  </td>
                                  <td style={{ textAlign: 'center', fontSize: 12 }}>
                                    <span style={{
                                      padding: '2px 8px',
                                      borderRadius: 12,
                                      background: row.lineStatus === 'A' ? 'rgba(52,211,153,0.15)'
                                        : row.lineStatus === 'R' ? 'rgba(248,113,113,0.15)'
                                          : 'rgba(148,163,184,0.1)',
                                      color: row.lineStatus === 'A' ? '#34d399'
                                        : row.lineStatus === 'R' ? '#f87171'
                                          : '#94a3b8',
                                    }}>
                                      {row.lineStatus || 'Open'}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr style={{ borderTop: '2px solid rgba(255,255,255,0.12)' }}>
                                <td colSpan={2} style={{ fontWeight: 700, fontSize: 13, paddingTop: 8 }}>Daily Total</td>
                                {days.map(d => (
                                  <td key={d} style={{
                                    textAlign: 'center',
                                    fontWeight: 700,
                                    fontSize: 13,
                                    color: colTotals[d] > 0 ? '#e2e8f0' : '#334155',
                                    paddingTop: 8,
                                  }}>
                                    {colTotals[d] > 0 ? colTotals[d].toFixed(1) : '—'}
                                  </td>
                                ))}
                                <td style={{
                                  textAlign: 'center',
                                  fontWeight: 800,
                                  fontSize: 15,
                                  color: '#818cf8',
                                  background: 'rgba(99,102,241,0.12)',
                                  paddingTop: 8,
                                }}>
                                  {grandTotal.toFixed(1)}
                                </td>
                                <td />
                              </tr>
                            </tfoot>
                          </table>
                        )}
                      </div>
                    );
                  })() : (
                    <div className="table-wrap">
                      <p style={{ textAlign: 'center', color: '#475569', padding: '32px' }}>Connect and fetch timesheet data to view rows.</p>
                    </div>
                  )}
                </div>
              </div>
            ) : currentPage === 'bulk-export' ? (
              <BulkTimesheetExportPage
                loginToken={loginToken}
                accessToken={accessToken}
              />
            ) : currentPage === 'credentials' ? (
              <CredentialsPage 
                loginToken={loginToken}
                accessToken={accessToken}
              />
            ) : null}
          </main>

          {settingsOpen && (
            <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
              <div className="modal" onClick={(event) => event.stopPropagation()}>
                <h2>Connection Settings</h2>
                <p className="muted">Generate tokens with your Deltek username/password/database.</p>
                <form className="form" onSubmit={handleTestConnection}>
                  <label>
                    Username
                    <input
                      type="text"
                      value={settings.username}
                      onChange={(event) => setSettings((prev) => ({ ...prev, username: event.target.value }))}
                      required
                    />
                  </label>
                  <label>
                    Password
                    <input
                      type="password"
                      value={settings.password}
                      onChange={(event) => setSettings((prev) => ({ ...prev, password: event.target.value }))}
                      required
                    />
                  </label>
                  <label>
                    Database
                    <input
                      type="text"
                      value={settings.database}
                      onChange={(event) => setSettings((prev) => ({ ...prev, database: event.target.value }))}
                      required
                    />
                  </label>

                  {settingsError && <p className="error">{settingsError}</p>}
                  <div className="actions">
                    <button type="button" className="secondary" onClick={() => setSettingsOpen(false)}>Close</button>
                    <button type="submit" disabled={loading}>{loading ? 'Testing...' : 'Test Connection'}</button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </AuthenticatedTemplate>

      <UnauthenticatedTemplate>
        <LoginPage />
      </UnauthenticatedTemplate>
    </>
  );
}
