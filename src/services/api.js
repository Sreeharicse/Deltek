/**
 * Deltek Vantagepoint 7.2 REST API Service
 *
 * 4-Step Flow:
 *   Step 1 → POST /token           → access_token
 *   Step 2 → GET  /DataEntry/tsLanding   → batch list
 *   Step 3 → GET  /DataEntry/tsMaster/{batchId} → employee + status
 *   Step 4 → GET  /DataEntry/tsDetail/{batchId} → hours per day
 *
 * Proxied via Vite:
 *   /deltek-token → https://axleinfo.deltekfirst.com/AxleInfo/token
 *   /deltek-api   → https://axleinfo.deltekfirst.com/AxleInfo/api
 */

const TOKEN_URL = '/api/token';
const API_BASE = '/api/deltek';
const SETTINGS_KEY = 'deltek_rest_settings';
const SESSION_TOKEN_KEY = 'deltek_access_token';

// ─── Settings ─────────────────────────────────────────────────────────────────

const DEFAULT_SETTINGS = {
  username: '',
  database: '',
  grantType: 'password',
  integrated: 'N',
  tokenExpiry: 0,
};

export function getSettings() {
  try {
    const s = localStorage.getItem(SETTINGS_KEY);
    return s ? { ...DEFAULT_SETTINGS, ...JSON.parse(s) } : { ...DEFAULT_SETTINGS };
  } catch { return { ...DEFAULT_SETTINGS }; }
}

export function saveSettings(settings) {
  const cleanSettings = {
    username: settings.username || '',
    database: settings.database || '',
    grantType: settings.grantType || 'password',
    integrated: settings.integrated || 'N',
    tokenExpiry: settings.tokenExpiry || 0,
  };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(cleanSettings));
}

export function getAccessToken() {
  try {
    return sessionStorage.getItem(SESSION_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAccessToken(token) {
  if (!token) return;
  sessionStorage.setItem(SESSION_TOKEN_KEY, token);
}

export function clearAccessToken() {
  sessionStorage.removeItem(SESSION_TOKEN_KEY);
}

// ─── Step 1: Authenticate → POST /token ───────────────────────────────────────

export async function authenticate({ username, password, database, grantType = 'password', integrated = 'N' }) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, database, grantType, integrated }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok || !data.access_token) {
    const msg = data.error_description || data.error || `HTTP ${res.status}`;
    throw new Error(`Authentication failed: ${msg}`);
  }

  return {
    accessToken: data.access_token,
    tokenType:   data.token_type || 'Bearer',
    expiresIn:   data.expires_in || 3600,
  };
}

// ─── REST helper ─────────────────────────────────────────────────────────────

async function restGet(path, accessToken, params = {}) {
  const url = new URL(`${API_BASE}${path}`, window.location.origin);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

  const res = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type':  'application/json',
      'Accept':        'application/json',
    },
  });

  if (res.status === 401) throw new Error('Session expired — please re-authenticate.');
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API error ${res.status}: ${text.slice(0, 200)}`);
  }

  return res.json();
}

// ─── Step 2: GET /DataEntry/tsLanding → Batch IDs ───────────────────────────

export async function fetchTsLanding(accessToken, params = {}) {
  /*
   * Returns a list of batch records. Each batch has a BatchID like "TSNonBatch00001".
   * params can include: Employee, pageSize, page, etc.
   */
  const data = await restGet('/DataEntry/tsLanding', accessToken, params);
  // Vantagepoint returns either an array or an object with a Data property
  return Array.isArray(data) ? data : (data?.Data ?? data?.value ?? []);
}

// ─── Step 3: GET /DataEntry/tsMaster/{batchId} → Employee + Status ──────────

export async function fetchTsMaster(accessToken, batchId) {
  /*
   * Returns master info for a batch:
   * { Employee, Status, Posted, PeriodEnd, ... }
   */
  const data = await restGet(`/DataEntry/tsMaster/${encodeURIComponent(batchId)}`, accessToken);
  // Could be an array (multi-row) or single object
  return Array.isArray(data) ? data[0] : (data?.Data?.[0] ?? data);
}

// ─── Step 4: GET /DataEntry/tsDetail/{batchId} → Hours per Day ───────────────

export async function fetchTsDetail(accessToken, batchId) {
  /*
   * Returns detail rows:
   * [{ TransDate, RegHrs, OvtHrs, WBS1, LaborCode, ... }]
   */
  const data = await restGet(`/DataEntry/tsDetail/${encodeURIComponent(batchId)}`, accessToken);
  return Array.isArray(data) ? data : (data?.Data ?? data?.value ?? []);
}

// ─── Full Orchestrated 4-Step Flow ───────────────────────────────────────────

export async function fetchFullTimesheet(
  { employeeId, fromDate, toDate },
  settings,
  onStepUpdate
) {
  const results = {
    employee:  null,
    batches:   [],
    entries:   [],
    summary:   {},
    rawMaster: null,
  };

  // ── Step 1: Authenticate ─────────────────────────────────────────────────
  onStepUpdate('auth', 'active');
  let accessToken = getAccessToken();
  const tokenExpired = settings.tokenExpiry && settings.tokenExpiry < Date.now();
  if (tokenExpired) {
    clearAccessToken();
    accessToken = '';
  }

  // Re-authenticate if no token saved
  if (!accessToken) {
    if (!settings.username || !settings.password) {
      throw new Error('No active session. Open Settings and provide username/password to authenticate.');
    }
    try {
      const auth = await authenticate(settings);
      accessToken = auth.accessToken;
      setAccessToken(accessToken);
      saveSettings({ ...settings, tokenExpiry: Date.now() + (auth.expiresIn || 3600) * 1000 });
    } catch (e) {
      onStepUpdate('auth', 'error');
      throw e;
    }
  }
  onStepUpdate('auth', 'done');

  // ── Step 2: Fetch Timesheet Batches (tsLanding) ───────────────────────────
  onStepUpdate('landing', 'active');
  try {
    const queryParams = { pageSize: 100 };
    if (employeeId) queryParams.Employee = employeeId;
    results.batches = await fetchTsLanding(accessToken, queryParams);
    onStepUpdate('landing', 'done');
  } catch (e) {
    onStepUpdate('landing', 'error');
    if (e.message.includes('expired')) clearAccessToken();
    throw new Error(`tsLanding failed: ${e.message}`, { cause: e });
  }

  if (results.batches.length === 0) {
    results.summary = buildSummary([], fromDate, toDate);
    onStepUpdate('master', 'done');
    onStepUpdate('detail', 'done');
    return results;
  }

  // ── Step 3+4: For each batch → tsMaster + tsDetail ───────────────────────
  onStepUpdate('master', 'active');
  const allEntries = [];

  for (const batch of results.batches) {
    // Determine batch ID — Vantagepoint uses different field names
    const batchId = batch.Batch || batch.BatchID || batch.TsBatch || batch.Key || batch.batchID;
    if (!batchId) continue;

    try {
      // Step 3 – Master (employee info for this batch)
      const master = await fetchTsMaster(accessToken, batchId);
      if (!results.rawMaster) results.rawMaster = master;

      const batchEmployee  = master?.Employee || employeeId;
      const batchStatus    = master?.Status   || '';
      const batchPosted    = master?.Posted   || '';
      const batchPeriodEnd = master?.PeriodEnd || master?.EndDate || '';

      // Only include batches for the requested employee (if specified)
      if (employeeId && batchEmployee && batchEmployee !== employeeId) continue;

      onStepUpdate('master', 'done');
      onStepUpdate('detail', 'active');

      // Step 4 – Detail (actual hours)
      const details = await fetchTsDetail(accessToken, batchId);

      details.forEach(row => {
        allEntries.push(normaliseEntry(row, {
          Batch:       batchId,
          Employee:    batchEmployee,
          Status:      batchStatus,
          Posted:      batchPosted,
          PeriodEnd:   batchPeriodEnd,
        }));
      });

    } catch (e) {
      console.warn(`Skipping batch ${batchId}:`, e.message);
    }
  }

  onStepUpdate('detail', 'done');

  // ── Filter by date ────────────────────────────────────────────────────────
  let filtered = allEntries;
  if (fromDate || toDate) filtered = filterEntriesByDate(allEntries, fromDate, toDate);

  results.employee = { Employee: employeeId };
  results.entries  = filtered;
  results.summary  = buildSummary(filtered, fromDate, toDate);

  return results;
}

// ─── Normalise Entry ──────────────────────────────────────────────────────────

function normaliseEntry(raw, batchMeta = {}) {
  return {
    _raw:       raw,
    // Date
    TransDate:  raw.TransDate  || raw.Date      || raw.WorkDate  || '',
    PeriodEnd:  batchMeta.PeriodEnd || raw.PeriodEnd || '',
    // Employee
    Employee:   raw.Employee   || batchMeta.Employee || '',
    // Batch
    Batch:      batchMeta.Batch || raw.Batch || '',
    // Project
    WBS1:       raw.WBS1       || raw.Project   || raw.Wbs1     || '',
    WBS1Name:   raw.WBS1Desc   || raw.WBS1Name  || raw.ProjectName || '',
    WBS2:       raw.WBS2       || raw.Phase     || '',
    WBS3:       raw.WBS3       || raw.Task      || '',
    ClientName: raw.ClientName || raw.Client    || '',
    LaborCode:  raw.LC         || raw.LaborCode || '',
    // Hours — Deltek REST uses RegHrs / OvtHrs
    RegHours:   parseFloat(raw.RegHrs   ?? raw.RegHours   ?? raw.Hours  ?? 0),
    OvtHours:   parseFloat(raw.OvtHrs   ?? raw.OvtHours   ?? raw.OTHours ?? 0),
    // Status
    Status:     batchMeta.Status || raw.Status || '',
    Posted:     batchMeta.Posted || raw.Posted || '',
    StatusDesc: raw.StatusDesc  || '',
    Note:       raw.Note        || raw.Comment || raw.Memo || '',
  };
}

// ─── Date Utilities ───────────────────────────────────────────────────────────

function parseDate(str) {
  if (!str) return null;
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

function filterEntriesByDate(entries, fromDate, toDate) {
  const from = fromDate ? new Date(fromDate) : null;
  const to   = toDate   ? new Date(toDate)   : null;
  if (to) to.setHours(23, 59, 59, 999);
  return entries.filter(e => {
    const d = parseDate(e.TransDate);
    if (!d) return true;
    if (from && d < from) return false;
    if (to   && d > to)   return false;
    return true;
  });
}

export function buildSummary(entries, fromDate, toDate) {
  const from = fromDate ? new Date(fromDate) : null;
  const to   = toDate   ? new Date(toDate)   : null;
  const totalDays = from && to ? countBusinessDays(from, to) : null;

  const filledDates = new Set(
    entries.map(e => { const d = parseDate(e.TransDate); return d ? d.toDateString() : null; }).filter(Boolean)
  );

  const filledDays    = filledDates.size;
  const missingDays   = totalDays !== null ? Math.max(0, totalDays - filledDays) : null;
  const totalHours    = entries.reduce((s, e) => s + (e.RegHours || 0) + (e.OvtHours || 0), 0);
  const attendancePct = totalDays ? Math.round((filledDays / totalDays) * 100) : 0;

  return { totalDays, filledDays, missingDays, totalHours, attendancePct };
}

function countBusinessDays(from, to) {
  let count = 0;
  const cur = new Date(from); cur.setHours(0, 0, 0, 0);
  const end = new Date(to);   end.setHours(0, 0, 0, 0);
  while (cur <= end) {
    const d = cur.getDay();
    if (d !== 0 && d !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

export function buildDayCalendar(entries, fromDate, toDate) {
  const from = fromDate ? new Date(fromDate) : null;
  const to   = toDate   ? new Date(toDate)   : null;

  const entryMap = {};
  entries.forEach(e => {
    const d = parseDate(e.TransDate);
    if (!d) return;
    const key = d.toDateString();
    if (!entryMap[key]) entryMap[key] = [];
    entryMap[key].push(e);
  });

  if (!from || !to) {
    return Object.entries(entryMap).map(([key, dayEntries]) => {
      const date  = new Date(key);
      const hours = dayEntries.reduce((s, e) => s + (e.RegHours || 0) + (e.OvtHours || 0), 0);
      return { date, entries: dayEntries, hours, status: hours >= 8 ? 'submitted' : 'partial' };
    }).sort((a, b) => a.date - b.date);
  }

  const days = [];
  const cur  = new Date(from); cur.setHours(0, 0, 0, 0);
  const end  = new Date(to);   end.setHours(0, 0, 0, 0);

  while (cur <= end) {
    if (cur.getDay() !== 0 && cur.getDay() !== 6) {
      const key        = cur.toDateString();
      const dayEntries = entryMap[key] || [];
      const hours      = dayEntries.reduce((s, e) => s + (e.RegHours || 0) + (e.OvtHours || 0), 0);
      days.push({
        date:    new Date(cur),
        entries: dayEntries,
        hours,
        status:  dayEntries.length === 0 ? 'missing' : hours >= 8 ? 'submitted' : 'partial',
      });
    }
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

// ─── Mock Data (Demo Mode) ────────────────────────────────────────────────────

export function generateMockData(employeeId, fromDate, toDate) {
  const projects = [
    { wbs: '20080AR0.079', name: 'Luna Project AB1',    client: 'Grand Canyon Co.' },
    { wbs: '20081BC1.002', name: 'Database Migration',  client: 'Stellar Corp.' },
    { wbs: '20082DE2.045', name: 'UI Redesign Phase 2', client: 'Luminous Curator' },
    { wbs: '20083FG3.011', name: 'Client QA Review',    client: 'Apex Solutions' },
    { wbs: '20084HI4.033', name: 'API Integration',     client: 'TechBridge Inc.' },
  ];
  const batchIds = ['TSNonBatch00001', 'TSNonBatch00002'];
  const from    = fromDate ? new Date(fromDate) : new Date(Date.now() - 14 * 86400000);
  const to      = toDate   ? new Date(toDate)   : new Date();
  const entries = [];
  const cur     = new Date(from);
  let   bIdx    = 0;

  while (cur <= to) {
    if (cur.getDay() !== 0 && cur.getDay() !== 6 && Math.random() > 0.15) {
      const proj  = projects[Math.floor(Math.random() * projects.length)];
      const hours = [6, 7, 8, 8, 8.5][Math.floor(Math.random() * 5)];
      entries.push({
        _raw:       {},
        Batch:      batchIds[bIdx % 2],
        Employee:   employeeId || '000000002',
        TransDate:  cur.toISOString().slice(0, 10),
        WBS1:       proj.wbs,
        WBS1Name:   proj.name,
        ClientName: proj.client,
        LaborCode:  '100',
        RegHours:   hours,
        OvtHours:   0,
        Status:     'N',
        Posted:     'N',
        StatusDesc: 'Unposted',
        Note:       '',
      });
    }
    cur.setDate(cur.getDate() + 1);
    bIdx++;
  }

  return {
    employee: { Employee: employeeId || '000000002', Status: 'A' },
    batches:  batchIds.map(b => ({ Batch: b })),
    rawMaster: {
      Employee:  employeeId || '000000002',
      Status:    'N',
      Posted:    'N',
      PeriodEnd: toDate || new Date().toISOString().slice(0, 10),
    },
    entries,
    summary: buildSummary(entries, fromDate, toDate),
  };
}
