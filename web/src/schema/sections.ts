// Definition der Tab-Sammelseiten: buendeln verwandte Objekte unter einem
// Menuepunkt mit horizontalem Tab-Menue (statt vieler einzelner Eintraege).

export interface TabObject {
  key: string;     // objectKey "<path>/<name>"
  title?: { en: string; de: string };  // Abschnitts-Ueberschrift, wenn ein Tab mehrere Objekte zeigt
}

export interface TabSection {
  id: string;      // Route-Slug (/section/<id>)
  label: { en: string; de: string };   // Sidebar-Label + Seitentitel
  sub: { en: string; de: string };     // Untertitel
  group: string;   // Nav-Gruppen-ID, in der der Sammeleintrag erscheint
  tabs: Array<{ label: { en: string; de: string }; objects: TabObject[] }>;
}

export const SECTIONS: TabSection[] = [
  // --- Security-Profile: je Modul ein Sammeleintrag ---
  {
    id: 'antivirus',
    label: { en: 'AntiVirus', de: 'AntiVirus' },
    sub: { en: 'Antivirus profiles and settings.', de: 'Virenschutz-Profile und -Einstellungen.' },
    group: 'security',
    tabs: [
      { label: { en: 'Profiles', de: 'Profile' }, objects: [{ key: 'antivirus/profile' }] },
      { label: { en: 'Settings', de: 'Einstellungen' }, objects: [{ key: 'antivirus/settings' }] },
    ],
  },
  {
    id: 'webfilter',
    label: { en: 'Web Filter', de: 'Webfilter' },
    sub: { en: 'Web/URL filtering and FortiGuard categories.', de: 'Web-/URL-Filterung und FortiGuard-Kategorien.' },
    group: 'security',
    tabs: [
      { label: { en: 'Profiles', de: 'Profile' }, objects: [{ key: 'webfilter/profile' }] },
      { label: { en: 'URL Filter', de: 'URL-Filter' }, objects: [{ key: 'webfilter/urlfilter' }] },
      { label: { en: 'Content Filter', de: 'Inhaltsfilter' }, objects: [{ key: 'webfilter/content' }] },
      { label: { en: 'Content (Header)', de: 'Inhalt (Header)' }, objects: [{ key: 'webfilter/content-header' }] },
      { label: { en: 'Local Categories', de: 'Lokale Kategorien' }, objects: [{ key: 'webfilter/ftgd-local-cat' }] },
      { label: { en: 'Local Ratings', de: 'Lokale Bewertungen' }, objects: [{ key: 'webfilter/ftgd-local-rating' }] },
      { label: { en: 'Search Engines', de: 'Suchmaschinen' }, objects: [{ key: 'webfilter/search-engine' }] },
      { label: { en: 'FortiGuard', de: 'FortiGuard' }, objects: [{ key: 'webfilter/fortiguard' }] },
      { label: { en: 'URL Filter Setting', de: 'URL-Filter-Setting' }, objects: [{ key: 'webfilter/ips-urlfilter-setting' }] },
      { label: { en: 'URL Filter Setting (v6)', de: 'URL-Filter-Setting (v6)' }, objects: [{ key: 'webfilter/ips-urlfilter-setting6' }] },
    ],
  },
  {
    id: 'app-control',
    label: { en: 'Application Control', de: 'Anwendungskontrolle' },
    sub: { en: 'Application control profiles, groups and signatures.', de: 'Application-Control-Profile, -Gruppen und -Signaturen.' },
    group: 'security',
    tabs: [
      { label: { en: 'Profiles', de: 'Profile' }, objects: [{ key: 'application/list' }] },
      { label: { en: 'Groups', de: 'Gruppen' }, objects: [{ key: 'application/group' }] },
      { label: { en: 'Signatures', de: 'Signaturen' }, objects: [{ key: 'application/name' }] },
    ],
  },
  {
    id: 'ips',
    label: { en: 'IPS', de: 'IPS' },
    sub: { en: 'Intrusion Prevention – sensors, signatures and settings.', de: 'Intrusion Prevention – Sensoren, Signaturen und Einstellungen.' },
    group: 'security',
    tabs: [
      { label: { en: 'Sensors', de: 'Sensoren' }, objects: [{ key: 'ips/sensor' }] },
      { label: { en: 'Signatures', de: 'Signaturen' }, objects: [{ key: 'ips/rule' }] },
      { label: { en: 'Settings', de: 'Einstellungen' }, objects: [{ key: 'ips/settings' }] },
      { label: { en: 'Global', de: 'Global' }, objects: [{ key: 'ips/global' }] },
    ],
  },
  {
    id: 'syslog',
    label: { en: 'Syslog', de: 'Syslog' },
    sub: { en: 'External syslog targets – settings and filter per server.', de: 'Externe Syslog-Ziele – Einstellungen und Filter je Server.' },
    group: 'logging',
    tabs: [
      { label: { en: 'Syslog 1', de: 'Syslog 1' }, objects: [{ key: 'log/syslogd/setting', title: { en: 'Settings', de: 'Einstellungen' } }, { key: 'log/syslogd/filter', title: { en: 'Filter', de: 'Filter' } }] },
      { label: { en: 'Syslog 2', de: 'Syslog 2' }, objects: [{ key: 'log/syslogd2/setting', title: { en: 'Settings', de: 'Einstellungen' } }, { key: 'log/syslogd2/filter', title: { en: 'Filter', de: 'Filter' } }] },
      { label: { en: 'Syslog 3', de: 'Syslog 3' }, objects: [{ key: 'log/syslogd3/setting', title: { en: 'Settings', de: 'Einstellungen' } }, { key: 'log/syslogd3/filter', title: { en: 'Filter', de: 'Filter' } }] },
      { label: { en: 'Syslog 4', de: 'Syslog 4' }, objects: [{ key: 'log/syslogd4/setting', title: { en: 'Settings', de: 'Einstellungen' } }, { key: 'log/syslogd4/filter', title: { en: 'Filter', de: 'Filter' } }] },
    ],
  },
  {
    id: 'local-logging',
    label: { en: 'Local Logging', de: 'Lokales Logging' },
    sub: { en: 'Local log targets (memory and disk).', de: 'Lokale Log-Ziele (Speicher und Datentraeger).' },
    group: 'logging',
    tabs: [
      { label: { en: 'General', de: 'Allgemein' }, objects: [{ key: 'log/setting' }] },
      { label: { en: 'Memory', de: 'Speicher' }, objects: [{ key: 'log/memory/setting' }] },
      { label: { en: 'Memory (global)', de: 'Speicher (global)' }, objects: [{ key: 'log/memory/global-setting' }] },
      { label: { en: 'Disk', de: 'Datentraeger' }, objects: [{ key: 'log/disk/setting' }] },
    ],
  },
  {
    id: 'system-settings',
    label: { en: 'Settings', de: 'Einstellungen' },
    sub: { en: 'Central system configuration.', de: 'Zentrale Systemkonfiguration.' },
    group: 'system',
    tabs: [
      { label: { en: 'Global', de: 'Global' }, objects: [{ key: 'system/global' }] },
      { label: { en: 'System', de: 'System' }, objects: [{ key: 'system/settings' }] },
      { label: { en: 'DNS', de: 'DNS' }, objects: [{ key: 'system/dns' }] },
      { label: { en: 'FortiGuard', de: 'FortiGuard' }, objects: [{ key: 'system/fortiguard' }] },
      { label: { en: 'IPS', de: 'IPS' }, objects: [{ key: 'system/ips' }] },
      { label: { en: 'Auto Update', de: 'Auto-Update' }, objects: [{ key: 'system/autoupdate/schedule' }] },
    ],
  },
  {
    id: 'replacemsg',
    label: { en: 'Replacement Messages', de: 'Ersatznachrichten' },
    sub: { en: 'Customizable replacement and notification pages.', de: 'Anpassbare Ersatz- und Hinweisseiten.' },
    group: 'system',
    tabs: [
      { label: { en: 'Groups', de: 'Gruppen' }, objects: [{ key: 'system/replacemsg-group' }] },
      { label: { en: 'Images', de: 'Bilder' }, objects: [{ key: 'system/replacemsg-image' }] },
      { label: { en: 'HTTP', de: 'HTTP' }, objects: [{ key: 'system/replacemsg/http' }] },
      { label: { en: 'UTM', de: 'UTM' }, objects: [{ key: 'system/replacemsg/utm' }] },
      { label: { en: 'FortiGuard WF', de: 'FortiGuard-WF' }, objects: [{ key: 'system/replacemsg/fortiguard-wf' }] },
    ],
  },
  {
    id: 'vpn-certificates',
    label: { en: 'Certificates', de: 'Zertifikate' },
    sub: { en: 'Certificate management for VPN and TLS.', de: 'Zertifikatsverwaltung fuer VPN und TLS.' },
    group: 'vpn',
    tabs: [
      { label: { en: 'Local Certificates', de: 'Lokale Zertifikate' }, objects: [{ key: 'vpn/certificate/local' }] },
      { label: { en: 'CA Certificates', de: 'CA-Zertifikate' }, objects: [{ key: 'vpn/certificate/ca' }] },
      { label: { en: 'Settings', de: 'Einstellungen' }, objects: [{ key: 'vpn/certificate/setting' }] },
    ],
  },
];

export function sectionById(id: string | undefined): TabSection | undefined {
  return SECTIONS.find((s) => s.id === id);
}

/** Alle objectKeys, die in einer Sammelseite stecken – fuer die Nav-Filterung. */
export function objectKeysInSections(): Set<string> {
  const set = new Set<string>();
  for (const s of SECTIONS) for (const t of s.tabs) for (const o of t.objects) set.add(o.key);
  return set;
}
