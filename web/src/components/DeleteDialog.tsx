// Loesch-Bestaetigung mit "Wo verwendet?"-Pruefung.

import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import type { SchemaEntry } from '../schema/types';
import { objectKey } from '../schema/types';
import type { SchemaRegistry } from '../schema/registry';
import { useReferences } from '../api/hooks';
import { ReferenceList } from './ReferenceList';
import { Modal } from './common';
import { useT } from '../settings';

interface Props {
  registry: SchemaRegistry;
  entry: SchemaEntry;
  row: Record<string, unknown>;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteDialog({ registry, entry, row, busy, onConfirm, onCancel }: Props) {
  const t = useT();
  const mkey = entry.schema.mkey ?? 'name';
  const value = String(row[mkey]);
  const key = objectKey(entry.path, entry.name);
  const { hits, loading, checked } = useReferences(registry, key, value);
  const inUse = hits.length > 0;

  return (
    <Modal
      title={t('Delete entry?', 'Eintrag loeschen?')}
      onClose={onCancel}
      footer={
        <>
          <button className="btn" onClick={onCancel} disabled={busy}>{t('Cancel', 'Abbrechen')}</button>
          <button className="btn btn-danger" onClick={onConfirm} disabled={busy || loading}>
            {busy ? <span className="spinner" /> : <AlertTriangle size={15} />}
            {inUse ? t('Delete anyway', 'Trotzdem loeschen') : t('Delete', 'Loeschen')}
          </button>
        </>
      }
    >
      <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}>
        {t('Delete', 'Soll')} <span className="mono" style={{ color: 'var(--text)' }}>{value}</span> {t('from', 'aus')}{' '}
        <span className="mono">{entry.path}.{entry.name}</span>{t('?', ' geloescht werden?')}
      </div>

      <div style={{ marginTop: 14 }}>
        {loading && (
          <div className="ref-box" style={{ color: 'var(--text-dim)' }}>
            <Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} /> {t('Checking usage…', 'Pruefe Verwendung…')}
          </div>
        )}
        {!loading && checked && !inUse && (
          <div className="ref-box ok">
            <CheckCircle2 size={15} color="var(--green)" /> {t('No usage found – safe to delete.', 'Keine Verwendung gefunden – sicher zu loeschen.')}
          </div>
        )}
        {!loading && inUse && (
          <div className="ref-box warn">
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <AlertTriangle size={15} color="var(--amber)" />
              <b style={{ color: 'var(--text)' }}>{t(`Still referenced by ${hits.length} object(s)`, `Wird noch von ${hits.length} Objekt(en) referenziert`)}</b>
            </div>
            <ReferenceList hits={hits} />
            <div className="dim" style={{ fontSize: 'var(--fs-xs)', marginTop: 8 }}>
              {t('Deleting may affect these configurations.', 'Das Loeschen kann diese Konfigurationen beeintraechtigen.')}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
