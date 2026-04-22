import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 8787);

const deltekHost = process.env.DELTEK_HOST || 'https://axleinfo.deltekfirst.com';
const deltekApiPrefix = process.env.DELTEK_API_PREFIX || '/AxleInfo/api';
const deltekTokenPath = process.env.DELTEK_TOKEN_PATH || '/AxleInfo/token';
const clientId = process.env.DELTEK_CLIENT_ID || '';
const clientSecret = process.env.DELTEK_CLIENT_SECRET || '';

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/token', async (req, res) => {
  const { username, password, database, grantType = 'password', integrated = 'N' } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ error: 'username and password are required.' });
  }
  if (!clientId || !clientSecret) {
    return res.status(500).json({ error: 'Server Deltek credentials are not configured.' });
  }

  try {
    const body = new URLSearchParams({
      Username: username,
      Password: password,
      grant_type: grantType,
      Integrated: integrated,
      database: database || '',
      Client_Id: clientId,
      client_secret: clientSecret,
    });

    const upstreamResponse = await fetch(`${deltekHost}${deltekTokenPath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    const payload = await upstreamResponse.json().catch(() => ({}));
    if (!upstreamResponse.ok) {
      const message = payload.error_description || payload.error || `Authentication failed (${upstreamResponse.status})`;
      return res.status(upstreamResponse.status).json({ error: message });
    }

    return res.json(payload);
  } catch {
    return res.status(502).json({ error: 'Unable to reach Deltek token endpoint.' });
  }
});

app.use('/api/deltek', async (req, res) => {
  const subPath = req.path || '';
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  const url = `${deltekHost}${deltekApiPrefix}${subPath}${query}`;

  try {
    const headers = {
      Accept: req.headers.accept || 'application/json',
    };
    if (req.headers.authorization) {
      headers.Authorization = req.headers.authorization;
    }

    const upstreamResponse = await fetch(url, {
      method: req.method,
      headers,
    });

    const contentType = upstreamResponse.headers.get('content-type') || 'application/json';
    const rawBody = await upstreamResponse.text();
    res.status(upstreamResponse.status);
    res.setHeader('Content-Type', contentType);
    return res.send(rawBody);
  } catch {
    return res.status(502).json({ error: 'Unable to reach Deltek API endpoint.' });
  }
});

app.listen(port, () => {
  console.log(`Deltek proxy server running on http://localhost:${port}`);
});
