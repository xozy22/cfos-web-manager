// Generische Tabellendarstellung fuer CMDB-Tabellenobjekte.

import { Fragment, useMemo, useState } from 'react';
import { Pencil, Trash2, Plus, Search, Copy, Power, Link2, ChevronRight, X, Boxes } from 'lucide-react';
import type { SchemaEntry, SchemaNode } from '../schema/types';
import { objectKey } from '../schema/types';
import type { SchemaRegistry } from '../schema/registry';
import { visibleChildren, memberToArray, optionToArray, statusToggle, groupMemberField } from '../schema/values';
import { useReferenceCounts, type ReferenceHit } from '../api/hooks';
import { valueBadge, EmptyState, Modal, ConfirmDialog } from './common';
import { ReferenceList } from './ReferenceList';
import { usePagination, Pagination } from './Pagination';
import { useT } from '../settings';

export interface Column { key: string; node: SchemaNode; label: string }

const COLUMN_PRIORITY = [
  'name', 'policyid', 'id', 'seq-num', 'status', 'action', 'nat', 'type', 'subnet',
  'start-ip', 'end-ip', 'extip', 'mappedip', 'interface', 'ip', 'protocol', 'tcp-portrange',
  'udp-portrange', 'fqdn', 'member', 'schedule', 'comment', 'comments',
];

export function pickColumns(entry: SchemaEntry, max = 5): Column[] {
  const children = visibleChildren(entry.schema);
  const mkey = entry.schema.mkey;
  const out: Column[] = [];
  const used = new Set<string>();

  if (mkey && entry.schema.children?.[mkey]) {
    out.push({ key: mkey, node: entry.schema.children[mkey], label: mkey });
    used.add(mkey);
  }
  // bevorzugte Felder
  for (const name of COLUMN_PRIORITY) {
    if (out.length >= max) break;
    if (used.has(name)) continue;
    const child = entry.schema.children?.[name];
    if (child && child.category === 'unitary') { out.push({ key: name, node: child, label: name }); used.add(name); }
  }
  // mit weiteren unitary-Feldern auffuellen
  for (const [k, child] of children) {
    if (out.length >= max) break;
    if (used.has(k) || child.category !== 'unitary') continue;
    if (k === 'comment' || k === 'comments') continue;
    out.push({ key: k, node: child, label: k });
    used.add(k);
  }
  return out;
}

export function CellValue({ node, value }: { node: SchemaNode; value: unknown }) {
  if (node.category === 'table') {
    const field = node.mkey ?? 'name';
    const arr = memberToArray(value, field);
    if (arr.length === 0) return <span className="dim">–</span>;
    return (
      <span className="chip-group">
        {arr.slice(0, 3).map((v) => <span key={v} className="chip" style={{ height: 20 }}>{v}</span>)}
        {arr.length > 3 && <span className="dim" style={{ fontSize: 'var(--fs-xs)' }}>+{arr.length - 3}</span>}
      </span>
    );
  }
  if (node.type === 'option') {
    if (node.multiple_values) {
      const arr = optionToArray(value);
      return arr.length ? <span className="mono" style={{ fontSize: 'var(--fs-xs)' }}>{arr.join(', ')}</span> : <span className="dim">–</span>;
    }
    const s = String(value ?? '');
    if (!s) return <span className="dim">–</span>;
    const b = valueBadge(s);
    return <span className={`badge ${b.cls}`}><span className="badge-dot" />{b.label}</span>;
  }
  const s = String(value ?? '');
  if (!s) return <span className="dim">–</span>;
  const mono = /ip|mac|uuid|address|net|prefix|port|integer/.test(node.type ?? '') || node.type === 'integer';
  return <span className={mono ? 'mono' : ''}>{s}</span>;
}

interface Props {
  entry: SchemaEntry;
  rows: Array<Record<string, unknown>>;
  registry?: SchemaRegistry;
  togglingKey?: string | null;
  onToggleStatus?: (row: Record<string, unknown>) => void;
  onCreate: () => void;
  onEdit: (row: Record<string, unknown>) => void;
  onClone: (row: Record<string, unknown>) => void;
  onDelete: (row: Record<string, unknown>) => void;
  onBulkDelete?: (rows: Array<Record<string, unknown>>) => Promise<void>;
  onBulkToggle?: (rows: Array<Record<string, unknown>>, enable: boolean) => Promise<void>;
}

export function SchemaTable({
  entry, rows, registry, togglingKey, onToggleStatus, onCreate, onEdit, onClone, onDelete, onBulkDelete, onBulkToggle,
}: Props) {
  const t = useT();
  const [q, setQ] = useState('');
  const mkey = entry.schema.mkey ?? 'name';
  const statusInfo = statusToggle(entry.schema);
  const memberField = groupMemberField(entry.schema);
  const columns = useMemo(() => pickColumns(entry), [entry]);
  const [refModal, setRefModal] = useState<{ label: string; hits: ReferenceHit[] } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [bulkConfirm, setBulkConfirm] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const { map: refMap, hasSources } = useReferenceCounts(registry, objectKey(entry.path, entry.name), rows.length > 0);

  // Suche nur ueber mkey + sichtbare Spalten (schnell auch bei tausenden Zeilen)
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((r) => {
      if (String(r[mkey] ?? '').toLowerCase().includes(needle)) return true;
      for (const c of columns) {
        const v = r[c.key];
        if (v == null) continue;
        const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
        if (s.toLowerCase().includes(needle)) return true;
      }
      return false;
    });
  }, [rows, q, columns, mkey]);

  const pager = usePagination(filtered);

  const selectable = !!onBulkDelete;
  const selectedRows = filtered.filter((r) => selected.has(String(r[mkey])));
  const allSelected = filtered.length > 0 && filtered.every((r) => selected.has(String(r[mkey])));

  function toggleSel(id: string) {
    setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(filtered.map((r) => String(r[mkey]))));
  }
  function toggleExpand(id: string) {
    setExpanded((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  async function runBulkDelete() {
    if (!onBulkDelete) return;
    setBulkBusy(true);
    try { await onBulkDelete(selectedRows); setSelected(new Set()); setBulkConfirm(false); }
    finally { setBulkBusy(false); }
  }
  async function runBulkToggle(enable: boolean) {
    if (!onBulkToggle) return;
    setBulkBusy(true);
    try { await onBulkToggle(selectedRows, enable); setSelected(new Set()); }
    finally { setBulkBusy(false); }
  }

  const colCount = (selectable ? 1 : 0) + (memberField ? 1 : 0) + columns.length + (hasSources ? 1 : 0) + 1;

  return (
    <>
      <div className="toolbar">
        <div className="search-box">
          <Search size={14} />
          <input className="input" placeholder={t('Filter…', 'Filtern…')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <span className="dim" style={{ fontSize: 'var(--fs-xs)' }}>{filtered.length} / {rows.length}</span>
        <div style={{ marginLeft: 'auto' }}>
          <button className="btn btn-primary btn-sm" onClick={onCreate}><Plus size={15} /> {t('New', 'Neu')}</button>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="bulk-bar">
          <span><b>{selected.size}</b> {t('selected', 'ausgewaehlt')}</span>
          {statusInfo && onBulkToggle && (
            <>
              <button className="btn btn-sm" disabled={bulkBusy} onClick={() => runBulkToggle(true)}><Power size={14} color="var(--green)" /> {t('Enable', 'Aktivieren')}</button>
              <button className="btn btn-sm" disabled={bulkBusy} onClick={() => runBulkToggle(false)}><Power size={14} color="var(--text-dim)" /> {t('Disable', 'Deaktivieren')}</button>
            </>
          )}
          <button className="btn btn-danger btn-sm" disabled={bulkBusy} onClick={() => setBulkConfirm(true)}><Trash2 size={14} /> {t('Delete', 'Loeschen')}</button>
          <button className="btn-ghost btn-sm" disabled={bulkBusy} onClick={() => setSelected(new Set())} style={{ marginLeft: 'auto' }}><X size={14} /> {t('Clear', 'Aufheben')}</button>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="card"><EmptyState label={t('No entries yet.', 'Noch keine Eintraege vorhanden.')}
          action={<button className="btn btn-primary btn-sm" onClick={onCreate}><Plus size={14} /> {t('Create first entry', 'Ersten Eintrag anlegen')}</button>} /></div>
      ) : (
        <>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                {selectable && <th style={{ width: 36 }}><input type="checkbox" className="chk" checked={allSelected} onChange={toggleAll} /></th>}
                {memberField && <th style={{ width: 28 }} />}
                {columns.map((c) => <th key={c.key}>{c.label}</th>)}
                {hasSources && <th style={{ width: 64 }}>{t('Ref.', 'Ref.')}</th>}
                <th className="col-actions">{t('Actions', 'Aktionen')}</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((row, i) => {
                const id = String(row[mkey] ?? i);
                const off = statusInfo && String(row[statusInfo.field]) === statusInfo.off;
                const isSel = selected.has(id);
                const members = memberField ? memberToArray(row[memberField], 'name') : [];
                const isOpen = expanded.has(id);
                return (
                <Fragment key={id}>
                <tr className="row-click" style={{ ...(off ? { opacity: 0.5 } : {}), ...(isSel ? { background: 'var(--accent-soft)' } : {}) }} onClick={() => onEdit(row)}>
                  {selectable && (
                    <td onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" className="chk" checked={isSel} onChange={() => toggleSel(id)} />
                    </td>
                  )}
                  {memberField && (
                    <td onClick={(e) => e.stopPropagation()}>
                      {members.length > 0 && (
                        <button className="btn-ghost btn-icon btn-sm" title={isOpen ? t('Collapse', 'Zuklappen') : t('Show members', 'Mitglieder zeigen')} onClick={() => toggleExpand(id)}>
                          <ChevronRight size={14} style={{ transform: isOpen ? 'rotate(90deg)' : 'none', transition: 'transform 0.13s' }} />
                        </button>
                      )}
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} className={c.key === mkey ? 'mono' : ''}>
                      <CellValue node={c.node} value={row[c.key]} />
                    </td>
                  ))}
                  {hasSources && (
                    <td onClick={(e) => e.stopPropagation()}>
                      {(() => {
                        const refs = refMap.get(String(row[mkey])) ?? [];
                        return refs.length > 0 ? (
                          <button className="ref-badge" title={t('Show usage', 'Verwendung anzeigen')} onClick={() => setRefModal({ label: String(row[mkey]), hits: refs })}>
                            <Link2 size={11} /> {refs.length}
                          </button>
                        ) : <span className="dim" style={{ fontSize: 'var(--fs-xs)' }}>—</span>;
                      })()}
                    </td>
                  )}
                  <td className="col-actions" onClick={(e) => e.stopPropagation()}>
                    <div style={{ display: 'inline-flex', gap: 4 }}>
                      {onToggleStatus && statusInfo && (
                        <button className="btn-ghost btn-icon btn-sm" title={off ? t('Enable', 'Aktivieren') : t('Disable', 'Deaktivieren')}
                          disabled={togglingKey === id} onClick={() => onToggleStatus(row)}>
                          {togglingKey === id ? <span className="spinner" /> : <Power size={14} color={off ? 'var(--text-dim)' : 'var(--green)'} />}
                        </button>
                      )}
                      <button className="btn-ghost btn-icon btn-sm" title={t('Edit', 'Bearbeiten')} onClick={() => onEdit(row)}><Pencil size={14} /></button>
                      <button className="btn-ghost btn-icon btn-sm" title={t('Duplicate', 'Duplizieren')} onClick={() => onClone(row)}><Copy size={14} /></button>
                      <button className="btn-ghost btn-icon btn-sm" title={t('Delete', 'Loeschen')} onClick={() => onDelete(row)}><Trash2 size={14} color="var(--red)" /></button>
                    </div>
                  </td>
                </tr>
                {memberField && isOpen && (
                  <tr className="member-row">
                    <td colSpan={colCount}>
                      <div className="member-expand">
                        <Boxes size={13} className="dim" />
                        <span className="dim" style={{ fontSize: 'var(--fs-xs)' }}>{t(`${members.length} members:`, `${members.length} Mitglieder:`)}</span>
                        <span className="chip-group">
                          {members.map((m) => <span key={m} className="chip" style={{ height: 20 }}>{m}</span>)}
                        </span>
                      </div>
                    </td>
                  </tr>
                )}
                </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination {...pager} />
        </>
      )}

      {refModal && (
        <Modal title={<>{t('Usage of', 'Verwendung von')} <span className="mono">{refModal.label}</span></>} onClose={() => setRefModal(null)}>
          <div className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 12 }}>
            {t(`Referenced by ${refModal.hits.length} object(s):`, `Wird von ${refModal.hits.length} Objekt(en) referenziert:`)}
          </div>
          <ReferenceList hits={refModal.hits} />
        </Modal>
      )}

      {bulkConfirm && (
        <ConfirmDialog
          danger
          title={t(`Delete ${selected.size} entries?`, `${selected.size} Eintraege loeschen?`)}
          message={<>{t(`The ${selected.size} selected entries from`, `Die ${selected.size} ausgewaehlten Eintraege aus`)} <span className="mono">{entry.path}.{entry.name}</span> {t('will be deleted. This cannot be undone.', 'werden geloescht. Das kann nicht rueckgaengig gemacht werden.')}</>}
          confirmLabel={t(`Delete ${selected.size}`, `${selected.size} loeschen`)}
          busy={bulkBusy}
          onConfirm={runBulkDelete}
          onCancel={() => setBulkConfirm(false)}
        />
      )}
    </>
  );
}
