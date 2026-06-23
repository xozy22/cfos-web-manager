// Navigations-Modell: ordnet alle Schema-Objekte kuratierten Gruppen zu.
// Garantiert Vollstaendigkeit – unbekannte Objekte landen in "Weitere".

import type { LucideIcon } from 'lucide-react';
import {
  Shield, Boxes, Network, ShieldCheck, KeyRound, Server, ScrollText,
  Clock, Lock, Users, FileStack, Globe,
} from 'lucide-react';
import type { SchemaRegistry } from './registry';
import type { Lang } from '../settings';
import { objectKey } from './types';
import { SECTIONS, objectKeysInSections } from './sections';

export interface NavObject {
  key: string; // objectKey
  path: string;
  name: string;
  label: string;
  isTable: boolean;
  to?: string; // optionale Sonderroute (statt /cmdb/<path>/<name>)
}
export interface NavGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  objects: NavObject[];
}

interface GroupDef {
  id: string;
  label: { en: string; de: string };
  icon: LucideIcon;
  /** Reihenfolge bevorzugter Objekte (objectKey) */
  order?: string[];
  /** Trifft dieser objectKey auf die Gruppe zu? */
  match: (key: string, path: string, name: string) => boolean;
}

// Schoene Anzeigenamen je objectKey (Fallback: schema.help bzw. name)
const LABELS: Record<string, { en: string; de: string }> = {
  'firewall/policy': { en: 'IPv4 Policies', de: 'IPv4-Richtlinien' },
  'firewall/security-policy': { en: 'Security Policies', de: 'Security-Richtlinien' },
  'firewall/central-snat-map': { en: 'Central SNAT', de: 'Central SNAT' },
  'firewall/vip': { en: 'Virtual IPs (VIP)', de: 'Virtuelle IPs (VIP)' },
  'firewall/address': { en: 'Addresses (IPv4)', de: 'Adressen (IPv4)' },
  'firewall/address6': { en: 'Addresses (IPv6)', de: 'Adressen (IPv6)' },
  'firewall/addrgrp': { en: 'Address Groups (IPv4)', de: 'Adressgruppen (IPv4)' },
  'firewall/addrgrp6': { en: 'Address Groups (IPv6)', de: 'Adressgruppen (IPv6)' },
  'firewall/wildcard-fqdn/custom': { en: 'Wildcard FQDN', de: 'Wildcard-FQDN' },
  'firewall/service/custom': { en: 'Services', de: 'Dienste' },
  'firewall/service/group': { en: 'Service Groups', de: 'Dienstgruppen' },
  'firewall/service/category': { en: 'Service Categories', de: 'Dienst-Kategorien' },
  'firewall/schedule/recurring': { en: 'Schedule (recurring)', de: 'Zeitplan (wiederkehrend)' },
  'firewall/schedule/onetime': { en: 'Schedule (one-time)', de: 'Zeitplan (einmalig)' },
  'firewall/schedule/group': { en: 'Schedule Groups', de: 'Zeitplan-Gruppen' },
  'firewall/profile-protocol-options': { en: 'Protocol Options', de: 'Protokoll-Optionen' },
  'firewall/ssl-ssh-profile': { en: 'SSL/SSH Inspection', de: 'SSL/SSH-Inspektion' },
  'antivirus/profile': { en: 'AntiVirus Profiles', de: 'AntiVirus-Profile' },
  'antivirus/settings': { en: 'AntiVirus Settings', de: 'AntiVirus-Einstellungen' },
  'ips/sensor': { en: 'IPS Sensors', de: 'IPS-Sensoren' },
  'ips/rule': { en: 'IPS Signatures', de: 'IPS-Signaturen' },
  'ips/global': { en: 'IPS (global)', de: 'IPS (global)' },
  'ips/settings': { en: 'IPS Settings', de: 'IPS-Einstellungen' },
  'webfilter/profile': { en: 'Web Filter Profiles', de: 'Webfilter-Profile' },
  'webfilter/urlfilter': { en: 'URL Filter', de: 'URL-Filter' },
  'webfilter/content': { en: 'Content Filter', de: 'Inhaltsfilter' },
  'webfilter/content-header': { en: 'Content (Header)', de: 'Inhalt (Header)' },
  'webfilter/fortiguard': { en: 'FortiGuard Web Filter', de: 'FortiGuard-Webfilter' },
  'webfilter/ftgd-local-cat': { en: 'Local Categories', de: 'Lokale Kategorien' },
  'webfilter/ftgd-local-rating': { en: 'Local Ratings', de: 'Lokale Bewertungen' },
  'webfilter/search-engine': { en: 'Search Engines', de: 'Suchmaschinen' },
  'application/list': { en: 'App Control Profiles', de: 'App-Kontroll-Profile' },
  'application/group': { en: 'App Groups', de: 'App-Gruppen' },
  'application/name': { en: 'App Signatures', de: 'App-Signaturen' },
  'vpn/ipsec/phase1-interface': { en: 'IPsec Phase 1', de: 'IPsec Phase 1' },
  'vpn/ipsec/phase2-interface': { en: 'IPsec Phase 2', de: 'IPsec Phase 2' },
  'vpn/certificate/local': { en: 'Local Certificates', de: 'Lokale Zertifikate' },
  'vpn/certificate/ca': { en: 'CA Certificates', de: 'CA-Zertifikate' },
  'vpn/certificate/setting': { en: 'Certificate Settings', de: 'Zertifikat-Einstellungen' },
  'system/interface': { en: 'Interfaces', de: 'Schnittstellen' },
  'router/static': { en: 'Static Routes', de: 'Statische Routen' },
  'system/dns': { en: 'DNS', de: 'DNS' },
  'system/admin': { en: 'Administrators', de: 'Administratoren' },
  'system/api-user': { en: 'API Users', de: 'API-Benutzer' },
  'user/peer': { en: 'Peers', de: 'Peers' },
  'user/peergrp': { en: 'Peer Groups', de: 'Peer-Gruppen' },
  'system/global': { en: 'Global Settings', de: 'Globale Einstellungen' },
  'system/settings': { en: 'System Settings', de: 'System-Einstellungen' },
  'system/fortiguard': { en: 'FortiGuard', de: 'FortiGuard' },
  'system/autoupdate/schedule': { en: 'Auto Update', de: 'Auto-Update' },
  'system/external-resource': { en: 'External Resources', de: 'Externe Ressourcen' },
  'system/replacemsg-group': { en: 'Replacement Message Groups', de: 'Ersatznachrichten-Gruppen' },
  'report/setting': { en: 'Report Settings', de: 'Report-Einstellungen' },
  'log/setting': { en: 'Log Settings', de: 'Log-Einstellungen' },
  'log/custom-field': { en: 'Log Fields', de: 'Log-Felder' },
  'log/disk/setting': { en: 'Disk Log', de: 'Datentraeger-Log' },
  'log/memory/setting': { en: 'Memory Log', de: 'Speicher-Log' },
  'log/memory/global-setting': { en: 'Memory Log (global)', de: 'Speicher-Log (global)' },
  'log/syslogd/setting': { en: 'Syslog 1 · Settings', de: 'Syslog 1 · Einstellungen' },
  'log/syslogd/filter': { en: 'Syslog 1 · Filter', de: 'Syslog 1 · Filter' },
  'log/syslogd2/setting': { en: 'Syslog 2 · Settings', de: 'Syslog 2 · Einstellungen' },
  'log/syslogd2/filter': { en: 'Syslog 2 · Filter', de: 'Syslog 2 · Filter' },
  'log/syslogd3/setting': { en: 'Syslog 3 · Settings', de: 'Syslog 3 · Einstellungen' },
  'log/syslogd3/filter': { en: 'Syslog 3 · Filter', de: 'Syslog 3 · Filter' },
  'log/syslogd4/setting': { en: 'Syslog 4 · Settings', de: 'Syslog 4 · Einstellungen' },
  'log/syslogd4/filter': { en: 'Syslog 4 · Filter', de: 'Syslog 4 · Filter' },
};

const GROUP_DEFS: GroupDef[] = [
  {
    id: 'firewall',
    label: { en: 'Firewall', de: 'Firewall' },
    icon: Shield,
    order: ['firewall/policy', 'firewall/security-policy', 'firewall/central-snat-map'],
    match: (_k, path, name) =>
      path === 'firewall' &&
      ['policy', 'security-policy', 'central-snat-map'].includes(name),
  },
  {
    id: 'objects',
    label: { en: 'Objects', de: 'Objekte' },
    icon: Boxes,
    order: [
      'firewall/address', 'firewall/addrgrp', 'firewall/address6', 'firewall/addrgrp6',
      'firewall/vip', 'firewall/wildcard-fqdn/custom',
    ],
    match: (_k, path, name) =>
      (path === 'firewall' && ['address', 'addrgrp', 'address6', 'addrgrp6', 'vip'].includes(name)) ||
      path === 'firewall.wildcard-fqdn',
  },
  {
    id: 'services',
    label: { en: 'Services & Schedules', de: 'Dienste & Zeitplaene' },
    icon: Clock,
    order: [
      'firewall/service/custom', 'firewall/service/group', 'firewall/service/category',
      'firewall/schedule/recurring', 'firewall/schedule/onetime', 'firewall/schedule/group',
    ],
    match: (_k, path) => path === 'firewall.service' || path === 'firewall.schedule',
  },
  {
    id: 'security',
    label: { en: 'Security Profiles', de: 'Security-Profile' },
    icon: ShieldCheck,
    // antivirus/webfilter/app-control/ips sind virtuelle Sammeleintraege (sections.ts)
    order: [
      'antivirus', 'webfilter', 'app-control', 'ips',
      'firewall/ssl-ssh-profile', 'firewall/profile-protocol-options',
    ],
    match: (_k, path, name) =>
      ['antivirus', 'ips', 'webfilter', 'application'].includes(path) ||
      (path === 'firewall' && ['ssl-ssh-profile', 'profile-protocol-options'].includes(name)),
  },
  {
    id: 'vpn',
    label: { en: 'VPN & Certificates', de: 'VPN & Zertifikate' },
    icon: Lock,
    order: ['vpn/ipsec/phase1-interface', 'vpn/ipsec/phase2-interface', 'vpn-certificates'],
    match: (_k, path) => path.startsWith('vpn'),
  },
  {
    id: 'network',
    label: { en: 'Network', de: 'Netzwerk' },
    icon: Network,
    order: ['system/interface', 'router/static', 'system/dns'],
    match: (key) => ['system/interface', 'router/static', 'system/dns'].includes(key),
  },
  {
    id: 'auth',
    label: { en: 'Users & Access', de: 'Benutzer & Zugriff' },
    icon: Users,
    order: ['system/admin', 'system/api-user', 'user/peer', 'user/peergrp'],
    match: (key, path) => path === 'user' || ['system/admin', 'system/api-user'].includes(key),
  },
  {
    id: 'logging',
    label: { en: 'Logging & Reports', de: 'Logging & Report' },
    icon: ScrollText,
    // 'local-logging' und 'syslog' sind virtuelle Sammeleintraege (siehe sections.ts)
    order: ['local-logging', 'syslog', 'log/custom-field', 'report/setting'],
    match: (_k, path) => path.startsWith('log') || path === 'report',
  },
  {
    id: 'system',
    label: { en: 'System', de: 'System' },
    icon: Server,
    // 'system-settings' und 'replacemsg' sind virtuelle Sammeleintraege
    order: ['system-settings', 'replacemsg', 'system/external-resource'],
    match: (_k, path) => path === 'system' || path.startsWith('system.'),
  },
];

const FALLBACK: GroupDef = {
  id: 'misc', label: { en: 'More', de: 'Weitere' }, icon: FileStack, match: () => true,
};

function prettyName(name: string): string {
  return name.replace(/[-_.]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Lokalisiertes Anzeigelabel fuer ein Objekt (objectKey "<path>/<name>"). */
export function labelForObject(key: string, name: string, lang: Lang): string {
  return LABELS[key]?.[lang] ?? prettyName(name);
}

export function buildNav(reg: SchemaRegistry, lang: Lang): NavGroup[] {
  const groups = new Map<string, NavGroup>();
  const defById = new Map<string, GroupDef>();
  for (const def of [...GROUP_DEFS, FALLBACK]) {
    groups.set(def.id, { id: def.id, label: def.label[lang], icon: def.icon, objects: [] });
    defById.set(def.id, def);
  }

  const sectionKeys = objectKeysInSections();
  for (const entry of reg.entries) {
    const key = objectKey(entry.path, entry.name);
    // In einer Sammelseite gebuendelte Objekte erscheinen nicht einzeln
    if (sectionKeys.has(key)) continue;
    const def = GROUP_DEFS.find((g) => g.match(key, entry.path, entry.name)) ?? FALLBACK;
    groups.get(def.id)!.objects.push({
      key,
      path: entry.path,
      name: entry.name,
      label: LABELS[key]?.[lang] ?? prettyName(entry.name),
      isTable: entry.schema.category === 'table',
    });
  }

  // Virtuelle Sammeleintraege -> eigene Seite mit Tab-Menue (nur wenn Objekte vorhanden)
  for (const section of SECTIONS) {
    const exists = section.tabs.some((t) => t.objects.some((o) => reg.byKey.has(o.key)));
    if (!exists) continue;
    groups.get(section.group)?.objects.push({
      key: section.id, path: '', name: section.id, label: section.label[lang], isTable: false,
      to: `/section/${section.id}`,
    });
  }

  // Innerhalb der Gruppe: bevorzugte Reihenfolge, dann alphabetisch
  for (const [id, group] of groups) {
    const order = defById.get(id)?.order ?? [];
    group.objects.sort((a, b) => {
      const ia = order.indexOf(a.key);
      const ib = order.indexOf(b.key);
      if (ia !== -1 || ib !== -1) {
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      }
      return a.label.localeCompare(b.label, 'de');
    });
  }

  return [...groups.values()].filter((g) => g.objects.length > 0);
}

export { Globe, KeyRound };
