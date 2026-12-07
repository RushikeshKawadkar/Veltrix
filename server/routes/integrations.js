import crypto from 'crypto';
import { Router } from 'express';

const router = Router();

// Server-side CSRF states & session token map (never exposed to client JS)
const pendingOAuthStates = new Map();
const connectedSessions = new Map();

const INTEGRATION_DEFS = [
  {
    id: 'google-drive',
    name: 'Google Drive',
    category: 'Cloud Storage',
    description: 'Import Docs, Sheets, PDFs, and slides directly from Drive.',
    clientIdEnv: 'GOOGLE_DRIVE_CLIENT_ID',
    clientSecretEnv: 'GOOGLE_DRIVE_CLIENT_SECRET',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'https://www.googleapis.com/auth/drive.readonly',
  },
  {
    id: 'github',
    name: 'GitHub',
    category: 'Code & Repositories',
    description: 'Attach repository files, issues, and pull requests for code analysis.',
    clientIdEnv: 'GITHUB_OAUTH_CLIENT_ID',
    clientSecretEnv: 'GITHUB_OAUTH_CLIENT_SECRET',
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    scope: 'read:user repo',
  },
  {
    id: 'onedrive',
    name: 'OneDrive',
    category: 'Cloud Storage',
    description: 'Access Word, Excel, and PDF files stored in Microsoft OneDrive.',
    clientIdEnv: 'ONEDRIVE_CLIENT_ID',
    clientSecretEnv: 'ONEDRIVE_CLIENT_SECRET',
    authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scope: 'Files.Read offline_access',
  },
  {
    id: 'dropbox',
    name: 'Dropbox',
    category: 'Cloud Storage',
    description: 'Browse and attach synced documents and datasets from Dropbox.',
    clientIdEnv: 'DROPBOX_CLIENT_ID',
    clientSecretEnv: 'DROPBOX_CLIENT_SECRET',
    authUrl: 'https://www.dropbox.com/oauth2/authorize',
    tokenUrl: 'https://api.dropboxapi.com/oauth2/token',
    scope: 'files.content.read',
  },
  {
    id: 'notion',
    name: 'Notion',
    category: 'Knowledge Base',
    description: 'Reference Notion pages and workspace knowledge bases.',
    clientIdEnv: 'NOTION_CLIENT_ID',
    clientSecretEnv: 'NOTION_CLIENT_SECRET',
    authUrl: 'https://api.notion.com/v1/oauth/authorize',
    tokenUrl: 'https://api.notion.com/v1/oauth/token',
    scope: '',
  },
];

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const result = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function getOrCreateSessionId(req, res) {
  const cookies = parseCookies(req);
  let sid = cookies.veltrix_sid;
  if (!sid || !/^[a-f0-9]{32}$/.test(sid)) {
    sid = crypto.randomBytes(16).toString('hex');
    res.cookie('veltrix_sid', sid, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
  return sid;
}

function getIntegrationCredentials(def) {
  const clientId = process.env[def.clientIdEnv]?.trim() || '';
  const clientSecret = process.env[def.clientSecretEnv]?.trim() || '';
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

function buildCallbackUrl(req, integrationId) {
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return `${proto}://${host}/api/integrations/${encodeURIComponent(integrationId)}/callback`;
}

router.get('/', (req, res) => {
  const cookies = parseCookies(req);
  const sid = cookies.veltrix_sid;
  const sessionMap = (sid && connectedSessions.get(sid)) || new Map();

  const apps = INTEGRATION_DEFS.map((def) => {
    const { configured } = getIntegrationCredentials(def);
    const connectedEntry = sessionMap.get(def.id);
    const connected = Boolean(configured && connectedEntry?.accessToken);

    let status = 'unavailable';
    if (connected) status = 'connected';
    else if (configured) status = 'ready';

    return {
      id: def.id,
      name: def.name,
      category: def.category,
      description: def.description,
      configured,
      connected,
      status,
      connectedAccount: connectedEntry?.accountLabel || null,
      requiredEnvKeys: [def.clientIdEnv, def.clientSecretEnv],
    };
  });

  res.json({ integrations: apps });
});

router.get('/:id/auth', (req, res) => {
  const def = INTEGRATION_DEFS.find((item) => item.id === req.params.id);
  if (!def) {
    return res.status(404).json({
      error: { code: 'INTEGRATION_NOT_FOUND', message: 'Unknown app integration.' },
    });
  }

  const { clientId, configured } = getIntegrationCredentials(def);
  if (!configured) {
    return res.status(400).json({
      error: {
        code: 'OAUTH_NOT_CONFIGURED',
        message: `${def.name} OAuth is not configured on the server. Add ${def.clientIdEnv} and ${def.clientSecretEnv} to server/.env to enable secure OAuth connections.`,
      },
    });
  }

  const sid = getOrCreateSessionId(req, res);
  const state = crypto.randomBytes(24).toString('hex');
  pendingOAuthStates.set(state, {
    sid,
    integrationId: def.id,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });

  const redirectUri = buildCallbackUrl(req, def.id);
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    state,
  });
  if (def.scope) params.set('scope', def.scope);
  if (def.id === 'google-drive') params.set('access_type', 'offline');
  if (def.id === 'notion') params.set('owner', 'user');

  return res.json({
    authUrl: `${def.authUrl}?${params.toString()}`,
  });
});

router.get('/:id/callback', async (req, res) => {
  const def = INTEGRATION_DEFS.find((item) => item.id === req.params.id);
  const { code, state, error } = req.query;

  if (error || !code || !state || !def) {
    return res.status(400).send('OAuth authorization was cancelled or invalid.');
  }

  const stateRecord = pendingOAuthStates.get(String(state));
  pendingOAuthStates.delete(String(state));

  if (!stateRecord || stateRecord.integrationId !== def.id || stateRecord.expiresAt < Date.now()) {
    return res.status(400).send('OAuth state expired or invalid.');
  }

  const { clientId, clientSecret, configured } = getIntegrationCredentials(def);
  if (!configured) {
    return res.status(400).send('Integration OAuth credentials missing.');
  }

  try {
    const redirectUri = buildCallbackUrl(req, def.id);
    const headers = {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    };

    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code: String(code),
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    });

    if (def.id === 'notion') {
      const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      headers.Authorization = `Basic ${basic}`;
    }

    const tokenRes = await fetch(def.tokenUrl, {
      method: 'POST',
      headers,
      body: body.toString(),
    });
    const tokenData = await tokenRes.json().catch(() => null);

    if (!tokenRes.ok || !tokenData?.access_token) {
      return res.status(502).send(`Failed to complete ${def.name} OAuth token exchange.`);
    }

    let sessionMap = connectedSessions.get(stateRecord.sid);
    if (!sessionMap) {
      sessionMap = new Map();
      connectedSessions.set(stateRecord.sid, sessionMap);
    }
    sessionMap.set(def.id, {
      accessToken: tokenData.access_token,
      connectedAt: new Date().toISOString(),
      accountLabel: 'Connected via OAuth',
    });

    return res.redirect('/?connected=' + encodeURIComponent(def.id));
  } catch {
    return res.status(500).send(`Unexpected error during ${def.name} OAuth callback.`);
  }
});

router.post('/:id/disconnect', (req, res) => {
  const cookies = parseCookies(req);
  const sid = cookies.veltrix_sid;
  if (sid && connectedSessions.has(sid)) {
    connectedSessions.get(sid).delete(req.params.id);
  }
  res.json({ disconnected: true, id: req.params.id });
});

export default router;
