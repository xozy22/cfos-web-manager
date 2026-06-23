// CRUD-Editor fuer ein Tabellenobjekt (Liste + Anlegen/Bearbeiten/Loeschen/Bulk).
// Aus ObjectPage extrahiert, damit auch die Tab-Sammelseiten ihn nutzen koennen.

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCmdbList, useCmdbCreate, useCmdbUpdate, useCmdbDelete } from '../api/hooks';
import { cmdb, ApiError } from '../api/client';
import { objectKey, cmdbPath as toCmdbPath } from '../schema/types';
import type { SchemaEntry } from '../schema/types';
import type { SchemaRegistry } from '../schema/registry';
import { statusToggle, addressRelevantFields } from '../schema/values';
import { SchemaForm } from './SchemaForm';
import { SchemaTable } from './SchemaTable';
import { PolicyTable } from './PolicyTable';
import { VipTable } from './VipTable';
import { Modal, LoadingState, ErrorState } from './common';
import { DeleteDialog } from './DeleteDialog';
import { useToast } from './Toast';
import { useT } from '../settings';

export function TableEditor({ entry, registry }: { entry: SchemaEntry; registry: SchemaRegistry }) {
  const t = useT();
  const cmdbPath = toCmdbPath(entry.path, entry.name);
  const key = objectKey(entry.path, entry.name);
  const list = useCmdbList(cmdbPath);
  const create = useCmdbCreate(cmdbPath);
  const update = useCmdbUpdate(cmdbPath);
  const del = useCmdbDelete(cmdbPath);
  const toast = useToast();
  const qc = useQueryClient();

  const mkey = entry.schema.mkey ?? 'name';
  const statusInfo = statusToggle(entry.schema);
  const [editor, setEditor] = useState<{ initial: Record<string, unknown> | null } | null>(null);
  const [toDelete, setToDelete] = useState<Record<string, unknown> | null>(null);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  const rows = (list.data?.results ?? []) as Array<Record<string, unknown>>;

  async function handleToggleStatus(row: Record<string, unknown>) {
    if (!statusInfo) return;
    const id = String(row[mkey]);
    const next = String(row[statusInfo.field]) === statusInfo.on ? statusInfo.off : statusInfo.on;
    setTogglingKey(id);
    try {
      await update.mutateAsync({ mkey: id, body: { ...row, [statusInfo.field]: next } });
      toast.success(next === statusInfo.on ? t('Enabled', 'Aktiviert') : t('Disabled', 'Deaktiviert'), `„${id}“`);
    } catch (err) {
      toast.error(t('Status change failed', 'Statuswechsel fehlgeschlagen'), err instanceof ApiError ? err.message : String(err));
    } finally {
      setTogglingKey(null);
    }
  }

  async function handleBulkDelete(rowsToDelete: Array<Record<string, unknown>>) {
    let ok = 0; let fail = 0;
    for (const r of rowsToDelete) {
      try { await cmdb.remove(cmdbPath, String(r[mkey])); ok++; } catch { fail++; }
    }
    qc.invalidateQueries({ queryKey: ['cmdb', cmdbPath] });
    if (fail) toast.error(t(`${ok} deleted, ${fail} failed`, `${ok} geloescht, ${fail} fehlgeschlagen`));
    else toast.success(t('Deleted', 'Geloescht'), t(`${ok} entries removed.`, `${ok} Eintraege entfernt.`));
  }

  async function handleBulkToggle(rowsToToggle: Array<Record<string, unknown>>, enable: boolean) {
    if (!statusInfo) return;
    const target = enable ? statusInfo.on : statusInfo.off;
    let ok = 0; let fail = 0;
    for (const r of rowsToToggle) {
      try { await cmdb.update(cmdbPath, String(r[mkey]), { ...r, [statusInfo.field]: target }); ok++; } catch { fail++; }
    }
    qc.invalidateQueries({ queryKey: ['cmdb', cmdbPath] });
    const verb = enable ? 'aktiviert' : 'deaktiviert';
    const verbEn = enable ? 'enabled' : 'disabled';
    if (fail) toast.error(t(`${ok} ${verbEn}, ${fail} failed`, `${ok} ${verb}, ${fail} fehlgeschlagen`));
    else toast.success(t('Done', 'Erledigt'), t(`${ok} entries ${verbEn}.`, `${ok} Eintraege ${verb}.`));
  }

  async function handleSubmit(payload: Record<string, unknown>) {
    const isCreate = editor?.initial === null;
    try {
      if (isCreate) {
        await create.mutateAsync(payload);
        toast.success(t('Created', 'Angelegt'), t(`${entry.name} „${payload[mkey]}“ was created.`, `${entry.name} „${payload[mkey]}“ wurde erstellt.`));
      } else {
        const id = String(editor?.initial?.[mkey]);
        await update.mutateAsync({ mkey: id, body: payload });
        toast.success(t('Saved', 'Gespeichert'), t(`Changes to „${id}“ applied.`, `Aenderungen an „${id}“ uebernommen.`));
      }
      setEditor(null);
    } catch (err) {
      toast.error(t('Failed', 'Fehlgeschlagen'), err instanceof ApiError ? err.message : String(err));
    }
  }

  async function handleDelete() {
    if (!toDelete) return;
    try {
      await del.mutateAsync(String(toDelete[mkey]));
      toast.success(t('Deleted', 'Geloescht'), t(`„${toDelete[mkey]}“ was removed.`, `„${toDelete[mkey]}“ wurde entfernt.`));
      setToDelete(null);
    } catch (err) {
      toast.error(t('Delete failed', 'Loeschen fehlgeschlagen'), err instanceof ApiError ? err.message : String(err));
    }
  }

  function cloneRow(row: Record<string, unknown>): Record<string, unknown> {
    const copy = { ...row };
    if (entry.schema.mkey_type === 'string') copy[mkey] = `${row[mkey]}_copy`;
    else delete copy[mkey];
    return copy;
  }

  const isPolicy = key === 'firewall/policy' || key === 'firewall/security-policy';
  const isVip = key === 'firewall/vip';
  const isAddress = key === 'firewall/address';

  if (list.isLoading) return <LoadingState />;
  if (list.error) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;

  const tableProps = {
    entry, rows,
    onCreate: () => setEditor({ initial: null }),
    onEdit: (row: Record<string, unknown>) => setEditor({ initial: row }),
    onClone: (row: Record<string, unknown>) => setEditor({ initial: cloneRow(row) }),
    onDelete: (row: Record<string, unknown>) => setToDelete(row),
  };

  return (
    <>
      {isPolicy ? (
        <PolicyTable {...tableProps} togglingKey={togglingKey} onToggleStatus={statusInfo ? handleToggleStatus : undefined} />
      ) : isVip ? (
        <VipTable {...tableProps} />
      ) : (
        <SchemaTable
          {...tableProps}
          registry={registry}
          togglingKey={togglingKey}
          onToggleStatus={statusInfo ? handleToggleStatus : undefined}
          onBulkDelete={handleBulkDelete}
          onBulkToggle={statusInfo ? handleBulkToggle : undefined}
        />
      )}

      {editor && (
        <Modal wide title={editor.initial === null ? t(`New: ${entry.name}`, `Neu: ${entry.name}`) : t(`Edit: ${editor.initial[mkey]}`, `Bearbeiten: ${editor.initial[mkey]}`)} onClose={() => setEditor(null)}>
          <SchemaForm
            entry={entry}
            registry={registry}
            initial={editor.initial}
            busy={create.isPending || update.isPending}
            onSubmit={handleSubmit}
            onCancel={() => setEditor(null)}
            relevantFields={isAddress ? addressRelevantFields : undefined}
          />
        </Modal>
      )}

      {toDelete && (
        <DeleteDialog registry={registry} entry={entry} row={toDelete} busy={del.isPending}
          onConfirm={handleDelete} onCancel={() => setToDelete(null)} />
      )}
    </>
  );
}
