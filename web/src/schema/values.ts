// Hilfsfunktionen fuer die Umwandlung zwischen API-Werten und UI-Repraesentation.

import type { SchemaNode } from './types';

/** Mehrfach-Options liefert FortiOS als Leerzeichen-getrennten String – tolerant lesen. */
export function optionToArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' && x ? String((x as any).name ?? '') : String(x))).filter(Boolean);
  if (typeof v === 'string') return v.split(/\s+/).filter(Boolean);
  return [];
}

/** Zum Schreiben: Leerzeichen-getrennter String (cFOS-Format). */
export function optionFromArray(arr: string[]): string {
  return arr.join(' ');
}

/** Member-Tabellen sind Arrays von Objekten ({ name: "all" }). */
export function memberToArray(v: unknown, field: string): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((row) => (row && typeof row === 'object' ? String((row as any)[field] ?? '') : String(row)))
    .filter(Boolean);
}

export function memberFromArray(arr: string[], field: string): Array<Record<string, string>> {
  return arr.map((name) => ({ [field]: name }));
}

/** Sinnvoller Startwert fuer ein Feld beim Anlegen. */
export function defaultValueFor(node: SchemaNode): unknown {
  if (node.category === 'table') return [];
  if (node.category === 'complex') return {};
  if (node.default !== undefined) return node.default;
  if (node.type === 'integer') return node['min-value'] ?? 0;
  if (node.type === 'option' && !node.multiple_values && node.options?.length) {
    return node.options[0].name;
  }
  return '';
}

/** Felder, die im Editor grundsaetzlich ausgeblendet werden (intern/automatisch). */
const HIDDEN_FIELDS = new Set(['q_origin_key']);

export function visibleChildren(node: SchemaNode): Array<[string, SchemaNode]> {
  if (!node.children) return [];
  return Object.entries(node.children).filter(([k]) => !HIDDEN_FIELDS.has(k));
}

/** Kurzlabel aus help ableiten (erster Satz). */
export function shortHelp(node: SchemaNode): string | undefined {
  if (!node.help) return undefined;
  const s = node.help.trim();
  return s.length > 140 ? s.slice(0, 137) + '…' : s;
}

/** Liefert ein togglebares Status-Feld (enable/disable) eines Tabellenobjekts, sonst null. */
export function statusToggle(node: SchemaNode): { field: string; on: string; off: string } | null {
  const status = node.children?.status;
  if (!status || status.type !== 'option' || status.multiple_values) return null;
  const opts = (status.options ?? []).map((o) => o.name);
  if (opts.includes('enable') && opts.includes('disable')) return { field: 'status', on: 'enable', off: 'disable' };
  return null;
}

/** Sichtbare Felder eines firewall.address je nach Typ (wie FortiGates New-Address-Dialog). */
export function addressRelevantFields(values: Record<string, unknown>): Set<string> {
  const base = ['name', 'type', 'comment'];
  const byType: Record<string, string[]> = {
    ipmask: ['subnet'],
    iprange: ['start-ip', 'end-ip'],
    fqdn: ['fqdn', 'cache-ttl'],
    geography: ['subnet-name'],
    wildcard: ['wildcard'],
    dynamic: ['obj-type', 'list'],
    'interface-subnet': ['interface', 'subnet'],
    mac: ['macaddr', 'obj-type'],
  };
  const type = String(values.type ?? 'ipmask');
  return new Set([...base, ...(byType[type] ?? ['subnet'])]);
}

/** Gruppen-Objekt? Liefert den Namen des Mitglieder-Feldes (z.B. "member"), sonst null. */
export function groupMemberField(node: SchemaNode): string | null {
  const m = node.children?.member;
  if (m && m.category === 'table') return 'member';
  return null;
}

/** Mehrspaltig anzeigen? Komplexe/Tabellen-Felder brauchen volle Breite. */
export function isWideField(node: SchemaNode): boolean {
  return (
    node.category === 'complex' ||
    node.category === 'table' ||
    node.type === 'var-string' ||
    (node.type === 'option' && !!node.multiple_values)
  );
}
