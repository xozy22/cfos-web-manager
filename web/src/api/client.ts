// Low-Level-API-Client gegen den lokalen Proxy-Server (/api/*)

import type { SchemaResponse } from '../schema/types';

export interface ConnectionInfo {
  connected: boolean;
  host?: string;
  verifyTls?: boolean;
  demo?: boolean;
  info?: unknown;
  connectionId?: string | null;
  connectionName?: string | null;
}

/** Gespeichertes Verbindungsprofil (ohne API-Key). */
export interface SavedConnection {
  id: string;
  name: string;
  host: string;
  verifyTls: boolean;
  createdAt: number;
  lastConnectedAt: number | null;
  order: number;
  hasKey: boolean;
}

export interface ConnectionInput {
  name?: string;
  host: string;
  apiKey: string;
  verifyTls: boolean;
}

export class ApiError extends Error {
  status: number;
  detail: unknown;
  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const msg =
      data?.error ||
      data?.cli_error ||
      data?.message ||
      `Anfrage fehlgeschlagen (${res.status})`;
    throw new ApiError(msg, res.status, data?.detail ?? data);
  }
  return data as T;
}

// ---- Verbindung ---------------------------------------------------------
export const connectionApi = {
  status: () => request<ConnectionInfo>('/api/session'),
  connect: (host: string, apiKey: string, verifyTls: boolean, save = false, name?: string) =>
    request<ConnectionInfo>('/api/connect', {
      method: 'POST',
      body: JSON.stringify({ host, apiKey, verifyTls, save, name }),
    }),
  disconnect: () => request<ConnectionInfo>('/api/disconnect', { method: 'POST' }),

  // Gespeicherte Profile
  listProfiles: () =>
    request<{ connections: SavedConnection[] }>('/api/connections').then((r) => r.connections),
  createProfile: (input: ConnectionInput) =>
    request<SavedConnection>('/api/connections', { method: 'POST', body: JSON.stringify(input) }),
  updateProfile: (id: string, input: Partial<ConnectionInput>) =>
    request<SavedConnection>(`/api/connections/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  deleteProfile: (id: string) =>
    request<{ deleted: boolean }>(`/api/connections/${id}`, { method: 'DELETE' }),
  connectProfile: (id: string) =>
    request<ConnectionInfo>(`/api/connections/${id}/connect`, { method: 'POST' }),
};

// ---- Schema -------------------------------------------------------------
export const schemaApi = {
  get: () => request<SchemaResponse>('/api/schema'),
};

// ---- CMDB (generisches CRUD) -------------------------------------------
export interface CmdbListResponse<T = Record<string, unknown>> {
  status?: string;
  http_status?: number;
  results?: T[];
  vdom?: string;
  revision?: string;
}

export interface CmdbMutationResponse {
  status?: string;
  http_status?: number;
  mkey?: string;
  error?: number;
  cli_error?: string;
  [k: string]: unknown;
}

function cfosUrl(apiPath: string, query?: Record<string, string | number | undefined>) {
  const u = new URL(`/api/cfos/${apiPath}`, window.location.origin);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null) u.searchParams.set(k, String(v));
    }
  }
  return u.pathname + u.search;
}

export const cmdb = {
  /** Alle Eintraege einer Tabelle bzw. das Objekt einer complex-Konfiguration. */
  list: <T = Record<string, unknown>>(cmdbPath: string) =>
    request<CmdbListResponse<T>>(cfosUrl(cmdbPath)),

  /** Einzelner Eintrag per mkey. */
  get: <T = Record<string, unknown>>(cmdbPath: string, mkey: string) =>
    request<CmdbListResponse<T>>(cfosUrl(`${cmdbPath}/${encodeURIComponent(mkey)}`)),

  /** Neuen Tabelleneintrag anlegen. */
  create: (cmdbPath: string, body: Record<string, unknown>) =>
    request<CmdbMutationResponse>(cfosUrl(cmdbPath), {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  /** Tabelleneintrag bzw. complex-Objekt aktualisieren. */
  update: (cmdbPath: string, mkey: string | null, body: Record<string, unknown>) =>
    request<CmdbMutationResponse>(
      cfosUrl(mkey !== null ? `${cmdbPath}/${encodeURIComponent(mkey)}` : cmdbPath),
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  /** Tabelleneintrag loeschen. */
  remove: (cmdbPath: string, mkey: string) =>
    request<CmdbMutationResponse>(cfosUrl(`${cmdbPath}/${encodeURIComponent(mkey)}`), {
      method: 'DELETE',
    }),
};
