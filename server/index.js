import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 8787);

const deltekHost = process.env.DELTEK_HOST || 'https://axleinfo.deltekfirst.com';
const appPrefix = process.env.DELTEK_APP_PREFIX || '/AxleInfo';
const deltekTokenPath = process.env.DELTEK_TOKEN_PATH || '/AxleInfo/api/token';
const clientId = process.env.DELTEK_CLIENT_ID || '';
const clientSecret = process.env.DELTEK_CLIENT_SECRET || '';

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

function normalizeCredentials(input = {}) {
  const usernameRaw = input.username ?? input.Username ?? input.userName ?? '';
  const passwordRaw = input.password ?? input.Password ?? '';
  const databaseRaw = input.database ?? input.Database ?? '';

  return {
    username: String(usernameRaw).trim(),
    password: String(passwordRaw),
    database: String(databaseRaw).trim(),
  };
}

function missingCredentialFields(credentials) {
  const missing = [];
  if (!credentials.username) missing.push('username');
  if (!credentials.password) missing.push('password');
  if (!credentials.database) missing.push('database');
  return missing;
}

app.post('/api/login', async (req, res) => {
  const { username, password, database } = normalizeCredentials(req.body);
  const missing = missingCredentialFields({ username, password, database });
  if (missing.length) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }

  try {
    const upstreamResponse = await fetch(`${deltekHost}${appPrefix}/login/authenticate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        UserID: username,
        Username: username,
        Password: password,
        Database: database,
      }),
    });
    const payload = await upstreamResponse.json().catch(() => ({}));
    if (!upstreamResponse.ok) {
      const message = payload.Message || payload.error || `Authentication failed (${upstreamResponse.status})`;
      return res.status(upstreamResponse.status).json({ error: message });
    }

    return res.json(payload);
  } catch {
    return res.status(502).json({ error: 'Unable to reach Deltek login endpoint.' });
  }
});

app.post('/api/access-token', async (req, res) => {
  const { username, password, database } = normalizeCredentials(req.body);
  const missing = missingCredentialFields({ username, password, database });
  if (missing.length) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }
  if (!clientId || !clientSecret) {
    return res.status(500).json({ error: 'Server Deltek client credentials are not configured.' });
  }

  try {
    const body = new URLSearchParams({
      username,
      Password: password,
      grant_type: 'password',
      Integrated: 'N',
      database,
      ClientId: clientId,
      Client_Id: clientId,
      client_secret: clientSecret,
    });
    const tokenUrl = `${deltekHost}${deltekTokenPath}`;
    const upstreamResponse = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const raw = await upstreamResponse.text();
    let payload = {};
    try {
      payload = raw ? JSON.parse(raw) : {};
    } catch {
      payload = {};
    }
    if (!upstreamResponse.ok) {
      const fallback = raw
        ? `Upstream returned non-JSON response: ${raw.slice(0, 160)}`
        : `Access token request failed (${upstreamResponse.status})`;
      const message = payload.error_description || payload.error || payload.Message || fallback;
      return res.status(upstreamResponse.status).json({
        error: message,
        endpoint: deltekTokenPath,
        method: 'POST',
        host: deltekHost,
      });
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return res.status(502).json({
        error: `Unexpected non-JSON success response from token endpoint: ${raw.slice(0, 160)}`,
      });
    }

    return res.json(payload);
  } catch {
    return res.status(502).json({ error: 'Unable to reach Deltek access-token endpoint.' });
  }
});

app.get('/api/employees', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization Bearer token is required.' });
  }

  try {
    const upstreamResponse = await fetch(`${deltekHost}${appPrefix}/api/employee`, {
      method: 'GET',
      headers: {
        Authorization: authHeader,
        Accept: 'application/json',
      },
    });
    const payload = await upstreamResponse.text();
    const contentType = upstreamResponse.headers.get('content-type') || 'application/json';
    res.status(upstreamResponse.status);
    res.setHeader('Content-Type', contentType);
    return res.send(payload);
  } catch {
    return res.status(502).json({ error: 'Unable to reach Deltek employee endpoint.' });
  }
});

app.all('/api/timesheet', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const tokenHeader = req.headers.token || '';
  
  // If Token header is used (from Postman), we pass it as-is.
  // If Authorization is used, we respect the Bearer format.
  const headers = {
    'Accept': 'application/json, text/plain, */*',
  };

  if (tokenHeader) {
    headers['Token'] = tokenHeader;
  } else if (authHeader) {
    headers['Authorization'] = authHeader;
  } else {
    return res.status(401).json({ error: 'Authorization token (Bearer or Token header) is required.' });
  }

  const { startDate, endDate, employee, company } = req.query;
  if (!startDate || !endDate || !employee || !company) {
    return res.status(400).json({
      error: 'startDate, endDate, employee and company query params are required.',
    });
  }

  try {
    const url = new URL(`${deltekHost}${appPrefix}/app/personal/GetTimesheetByEmployee`);
    Object.entries({
      startDate,
      endDate,
      employee,
      company,
    }).forEach(([key, value]) => url.searchParams.set(key, String(value)));

    const upstreamResponse = await fetch(url.toString(), {
      method: 'GET',
      headers: headers,
    });
    const payload = await upstreamResponse.text();
    const contentType = upstreamResponse.headers.get('content-type') || 'application/json';
    res.status(upstreamResponse.status);
    res.setHeader('Content-Type', contentType);
    return res.send(payload);
  } catch {
    return res.status(502).json({ error: 'Unable to reach Deltek timesheet endpoint.' });
  }
});

app.listen(port, () => {
  console.log(`Deltek proxy server running on http://localhost:${port}`);
});
