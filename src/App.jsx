import { useState, useCallback } from 'react';
import StatCard from './components/StatCard.jsx';
import RecordCard from './components/RecordCard.jsx';
import TimesheetTable from './components/TimesheetTable.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import {
  fetchFullTimesheet, buildDayCalendar, generateMockData,
  getSettings, getAccessToken,
} from './services/api.js';
import EmployeeSelect from './components/EmployeeSelect.jsx';
import { saveEmployee, addRecentSearch } from './services/employeeService.js';
import FlowCard from './components/FlowCard.jsx';
import RawViewer from './components/RawViewer.jsx';
import ScoreRing from './components/ScoreRing.jsx';
import Toast from './components/Toast.jsx';
import { FLOW_STEPS } from './constants/flowSteps.js';
import { exportCSV } from './utils/exportCSV.js';

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [employeeId, setEmployeeId] = useState('');
  const [employeeName, setEmployeeName] = useState('');
  const [fromDate,   setFromDate]   = useState('');
  const [toDate,     setToDate]     = useState('');

  const [loading,   setLoading]   = useState(false);
  const [flowSteps, setFlowSteps] = useState({});
  const [error,     setError]     = useState(null);

  const [result, setResult] = useState(null);
  const [days,   setDays]   = useState([]);

  const [viewMode, setViewMode] = useState('cards');
  const [searchQ,  setSearchQ]  = useState('');
  const [page,     setPage]     = useState(1);
  const ITEMS_PER_PAGE = 7;

  const [showSettings, setShowSettings] = useState(false);
  const [toasts,       setToasts]       = useState([]);
  const [authPassword, setAuthPassword] = useState('');

  const settings       = getSettings();
  const hasCredentials = !!(settings.username);
  const hasToken       = !!getAccessToken();

  function addToast(type, msg) {
    const id = Date.now();
    setToasts(t => [...t, { id, type, msg }]);
  }
  function removeToast(id) { setToasts(t => t.filter(x => x.id !== id)); }

  const handleStepUpdate = useCallback((step, status) => {
    setFlowSteps(prev => ({ ...prev, [step]: status }));
  }, []);

  async function handleFetch() {
    if (!employeeId.trim()) { addToast('error', 'Please enter an Employee ID.'); return; }
    const s = getSettings();
    if (!s.username && !getAccessToken()) {
      setShowSettings(true);
      addToast('warning', 'Please enter your Deltek credentials first.');
      return;
    }

    setLoading(true); setError(null); setResult(null); setDays([]);
    setFlowSteps({}); setPage(1);

    try {
      const data = await fetchFullTimesheet(
        { employeeId: employeeId.trim(), fromDate, toDate },
        { ...getSettings(), password: authPassword },
        handleStepUpdate
      );
      setResult(data);
      setDays(buildDayCalendar(data.entries, fromDate, toDate));

      if (data.entries.length === 0) {
        addToast('info', `✓ Connected — No entries found for employee ${employeeId} in this range.`);
      } else {
        addToast('success', `Loaded ${data.entries.length} entries across ${data.batches.length} batch(es).`);
      }
      
      // Save successful queries to employee db and recent cache
      const finalId = data.employee?.Employee || employeeId.trim();
      if (finalId) {
        saveEmployee(finalId, employeeName || finalId);
        addRecentSearch(finalId);
      }
    } catch (e) {
      setError(e.message);
      addToast('error', e.message);
      if (e.message.toLowerCase().includes('credential') || e.message.toLowerCase().includes('auth')) {
        setTimeout(() => setShowSettings(true), 800);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleDemoData() {
    const empId = employeeId || '000000002';
    const today = new Date();
    const fourteenDaysAgo = new Date(today.getTime() - 14 * 86400000);
    const df = fourteenDaysAgo.toISOString().slice(0, 10);
    const dt = today.toISOString().slice(0, 10);
    setEmployeeId(empId);
    setFromDate(df);
    setToDate(dt);
    const data = generateMockData(empId, df, dt);
    setResult(data);
    setDays(buildDayCalendar(data.entries, df, dt));
    setError(null);
    setSearchQ('');
    setPage(1);
    setViewMode('cards');
    setFlowSteps({ auth: 'done', landing: 'done', master: 'done', detail: 'done' });
    addToast('info', '🎯 Demo data loaded for current dates — all 4 steps simulated.');
  }


  // Filtered + paged
  const filteredDays = days.filter(d => {
    if (!searchQ) return true;
    const q = searchQ.toLowerCase();
    return (
      d.date.toLocaleDateString().toLowerCase().includes(q) ||
      d.status.includes(q) ||
      d.entries.some(e =>
        (e.WBS1Name || '').toLowerCase().includes(q) ||
        (e.ClientName || '').toLowerCase().includes(q) ||
        (e.WBS1 || '').toLowerCase().includes(q) ||
        (e.Batch || '').toLowerCase().includes(q)
      )
    );
  });

  const totalPages = Math.ceil(filteredDays.length / ITEMS_PER_PAGE);
  const pagedDays  = filteredDays.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);
  const { summary } = result || {};

  return (
    <div className="app-shell">

      {/* ── Navbar ── */}
      <nav className="navbar">
        <div className="navbar-brand">
          <div className="navbar-logo">⏱</div>
          <div>
            <div className="navbar-title">Timesheet Pro</div>
            <div className="navbar-subtitle">Deltek Vantagepoint · REST API · 4-Step Flow</div>
          </div>
        </div>
        <div className="navbar-actions">
          {hasToken
            ? <div className="nav-badge"><span className="nav-dot" />Token Active</div>
            : hasCredentials
              ? <div className="nav-badge" style={{ borderColor: 'rgba(245,158,11,0.3)', color: '#f59e0b' }}>🔐 Credentials Set</div>
              : <div className="nav-badge" style={{ borderColor: 'rgba(239,68,68,0.3)', color: '#ef4444' }}>Not Connected</div>
          }
          <button id="open-settings-btn" className="settings-btn" title="API Settings" onClick={() => setShowSettings(true)}>⚙️</button>
        </div>
      </nav>

      <div className="app-content">

        {/* ── Page Header ── */}
        <div className="page-header">
          <div className="page-header-inner">
            <div>
              <h1 className="page-title">Timesheet <span>Dashboard</span></h1>
              <p className="page-subtitle">4-step REST API flow: Authenticate → Batches → Master → Detail</p>
            </div>
            <button className="icon-btn" onClick={handleDemoData} style={{ alignSelf: 'flex-end' }}>
              🎯 Load Demo Data
            </button>
          </div>
        </div>

        <div className="main-container">

          {/* ── API Flow Visualizer ── */}
          <div style={{
            background: 'rgba(255,255,255,0.02)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 16, padding: '20px 24px', marginBottom: 24,
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 14 }}>
              🔄 API Request Flow
            </div>
            <div style={{ display: 'flex', alignItems: 'stretch', gap: 0, overflowX: 'auto' }}>
              {FLOW_STEPS.map((step, i) => (
                <FlowCard
                  key={step.key}
                  step={step}
                  status={flowSteps[step.key]}
                  batchCount={step.key === 'landing' && flowSteps[step.key] === 'done' ? result?.batches?.length : undefined}
                  isLast={i === FLOW_STEPS.length - 1}
                />
              ))}
            </div>
          </div>

          {/* ── Query Panel ── */}
          <div className="query-panel">
            <div className="query-panel-title">🔎 Query Parameters</div>
            <div className="query-fields">
              <div className="field-group">
                <label className="field-label" htmlFor="employee-id">Employee</label>
                <EmployeeSelect 
                  value={employeeId} 
                  onChange={setEmployeeId} 
                  onSelectName={setEmployeeName} 
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="from-date">From Date</label>
                <div className="field-input-wrapper">
                  <span className="field-icon">📅</span>
                  <input id="from-date" className="field-input" type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} />
                </div>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="to-date">To Date</label>
                <div className="field-input-wrapper">
                  <span className="field-icon">📅</span>
                  <input id="to-date" className="field-input" type="date" value={toDate} onChange={e => setToDate(e.target.value)} />
                </div>
              </div>
              <button
                id="fetch-timesheet-btn"
                className="fetch-btn"
                onClick={handleFetch}
                disabled={loading}
              >
                {loading
                  ? <><div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />Fetching…</>
                  : <>🔍 Fetch Timesheet</>
                }
              </button>
            </div>

            {/* Credentials prompt */}
            {!hasCredentials && !hasToken && (
              <div style={{
                marginTop: 12, display: 'flex', alignItems: 'center', gap: 12,
                padding: '10px 14px',
                background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)',
                borderRadius: 10,
              }}>
                <span style={{ fontSize: 20 }}>🔐</span>
                <div style={{ flex: 1, fontSize: 12, color: 'var(--text-secondary)' }}>
                  Enter your Deltek REST API credentials to fetch live data.
                </div>
                <button className="fetch-btn" onClick={() => setShowSettings(true)} style={{ padding: '8px 16px', fontSize: 12 }}>
                  Enter Credentials
                </button>
              </div>
            )}
          </div>

          {/* ── Error Banner ── */}
          {error && (
            <div className="error-banner">
              <span className="error-banner-icon">⚠️</span>
              <div>
                <div className="error-banner-title">Error</div>
                <div className="error-banner-msg">{error}</div>
                {(error.toLowerCase().includes('auth') || error.toLowerCase().includes('credential')) && (
                  <button className="btn btn-ghost" style={{ marginTop: 8, fontSize: 12, padding: '6px 12px' }} onClick={() => setShowSettings(true)}>
                    🔑 Open Settings
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ── Loading Overlay ── */}
          {loading && (
            <div className="loading-overlay">
              <div className="spinner" />
              <div className="loading-text">Running 4-step REST API flow…</div>
              <div className="loading-steps">
                {FLOW_STEPS.map(step => (
                  <div key={step.key} className={`loading-step ${flowSteps[step.key] || ''}`}>
                    {flowSteps[step.key] === 'done'  ? '✓' :
                     flowSteps[step.key] === 'active' ? '⟳' :
                     flowSteps[step.key] === 'error'  ? '✗' : '○'}
                    {' '}{step.step}. {step.label}
                    <code style={{ fontSize: 10, marginLeft: 6, opacity: 0.7 }}>{step.method} {step.path}</code>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Results ── */}
          {!loading && result && (
            <>
              {/* Batch Summary Bar */}
              {result.batches?.length > 0 && (
                <div style={{
                  display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20,
                  padding: '14px 18px',
                  background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.2)',
                  borderRadius: 12, alignItems: 'center',
                }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#10b981', marginRight: 4 }}>
                    📦 {result.batches.length} Batch{result.batches.length !== 1 ? 'es' : ''} Loaded:
                  </span>
                  {result.batches.slice(0, 8).map((b, i) => (
                    <span key={i} style={{
                      fontSize: 11, padding: '3px 10px',
                      background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.3)',
                      borderRadius: 20, color: '#10b981', fontFamily: 'monospace',
                    }}>
                      {b.Batch || b.BatchID || `Batch ${i + 1}`}
                    </span>
                  ))}
                  {result.batches.length > 8 && (
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>+{result.batches.length - 8} more</span>
                  )}
                  {result.rawMaster && (
                    <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>
                      Employee: <strong style={{ color: 'var(--text-secondary)' }}>{result.rawMaster.Employee}</strong>
                      {' · '}Status: <strong style={{ color: result.rawMaster.Posted === 'Y' ? '#10b981' : '#f59e0b' }}>
                        {result.rawMaster.Posted === 'Y' ? 'Posted' : 'Unposted'}
                      </strong>
                    </span>
                  )}
                </div>
              )}

              {/* Score Ring */}
              <ScoreRing pct={summary.attendancePct} filled={summary.filledDays} total={summary.totalDays} />

              {/* Stats */}
              <div className="stats-grid">
                <StatCard icon="📅" label="Business Days" color="indigo"
                  value={summary.totalDays ?? '—'}
                  meta={fromDate && toDate ? `${fromDate} → ${toDate}` : 'All available data'}
                  progress={summary.totalDays} progressMax={summary.totalDays} />
                <StatCard icon="✅" label="Filled Days" color="green"
                  value={summary.filledDays ?? '—'}
                  meta={`${summary.totalHours?.toFixed(1) ?? 0} total hours`}
                  progress={summary.filledDays} progressMax={summary.totalDays} />
                <StatCard icon="❌" label="Missing Days" color="red"
                  value={summary.missingDays ?? '—'}
                  meta="Weekdays with no entries"
                  progress={summary.missingDays} progressMax={summary.totalDays} />
                <StatCard icon="⏱" label="Total Hours" color="amber"
                  value={summary.totalHours?.toFixed(1) ?? '—'}
                  meta={`Avg ${summary.filledDays ? (summary.totalHours / summary.filledDays).toFixed(1) : '0'} hrs/day`}
                  progress={summary.attendancePct} progressMax={100} />
              </div>

              {/* Toolbar */}
              <div className="toolbar">
                <div className="toolbar-left">
                  <div className="section-header" style={{ marginBottom: 0 }}>
                    <h2 className="section-title">Timesheet Records</h2>
                    <p className="section-desc">{filteredDays.length} days · {result.entries.length} entries</p>
                  </div>
                </div>
                <div className="toolbar-right">
                  <div className="view-toggle">
                    <button id="view-cards-btn" className={`view-toggle-btn ${viewMode === 'cards' ? 'active' : ''}`} onClick={() => setViewMode('cards')}>≡ Cards</button>
                    <button id="view-table-btn" className={`view-toggle-btn ${viewMode === 'table' ? 'active' : ''}`} onClick={() => setViewMode('table')}>⊞ Table</button>
                  </div>
                  <div className="search-wrapper">
                    <span className="search-icon">🔍</span>
                    <input
                      id="records-search"
                      className="search-input"
                      type="text"
                      placeholder="Search project, batch, client…"
                      value={searchQ}
                      onChange={e => { setSearchQ(e.target.value); setPage(1); }}
                    />
                  </div>
                  <button id="export-csv-btn" className="icon-btn" onClick={() => { exportCSV(days); addToast('success', 'CSV exported!'); }}>
                    ⬆ Export
                  </button>
                </div>
              </div>

              {/* Records / Table */}
              {filteredDays.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">📭</div>
                  <p className="empty-title">No records found</p>
                  <p className="empty-desc">
                    Connected successfully but no timesheet entries were found for this employee and date range.
                    Try broadening the date range or verifying the Employee ID.
                  </p>
                </div>
              ) : viewMode === 'cards' ? (
                <>
                  <div className="records-list">
                    {pagedDays.map(day => <RecordCard key={day.date.toISOString()} day={day} />)}
                  </div>
                  {totalPages > 1 && (
                    <div className="pagination" style={{ marginTop: 16 }}>
                      <span className="pagination-info">
                        Showing {(page - 1) * ITEMS_PER_PAGE + 1}–{Math.min(page * ITEMS_PER_PAGE, filteredDays.length)} of {filteredDays.length}
                      </span>
                      <div className="pagination-controls">
                        <button className="page-btn" onClick={() => setPage(p => p - 1)} disabled={page === 1}>‹</button>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                          <button key={p} className={`page-btn ${p === page ? 'active' : ''}`} onClick={() => setPage(p)}>{p}</button>
                        ))}
                        <button className="page-btn" onClick={() => setPage(p => p + 1)} disabled={page === totalPages}>›</button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <TimesheetTable days={filteredDays} searchQuery={searchQ} />
              )}

              {/* Raw Viewer */}
              <RawViewer data={result.rawMaster} />
            </>
          )}

          {/* ── Empty State ── */}
          {!loading && !result && !error && (
            <div className="empty-state" style={{ paddingTop: 60 }}>
              <div className="empty-icon">📊</div>
              <p className="empty-title">Ready to fetch timesheets</p>
              <p className="empty-desc">
                {hasCredentials || hasToken
                  ? 'Enter an Employee ID and date range, then click Fetch Timesheet to run the 4-step API flow.'
                  : 'Click ⚙️ Settings to enter REST API credentials, or use "Load Demo Data" to explore.'}
              </p>
            </div>
          )}

        </div>
      </div>

      {/* ── Footer ── */}
      <footer className="app-footer">
        © 2024 Timesheet Pro · Deltek Vantagepoint REST API · POST /token → GET /tsLanding → GET /tsMaster → GET /tsDetail
      </footer>

      {/* ── Settings Modal ── */}
      {showSettings && (
        <SettingsModal
          onClose={() => setShowSettings(false)}
          onLoginSuccess={(_token, password) => {
            setAuthPassword(password);
            addToast('success', '✓ Connected! Access token obtained.');
          }}
        />
      )}

      {/* ── Toasts ── */}
      <div className="toast-container">
        {toasts.map(t => <Toast key={t.id} type={t.type} msg={t.msg} onDone={() => removeToast(t.id)} />)}
      </div>
    </div>
  );
}
