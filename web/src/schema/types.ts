// TypeScript-Abbild des FortiOS/cFOS CMDB-Schemas

export type Category = 'table' | 'complex' | 'unitary';

export type FieldType =
  | 'string'
  | 'var-string'
  | 'option'
  | 'integer'
  | 'user'
  | 'password'
  | 'password-3'
  | 'uuid'
  | 'mac-address'
  | 'ipv4-address'
  | 'ipv4-address-any'
  | 'ipv4-classnet'
  | 'ipv4-classnet-any'
  | 'ipv4-classnet-host'
  | 'ipv4-netmask'
  | 'ipv6-address'
  | 'ipv6-network'
  | 'ipv6-prefix'
  | (string & {});

export interface SchemaOption {
  name: string;
  help?: string;
}

export interface SchemaNode {
  name: string;
  category: Category;
  type?: FieldType;
  help?: string;
  required?: boolean;
  readonly?: boolean;
  size?: number;
  default?: unknown;
  options?: SchemaOption[];
  multiple_values?: boolean;
  max_num_values?: number;
  datasource?: string[];
  'min-value'?: number;
  'max-value'?: number;
  children?: Record<string, SchemaNode>;

  // Tabellen-spezifisch
  mkey?: string;
  mkey_type?: string;
  member_table?: boolean;
  max_table_size?: number;
}

export interface SchemaEntry {
  path: string; // z.B. "firewall", "firewall.service", "system"
  name: string; // z.B. "policy", "address"
  schema: SchemaNode;
}

export interface SchemaResponse {
  source?: 'live' | 'local';
  status: string;
  results: SchemaEntry[];
  serial?: string;
  version?: string;
  build?: number;
}

/** Interner, URL-sicherer Schluessel eines Objekttyps: "<path>/<name>" mit Punkten -> Slashes.
 *  Nur fuer Routing/Registry-Lookup – NICHT fuer die cFOS-API. */
export function objectKey(path: string, name: string): string {
  return `${path}/${name}`.replace(/\./g, '/');
}

/** REST-Pfad fuer die cFOS-API: cmdb/<path>/<name>.
 *  Der path behaelt seine Punkt-Notation (z.B. "firewall.service/custom") –
 *  FortiOS erwartet genau dieses Format, NICHT "firewall/service/custom". */
export function cmdbPath(path: string, name: string): string {
  return `cmdb/${path}/${name}`;
}

/** Ist dieses Objekt eine Tabelle (Liste mit mehreren Eintraegen)? */
export function isTable(entry: SchemaEntry): boolean {
  return entry.schema.category === 'table';
}
