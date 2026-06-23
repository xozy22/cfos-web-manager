// cFOS-GUI Proxy-Server
// Leitet Anfragen des Frontends an die cFOS REST-API (FortiOS CMDB) weiter,
// injiziert den Bearer-Token serverseitig und behandelt selbstsignierte Zertifikate.

import express from 'express';
import cookieParser from 'cookie-parser';
import { Agent, fetch as undiciFetch } from 'undici';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync } from 'node:fs';
import { createDemoStore } from './demo.js';
import { connectionStore, toPublic } from './store.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// .env optional laden (Node >= 20.12)
try {
  if (existsSync(join(__dirname, '.env'))) process.loadEnvFile(join(__dirname, '.env'));
} catch {
  /* ignorieren */
}

const PORT = Number(process.env.PORT) || 4000;
// CMDB-Schema-Dump als Fallback (wenn keine Live-Verbindung) und Grundlage des Demo-Modus.
const SCHEMA_FILE = process.env.CFOS_SCHEMA_FILE
  ? join(process.env.CFOS_SCHEMA_FILE)
  : join(__dirname, 'cfos-api-schema.json');

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

// ---------------------------------------------------------------------------
// Session-Verwaltung (in-memory). Der API-Key bleibt serverseitig.
// ---------------------------------------------------------------------------
/** @type {Map<string, {host:string, apiKey:string, verifyTls:boolean, info:any}>} */
const sessions = new Map();
const COOKIE = 'cfos_sid';

// TLS-Agents gecacht je nach Verify-Modus
const agentInsecure = new Agent({ connect: { rejectUnauthorized: false } });
const agentSecure = new Agent({ connect: { rejectUnauthorized: true } });

function getSession(req) {
  const sid = req.cookies?.[COOKIE];
  if (sid && sessions.has(sid)) return { sid, ...sessions.get(sid) };
  return null;
}

// Optionale Vorbelegung aus .env -> automatische Default-Session
function bootstrapEnvSession() {
  if (process.env.CFOS_HOST && process.env.CFOS_API_KEY) {
    const sid = 'env-default';
    sessions.set(sid, {
      host: process.env.CFOS_HOST,
      apiKey: process.env.CFOS_API_KEY,
      verifyTls: process.env.CFOS_VERIFY_TLS === 'true',
      info: null,
    });
    console.log(`[cfos-gui] Vorkonfigurierte Verbindung zu ${process.env.CFOS_HOST} geladen.`);
  }
}
bootstrapEnvSession();

// ---------------------------------------------------------------------------
// Low-Level-Aufruf an cFOS
// ---------------------------------------------------------------------------
function normalizeHost(host) {
  let h = String(host || '').trim();
  h = h.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return h;
}

async function callCfos(conn, apiPath, { method = 'GET', body, query } = {}) {
  const host = normalizeHost(conn.host);
  const url = new URL(`https://${host}/api/v2/${apiPath.replace(/^\/+/, '')}`);
  if (query) for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  const res = await undiciFetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${conn.apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    dispatcher: conn.verifyTls ? agentSecure : agentInsecure,
    // cFOS kann je nach Last etwas brauchen
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  return { status: res.status, ok: res.ok, data };
}

// ---------------------------------------------------------------------------
// Verbindungs-Endpunkte
// ---------------------------------------------------------------------------

// Demo-Modus (Host "demo") – simuliert cFOS komplett im Speicher
let demoStore = null;
async function ensureDemoStore() {
  if (!demoStore) demoStore = createDemoStore(await loadLocalSchema());
  return demoStore;
}

// Verbindung testen: Systemstatus, sonst Fallback auf CMDB-Wurzel.
// Gibt das Info-Objekt zurueck oder wirft einen Fehler mit .status/.detail.
async function testConnection(conn) {
  const status = await callCfos(conn, 'monitor/system/status').catch(() => null);
  if (status && status.ok) return status.data?.results ?? status.data ?? null;
  const glob = await callCfos(conn, 'cmdb/system/global');
  if (!glob.ok) {
    const e = new Error('Authentifizierung fehlgeschlagen oder Host nicht erreichbar');
    e.status = glob.status === 401 || glob.status === 403 ? 401 : 502;
    e.detail = glob.data;
    throw e;
  }
  return { source: 'cmdb/system/global' };
}

function startSession(res, conn) {
  const sid = randomUUID();
  sessions.set(sid, conn);
  res.cookie(COOKIE, sid, { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 12 });
}

function sessionResponse(conn) {
  return {
    connected: true,
    host: conn.host,
    verifyTls: conn.verifyTls,
    demo: !!conn.demo,
    info: conn.info,
    connectionId: conn.connectionId ?? null,
    connectionName: conn.connectionName ?? null,
  };
}

// Gemeinsame Verbindungslogik (Ad-hoc und Profil)
async function connectWith(res, { host, apiKey, verifyTls, connectionId = null, connectionName = null }) {
  if (normalizeHost(host).toLowerCase() === 'demo') {
    await ensureDemoStore();
    const conn = {
      host: 'demo', apiKey: 'demo', verifyTls: false, demo: true,
      info: { hostname: 'cFOS-Demo', version: 'v7.2.2', demo: true },
      connectionId, connectionName: connectionName ?? 'Demo',
    };
    startSession(res, conn);
    return res.json(sessionResponse(conn));
  }
  if (!apiKey) return res.status(400).json({ error: 'apiKey ist erforderlich' });
  const conn = { host: normalizeHost(host), apiKey, verifyTls: !!verifyTls, info: null, connectionId, connectionName };
  try {
    conn.info = await testConnection(conn);
    startSession(res, conn);
    if (connectionId) connectionStore.touch(connectionId);
    return res.json(sessionResponse(conn));
  } catch (err) {
    return res.status(err.status || 502).json({
      error: err.message || 'Verbindung zu cFOS fehlgeschlagen',
      detail: err.detail ?? String(err?.message || err),
    });
  }
}

// Ad-hoc-Verbindung (optional als Profil speichern)
app.post('/api/connect', async (req, res) => {
  const { host, apiKey, verifyTls = false, save = false, name } = req.body || {};
  if (!host) return res.status(400).json({ error: 'host ist erforderlich' });

  const isDemo = normalizeHost(host).toLowerCase() === 'demo';
  let connectionId = null;
  let connectionName = name?.trim() || null;
  if (save && !isDemo && apiKey) {
    const p = connectionStore.create({ name, host, apiKey, verifyTls });
    connectionId = p.id;
    connectionName = p.name;
  }
  return connectWith(res, { host, apiKey, verifyTls, connectionId, connectionName });
});

// --- Gespeicherte Verbindungen (Profile) ---------------------------------
app.get('/api/connections', (req, res) => {
  res.json({ connections: connectionStore.listPublic() });
});

app.post('/api/connections', (req, res) => {
  const { name, host, apiKey, verifyTls = false } = req.body || {};
  if (!host || !apiKey) return res.status(400).json({ error: 'host und apiKey sind erforderlich' });
  const p = connectionStore.create({ name, host, apiKey, verifyTls });
  res.status(201).json(toPublic(p));
});

app.put('/api/connections/:id', (req, res) => {
  const p = connectionStore.update(req.params.id, req.body || {});
  if (!p) return res.status(404).json({ error: 'Profil nicht gefunden' });
  res.json(toPublic(p));
});

app.delete('/api/connections/:id', (req, res) => {
  const ok = connectionStore.remove(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Profil nicht gefunden' });
  res.json({ deleted: true });
});

// Mit gespeichertem Profil verbinden
app.post('/api/connections/:id/connect', async (req, res) => {
  const p = connectionStore.get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Profil nicht gefunden' });
  return connectWith(res, {
    host: p.host, apiKey: p.apiKey, verifyTls: p.verifyTls,
    connectionId: p.id, connectionName: p.name,
  });
});

// Aktuellen Verbindungsstatus abfragen
app.get('/api/session', (req, res) => {
  const s = getSession(req);
  if (!s) return res.json({ connected: false });
  return res.json({
    connected: true,
    host: s.host,
    verifyTls: s.verifyTls,
    demo: !!s.demo,
    info: s.info,
    connectionId: s.connectionId ?? null,
    connectionName: s.connectionName ?? null,
  });
});

// Verbindung trennen
app.post('/api/disconnect', (req, res) => {
  const s = getSession(req);
  if (s) sessions.delete(s.sid);
  res.clearCookie(COOKIE);
  res.json({ connected: false });
});

// ---------------------------------------------------------------------------
// Schema bereitstellen (live von cFOS, Fallback auf lokale Datei)
// ---------------------------------------------------------------------------
let cachedLocalSchema = null;
async function loadLocalSchema() {
  if (cachedLocalSchema) return cachedLocalSchema;
  const raw = await readFile(SCHEMA_FILE, 'utf8');
  cachedLocalSchema = JSON.parse(raw);
  return cachedLocalSchema;
}

app.get('/api/schema', async (req, res) => {
  const s = getSession(req);
  // Live versuchen
  if (s) {
    try {
      const live = await callCfos(s, 'cmdb/', { query: { action: 'schema' } });
      if (live.ok && live.data?.results) {
        return res.json({ source: 'live', ...live.data });
      }
    } catch {
      /* Fallback unten */
    }
  }
  try {
    const local = await loadLocalSchema();
    return res.json({ source: 'local', ...local });
  } catch (err) {
    return res.status(500).json({ error: 'Schema konnte nicht geladen werden', detail: String(err) });
  }
});

// ---------------------------------------------------------------------------
// Generischer Proxy: /api/cfos/<rest>  ->  https://host/api/v2/<rest>
// ---------------------------------------------------------------------------
app.all('/api/cfos/*', async (req, res) => {
  const s = getSession(req);
  if (!s) return res.status(401).json({ error: 'Nicht verbunden' });

  const apiPath = req.params[0]; // alles nach /api/cfos/
  const query = {};
  for (const [k, v] of Object.entries(req.query)) query[k] = v;

  // Demo-Modus: aus dem In-Memory-Store bedienen
  if (s.demo) {
    const store = await ensureDemoStore();
    const result = store.handle(req.method, apiPath, req.body);
    return res.status(result.status).json(result.data);
  }

  try {
    const result = await callCfos(s, apiPath, {
      method: req.method,
      body: buildCfosBody(req, apiPath),
      query,
    });
    return res.status(result.status).json(result.data);
  } catch (err) {
    return res.status(502).json({
      error: 'Proxy-Fehler beim Zugriff auf cFOS',
      detail: String(err?.message || err),
    });
  }
});

// cFOS CMDB erwartet Schreib-Bodies im Format { data: {...} }.
// Das Frontend sendet den rohen Datensatz; hier wird er gewrappt.
// Action-Aufrufe (z. B. ?action=move) sind ausgenommen.
function buildCfosBody(req, apiPath) {
  if (!['POST', 'PUT', 'PATCH'].includes(req.method)) return undefined;
  const raw = req.body;
  if (!raw || (typeof raw === 'object' && Object.keys(raw).length === 0)) return undefined;
  const isCmdb = apiPath.startsWith('cmdb/');
  if (isCmdb && !req.query.action) {
    // Schon gewrappt? (defensiv) sonst wrappen
    return 'data' in raw && Object.keys(raw).length === 1 ? raw : { data: raw };
  }
  return raw;
}

// ---------------------------------------------------------------------------
// Statisches Frontend in Produktion ausliefern (web/dist)
// ---------------------------------------------------------------------------
const distDir = join(__dirname, '..', 'web', 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => res.sendFile(join(distDir, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`[cfos-gui] Proxy-Server laeuft auf http://localhost:${PORT}`);
  if (!existsSync(distDir)) {
    console.log('[cfos-gui] Frontend-Build nicht gefunden – im Dev-Modus uebernimmt Vite das Ausliefern.');
  }
});
