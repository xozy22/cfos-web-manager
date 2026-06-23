// Demo-Modus: simuliert cFOS vollstaendig im Speicher (kein echtes Geraet noetig).
// Aktiviert durch Verbindung mit Host "demo". Unterstuetzt generisches CRUD auf
// Basis des lokalen Schemas plus realistische Seed-Daten.

// Store-/API-Key in FortiOS-Notation: path behaelt Punkte, name per Slash getrennt
// z.B. "firewall.service/custom", "firewall/policy", "system/global".
function keyOf(entry) {
  return `${entry.path}/${entry.name}`;
}

// Realistische Startdaten fuer die wichtigsten Objekte
function seedData() {
  return {
    'firewall/address': [
      { name: 'all', type: 'ipmask', subnet: '0.0.0.0 0.0.0.0', comment: 'Alle Adressen' },
      { name: 'LAN_Netz', type: 'ipmask', subnet: '192.168.1.0 255.255.255.0', comment: 'Internes Netz' },
      { name: 'DMZ_Server', type: 'ipmask', subnet: '192.168.20.10 255.255.255.255', comment: 'Webserver DMZ' },
      { name: 'Google_DNS', type: 'ipmask', subnet: '8.8.8.8 255.255.255.255', comment: '' },
    ],
    'firewall/addrgrp': [
      { name: 'Interne_Netze', member: [{ name: 'LAN_Netz' }], comment: 'Sammlung interner Netze' },
    ],
    'firewall.service/custom': [
      { name: 'ALL', protocol: 'IP', comment: 'Alle Dienste' },
      { name: 'HTTPS', protocol: 'TCP/UDP/SCTP', 'tcp-portrange': '443', comment: '' },
      { name: 'HTTP', protocol: 'TCP/UDP/SCTP', 'tcp-portrange': '80', comment: '' },
      { name: 'DNS', protocol: 'TCP/UDP/SCTP', 'udp-portrange': '53', 'tcp-portrange': '53', comment: '' },
    ],
    'system/interface': [
      { name: 'wan', type: 'physical', ip: '203.0.113.5 255.255.255.0', status: 'up', allowaccess: 'ping https ssh' },
      { name: 'lan', type: 'physical', ip: '192.168.1.1 255.255.255.0', status: 'up', allowaccess: 'ping https ssh http' },
      { name: 'dmz', type: 'physical', ip: '192.168.20.1 255.255.255.0', status: 'up', allowaccess: 'ping' },
    ],
    'router/static': [
      { 'seq-num': 1, dst: '0.0.0.0 0.0.0.0', gateway: '203.0.113.1', device: 'wan', status: 'enable', comment: 'Default-Route' },
    ],
    'firewall/policy': [
      {
        policyid: 1, name: 'LAN-zu-Internet', status: 'enable',
        srcintf: [{ name: 'lan' }], dstintf: [{ name: 'wan' }],
        srcaddr: [{ name: 'LAN_Netz' }], dstaddr: [{ name: 'all' }],
        service: [{ name: 'HTTP' }, { name: 'HTTPS' }, { name: 'DNS' }],
        action: 'accept', nat: 'enable', logtraffic: 'all',
        'av-profile': '', 'ips-sensor': '', comments: 'Standard-Internetzugang',
      },
      {
        policyid: 2, name: 'DMZ-Webserver', status: 'enable',
        srcintf: [{ name: 'wan' }], dstintf: [{ name: 'dmz' }],
        srcaddr: [{ name: 'all' }], dstaddr: [{ name: 'DMZ_Server' }],
        service: [{ name: 'HTTPS' }], action: 'accept', nat: 'disable', logtraffic: 'all',
        'ips-sensor': 'default', comments: 'Eingehender Webzugriff',
      },
      {
        policyid: 3, name: 'Block-Gast-intern', status: 'disable',
        srcintf: [{ name: 'dmz' }], dstintf: [{ name: 'lan' }],
        srcaddr: [{ name: 'all' }], dstaddr: [{ name: 'LAN_Netz' }],
        service: [{ name: 'ALL' }], action: 'deny', nat: 'disable', logtraffic: 'all',
        comments: 'Kein Zugriff DMZ -> LAN',
      },
    ],
    'system/admin': [
      { name: 'admin', accprofile: 'super_admin', comment: 'Standard-Administrator' },
    ],
    'system/global': {
      hostname: 'cFOS-Demo', timezone: '04', 'admin-sport': 443, 'admin-ssh-port': 22,
      'admintimeout': 30, language: 'german',
    },
    'system/dns': { primary: '192.168.1.1', secondary: '8.8.8.8', domain: 'lan.local' },
  };
}

export function createDemoStore(schema) {
  const tableKeys = new Set();
  const allKeys = new Set();
  const mkeyByKey = {};
  for (const e of schema.results ?? []) {
    const k = keyOf(e);
    allKeys.add(k);
    if (e.schema?.category === 'table') {
      tableKeys.add(k);
      mkeyByKey[k] = e.schema.mkey ?? 'name';
    }
  }

  const store = seedData();

  // Laengsten passenden objectKey im Pfad finden
  function resolve(rest) {
    const segs = rest.split('/').filter(Boolean);
    for (let i = segs.length; i > 0; i--) {
      const cand = segs.slice(0, i).join('/');
      if (allKeys.has(cand)) {
        return { objectKey: cand, mkey: segs.slice(i).join('/') || null };
      }
    }
    return null;
  }

  function ok(data) { return { status: 200, data: { status: 'success', http_status: 200, ...data } }; }
  function err(status, msg) { return { status, data: { status: 'error', http_status: status, cli_error: msg } }; }

  function handle(method, apiPath, body) {
    // apiPath beginnt mit "cmdb/"
    const rest = apiPath.replace(/^cmdb\//, '').replace(/\?.*$/, '');
    if (rest === '' || rest === '/') return ok({ results: [] });
    const res = resolve(rest);
    if (!res) return err(404, `Unbekannter Pfad: ${rest}`);
    const { objectKey, mkey } = res;
    const isTable = tableKeys.has(objectKey);
    const mkeyField = mkeyByKey[objectKey] ?? 'name';

    if (isTable) {
      if (!store[objectKey]) store[objectKey] = [];
      const rows = store[objectKey];
      switch (method) {
        case 'GET':
          if (mkey) {
            const found = rows.find((r) => String(r[mkeyField]) === decodeURIComponent(mkey));
            return found ? ok({ results: [found] }) : err(404, 'Nicht gefunden');
          }
          return ok({ results: rows });
        case 'POST': {
          const id = body?.[mkeyField] ?? `obj_${rows.length + 1}`;
          if (rows.some((r) => String(r[mkeyField]) === String(id))) return err(500, 'Eintrag existiert bereits');
          rows.push({ ...body });
          return ok({ mkey: String(id) });
        }
        case 'PUT': {
          const idx = rows.findIndex((r) => String(r[mkeyField]) === decodeURIComponent(mkey ?? ''));
          if (idx === -1) return err(404, 'Nicht gefunden');
          rows[idx] = { ...rows[idx], ...body };
          return ok({ mkey: decodeURIComponent(mkey ?? '') });
        }
        case 'DELETE': {
          const before = rows.length;
          store[objectKey] = rows.filter((r) => String(r[mkeyField]) !== decodeURIComponent(mkey ?? ''));
          return store[objectKey].length < before ? ok({ mkey }) : err(404, 'Nicht gefunden');
        }
        default:
          return err(405, 'Methode nicht erlaubt');
      }
    }

    // complex
    if (!store[objectKey]) store[objectKey] = {};
    switch (method) {
      case 'GET':
        return ok({ results: store[objectKey] });
      case 'PUT':
        store[objectKey] = { ...store[objectKey], ...body };
        return ok({});
      default:
        return err(405, 'Methode nicht erlaubt');
    }
  }

  return { handle };
}
