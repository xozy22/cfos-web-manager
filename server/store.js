// Persistenz der gespeicherten cFOS-Verbindungen (Profile).
// Ablage als JSON in server/data/connections.json. Die API-Keys bleiben
// serverseitig und werden nie an den Client zurueckgegeben.

import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, 'data');
const FILE = join(DATA_DIR, 'connections.json');

/** @typedef {{id:string,name:string,host:string,apiKey:string,verifyTls:boolean,createdAt:number,lastConnectedAt:number|null,order:number}} Profile */

/** @type {Profile[]} */
let cache = null;

function load() {
  if (cache) return cache;
  try {
    if (existsSync(FILE)) {
      cache = JSON.parse(readFileSync(FILE, 'utf8'));
      if (!Array.isArray(cache)) cache = [];
    } else {
      cache = [];
    }
  } catch (err) {
    console.error('[cfos-gui] connections.json konnte nicht gelesen werden:', err.message);
    cache = [];
  }
  return cache;
}

function persist() {
  try {
    if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
    writeFileSync(FILE, JSON.stringify(cache, null, 2), 'utf8');
  } catch (err) {
    console.error('[cfos-gui] connections.json konnte nicht geschrieben werden:', err.message);
  }
}

/** Profil ohne sensible Felder fuer den Client. */
export function toPublic(p) {
  return {
    id: p.id,
    name: p.name,
    host: p.host,
    verifyTls: p.verifyTls,
    createdAt: p.createdAt,
    lastConnectedAt: p.lastConnectedAt ?? null,
    order: p.order ?? 0,
    hasKey: !!p.apiKey,
  };
}

export const connectionStore = {
  list() {
    return load().slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  },

  listPublic() {
    return this.list().map(toPublic);
  },

  get(id) {
    return load().find((p) => p.id === id) || null;
  },

  create({ name, host, apiKey, verifyTls = false }) {
    const list = load();
    const profile = {
      id: randomUUID(),
      name: name?.trim() || host,
      host: String(host).trim(),
      apiKey: String(apiKey),
      verifyTls: !!verifyTls,
      createdAt: Date.now(),
      lastConnectedAt: null,
      order: list.length,
    };
    list.push(profile);
    persist();
    return profile;
  },

  update(id, patch) {
    const list = load();
    const p = list.find((x) => x.id === id);
    if (!p) return null;
    if (patch.name !== undefined) p.name = String(patch.name).trim() || p.host;
    if (patch.host !== undefined) p.host = String(patch.host).trim();
    if (patch.verifyTls !== undefined) p.verifyTls = !!patch.verifyTls;
    // apiKey nur ersetzen, wenn ein nicht-leerer Wert geliefert wird
    if (patch.apiKey !== undefined && patch.apiKey !== '') p.apiKey = String(patch.apiKey);
    persist();
    return p;
  },

  remove(id) {
    const list = load();
    const idx = list.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    list.splice(idx, 1);
    persist();
    return true;
  },

  touch(id) {
    const p = this.get(id);
    if (p) {
      p.lastConnectedAt = Date.now();
      persist();
    }
  },
};
