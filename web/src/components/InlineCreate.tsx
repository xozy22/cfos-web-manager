// "+ Neu"-Schaltflaeche fuer Referenzfelder: legt das Zielobjekt direkt an,
// ohne die aktuelle Seite zu verlassen (wie die FortiGate-GUI).

import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type { SchemaEntry } from '../schema/types';
import { cmdbPath as toCmdbPath } from '../schema/types';
import type { SchemaRegistry } from '../schema/registry';
import { useCmdbCreate } from '../api/hooks';
import { labelForObject } from '../schema/nav';
import { SchemaForm } from './SchemaForm';
import { Modal } from './common';
import { useToast } from './Toast';
import { ApiError } from '../api/client';
import { useT, useSettings } from '../settings';

interface Target { entry: SchemaEntry; objectKey: string }

export function InlineCreateButton({
  datasources, registry, onCreated,
}: {
  datasources: string[];
  registry: SchemaRegistry;
  onCreated: (mkey: string) => void;
}) {
  const { lang, t } = useSettings();
  const [menuOpen, setMenuOpen] = useState(false);
  const [creating, setCreating] = useState<Target | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) setMenuOpen(false); }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  // Anlegbare Zieltypen (Tabellen) aus den Datasources
  const targets: Target[] = [];
  const seen = new Set<string>();
  for (const ds of datasources) {
    const r = registry.resolveDatasource(ds);
    if (!r.known || seen.has(r.objectKey)) continue;
    const entry = registry.get(r.objectKey);
    if (entry?.schema.category === 'table') {
      seen.add(r.objectKey);
      targets.push({ entry, objectKey: r.objectKey });
    }
  }
  if (targets.length === 0) return null;

  function start(tgt: Target) { setCreating(tgt); setMenuOpen(false); }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="btn btn-sm" title={t('Create new object', 'Neues Objekt anlegen')}
        onClick={() => (targets.length === 1 ? start(targets[0]) : setMenuOpen((o) => !o))}>
        <Plus size={14} /> {t('New', 'Neu')}
      </button>

      {menuOpen && targets.length > 1 && (
        <div className="create-menu">
          {targets.map((tgt) => (
            <button key={tgt.objectKey} type="button" className="switcher-item" onClick={() => start(tgt)}>
              <Plus size={13} className="dim" /> {labelForObject(tgt.objectKey, tgt.entry.name, lang)}
            </button>
          ))}
        </div>
      )}

      {creating && (
        <Modal wide title={t(`New: ${labelForObject(creating.objectKey, creating.entry.name, lang)}`, `Neu: ${labelForObject(creating.objectKey, creating.entry.name, lang)}`)} onClose={() => setCreating(null)}>
          <InlineCreateForm
            entry={creating.entry}
            registry={registry}
            onDone={(mkey) => { setCreating(null); onCreated(mkey); }}
            onCancel={() => setCreating(null)}
          />
        </Modal>
      )}
    </div>
  );
}

function InlineCreateForm({
  entry, registry, onDone, onCancel,
}: {
  entry: SchemaEntry;
  registry: SchemaRegistry;
  onDone: (mkey: string) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const cmdbPath = toCmdbPath(entry.path, entry.name);
  const create = useCmdbCreate(cmdbPath);
  const toast = useToast();
  const mkey = entry.schema.mkey ?? 'name';

  async function submit(payload: Record<string, unknown>) {
    try {
      await create.mutateAsync(payload);
      toast.success(t('Created', 'Angelegt'), `${entry.name} ${t(`"${payload[mkey]}"`, `„${payload[mkey]}“`)}`);
      onDone(String(payload[mkey]));
    } catch (err) {
      toast.error(t('Create failed', 'Anlegen fehlgeschlagen'), err instanceof ApiError ? err.message : String(err));
    }
  }

  return (
    <SchemaForm
      entry={entry}
      registry={registry}
      initial={null}
      busy={create.isPending}
      onSubmit={submit}
      onCancel={onCancel}
    />
  );
}
