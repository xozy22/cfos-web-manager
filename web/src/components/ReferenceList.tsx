// Zeigt Referenzen (ReferenceHit[]) gruppiert nach Quell-Objekttyp.

import { useMemo } from 'react';
import type { ReferenceHit } from '../api/hooks';
import { labelForObject } from '../schema/nav';
import { useSettings } from '../settings';

export function ReferenceList({ hits }: { hits: ReferenceHit[] }) {
  const { lang } = useSettings();
  const groups = useMemo(() => {
    const m = new Map<string, ReferenceHit[]>();
    for (const h of hits) {
      if (!m.has(h.objectKey)) m.set(h.objectKey, []);
      m.get(h.objectKey)!.push(h);
    }
    return [...m.entries()];
  }, [hits]);

  return (
    <ul className="ref-list">
      {groups.map(([ok, hs]) => (
        <li key={ok}>
          <span className="ref-type">{labelForObject(ok, ok.split('/').pop() || ok, lang)}</span>
          <span className="ref-items">
            {hs.map((h, i) => (
              <span key={i} className="chip" style={{ height: 19 }}>
                {h.label}<span className="dim" style={{ fontSize: 9 }}>· {h.field}</span>
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}
