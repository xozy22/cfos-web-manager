// Einheitliche Referenz-Zeile zu einem Objekt: API-Pfad, Anzahl, Hilfetext.
// z.B.  firewall.policy · 3 Eintraege · Configure IPv4/IPv6 policies

import { useCmdbList } from '../api/hooks';
import { cmdbPath as toCmdbPath } from '../schema/types';
import type { SchemaEntry } from '../schema/types';
import { useT } from '../settings';

export function ObjectMeta({ entry, style }: { entry: SchemaEntry; style?: React.CSSProperties }) {
  const t = useT();
  const isTable = entry.schema.category === 'table';
  // Zaehler nur fuer Tabellen laden (Query ist gecacht – kein doppelter Request)
  const list = useCmdbList(toCmdbPath(entry.path, entry.name), { enabled: isTable });
  const count = isTable && Array.isArray(list.data?.results) ? list.data!.results!.length : undefined;

  return (
    <div className="page-sub" style={style}>
      <span className="mono" style={{ color: 'var(--accent)' }}>{entry.path}.{entry.name}</span>
      {count !== undefined && <> · {t(`${count} entries`, `${count} Eintraege`)}</>}
      {!isTable && <> · {t('Single configuration', 'Einzelkonfiguration')}</>}
      {entry.schema.help && <> · {entry.schema.help.replace(/\.$/, '')}</>}
    </div>
  );
}
