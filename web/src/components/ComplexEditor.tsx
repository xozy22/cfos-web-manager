// Editor fuer ein einzelnes complex-Konfigurationsobjekt (Laden + Speichern).
// Wird von der generischen Objektseite und der Syslog-Seite genutzt.

import { useMemo, useState } from 'react';
import type { SchemaEntry } from '../schema/types';
import { cmdbPath as toCmdbPath } from '../schema/types';
import type { SchemaRegistry } from '../schema/registry';
import { useCmdbList, useCmdbUpdate } from '../api/hooks';
import { ApiError } from '../api/client';
import { SchemaForm } from './SchemaForm';
import { LoadingState, ErrorState } from './common';
import { useToast } from './Toast';
import { useT } from '../settings';

export function ComplexEditor({ entry, registry }: { entry: SchemaEntry; registry: SchemaRegistry }) {
  const t = useT();
  const cmdbPath = toCmdbPath(entry.path, entry.name);
  const list = useCmdbList(cmdbPath);
  const update = useCmdbUpdate(cmdbPath);
  const toast = useToast();
  const [resetKey, setResetKey] = useState(0);

  // Bei complex liefert die API ein Objekt unter results (kein Array).
  const current = useMemo(() => {
    const r = list.data?.results as unknown;
    if (Array.isArray(r)) return (r[0] ?? {}) as Record<string, unknown>;
    return (r ?? {}) as Record<string, unknown>;
  }, [list.data]);

  async function handleSubmit(payload: Record<string, unknown>) {
    try {
      await update.mutateAsync({ mkey: null, body: payload });
      toast.success(t('Saved', 'Gespeichert'), t(`${entry.name} updated.`, `${entry.name} aktualisiert.`));
    } catch (err) {
      toast.error(t('Failed', 'Fehlgeschlagen'), err instanceof ApiError ? err.message : String(err));
    }
  }

  if (list.isLoading) return <LoadingState />;
  if (list.error) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;

  return (
    <div className="card card-pad" key={resetKey}>
      <SchemaForm
        entry={entry}
        registry={registry}
        initial={current}
        busy={update.isPending}
        onSubmit={handleSubmit}
        onCancel={() => setResetKey((k) => k + 1)}
      />
    </div>
  );
}
