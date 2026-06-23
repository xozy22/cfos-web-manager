// Schema-Registry: macht das CMDB-Schema durchsuchbar und loest Referenzen auf.

import type { SchemaEntry, SchemaResponse } from './types';
import { objectKey, cmdbPath } from './types';

export interface DatasourceRef {
  raw: string;
  /** objectKey "<path>/<name>" des Zielobjekts */
  objectKey: string;
  /** REST-Pfad zum Laden der Liste */
  cmdbPath: string;
  /** Feld, das den Wert/Anzeigetext liefert (i.d.R. der mkey) */
  field: string;
  /** Existiert das Zielobjekt im geladenen Schema? */
  known: boolean;
}

export class SchemaRegistry {
  readonly entries: SchemaEntry[];
  readonly byKey = new Map<string, SchemaEntry>();
  readonly meta: { serial?: string; version?: string; build?: number; source?: string };

  constructor(resp: SchemaResponse) {
    this.entries = resp.results ?? [];
    for (const e of this.entries) {
      this.byKey.set(objectKey(e.path, e.name), e);
    }
    this.meta = {
      serial: resp.serial,
      version: resp.version,
      build: resp.build,
      source: resp.source,
    };
  }

  get(key: string): SchemaEntry | undefined {
    return this.byKey.get(key);
  }

  /** "firewall.address.name" -> { objectKey: "firewall/address", field: "name" }.
   *  Der cmdbPath nutzt die Punkt-Notation des Schema-Entrys (FortiOS-Format). */
  resolveDatasource(raw: string): DatasourceRef {
    const parts = raw.split('.');
    const field = parts[parts.length - 1];
    const key = parts.slice(0, -1).join('/');
    const entry = this.byKey.get(key);
    return {
      raw,
      objectKey: key,
      cmdbPath: entry ? `cmdb/${entry.path}/${entry.name}` : `cmdb/${key}`,
      field,
      known: !!entry,
    };
  }

  /** mkey-Feldname eines Tabellenobjekts (z.B. "name", "policyid"). */
  mkeyOf(key: string): string | undefined {
    return this.byKey.get(key)?.schema.mkey;
  }

  // Reverse-Index: welcher Objekttyp referenziert welches Ziel ueber welches Feld?
  private _refIndex: Map<string, RefSource[]> | null = null;

  private buildRefIndex(): Map<string, RefSource[]> {
    const idx = new Map<string, RefSource[]>();
    const add = (targetKey: string, src: RefSource) => {
      if (!idx.has(targetKey)) idx.set(targetKey, []);
      idx.get(targetKey)!.push(src);
    };
    for (const entry of this.entries) {
      const fromKey = objectKey(entry.path, entry.name);
      for (const [fieldName, node] of Object.entries(entry.schema.children ?? {})) {
        // direktes Referenzfeld
        if (node.category === 'unitary' && node.datasource?.length) {
          for (const ds of node.datasource) {
            const t = this.resolveDatasource(ds);
            if (t.known) add(t.objectKey, { objectKey: fromKey, cmdbPath: cmdbPath(entry.path, entry.name), field: fieldName, isMember: false, targetField: t.field });
          }
        }
        // Member-Tabelle (z. B. srcaddr, member)
        if (node.category === 'table') {
          const inner = node.children?.[node.mkey ?? 'name'] ?? Object.values(node.children ?? {})[0];
          for (const ds of inner?.datasource ?? []) {
            const t = this.resolveDatasource(ds);
            if (t.known) add(t.objectKey, { objectKey: fromKey, cmdbPath: cmdbPath(entry.path, entry.name), field: fieldName, isMember: true, memberField: node.mkey ?? 'name', targetField: t.field });
          }
        }
      }
    }
    return idx;
  }

  /** Objekttypen/Felder, die auf das Zielobjekt verweisen koennen. */
  referenceSources(targetKey: string): RefSource[] {
    if (!this._refIndex) this._refIndex = this.buildRefIndex();
    return this._refIndex.get(targetKey) ?? [];
  }
}

export interface RefSource {
  objectKey: string;   // wer referenziert (z. B. "firewall/policy")
  cmdbPath: string;    // REST-Pfad der Quelle
  field: string;       // Feldname in der Quelle (z. B. "srcaddr")
  isMember: boolean;   // Member-Tabelle?
  memberField?: string;
  targetField: string; // Feld im Ziel (i. d. R. mkey)
}

export { objectKey, cmdbPath };
