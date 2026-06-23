// Spezialisierte Ansicht fuer Virtual IPs (VIP) mit Extern->Intern-Mapping.

import { useMemo, useState } from 'react';
import { Pencil, Trash2, Plus, Search, Copy, ArrowRight, Network } from 'lucide-react';
import type { SchemaEntry } from '../schema/types';
import { memberToArray } from '../schema/values';
import { EmptyState } from './common';
import { usePagination, Pagination } from './Pagination';
import { useT } from '../settings';

// extip/mappedip koennen String oder Liste von Objekten sein – tolerant zu Text.
function asText(v: unknown): string {
  if (Array.isArray(v)) {
    return v.map((x) => (x && typeof x === 'object' ? String((x as any).range ?? (x as any).name ?? '') : String(x))).filter(Boolean).join(', ');
  }
  return String(v ?? '');
}

interface Props {
  entry: SchemaEntry;
  rows: Array<Record<string, unknown>>;
  onCreate: () => void;
  onEdit: (row: Record<string, unknown>) => void;
  onClone: (row: Record<string, unknown>) => void;
  onDelete: (row: Record<string, unknown>) => void;
}

export function VipTable({ entry, rows, onCreate, onEdit, onClone, onDelete }: Props) {
  const t = useT();
  const [q, setQ] = useState('');
  const mkey = entry.schema.mkey ?? 'name';

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((r) => JSON.stringify(r).toLowerCase().includes(needle));
  }, [rows, q]);

  const pager = usePagination(filtered);

  return (
    <>
      <div className="toolbar">
        <div className="search-box">
          <Search size={14} />
          <input className="input" placeholder={t('Filter VIPs…', 'VIPs filtern…')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <span className="dim" style={{ fontSize: 'var(--fs-xs)' }}>{filtered.length} / {rows.length}</span>
        <div style={{ marginLeft: 'auto' }}>
          <button className="btn btn-primary btn-sm" onClick={onCreate}><Plus size={15} /> {t('New VIP', 'Neue VIP')}</button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="card"><EmptyState label={t('No Virtual IPs defined.', 'Keine Virtual IPs definiert.')}
          action={<button className="btn btn-primary btn-sm" onClick={onCreate}><Plus size={14} /> {t('Create first VIP', 'Erste VIP anlegen')}</button>} /></div>
      ) : (
        <>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>{t('Name', 'Name')}</th>
                <th>{t('Type', 'Typ')}</th>
                <th>{t('Ext. interface', 'Ext. Interface')}</th>
                <th>{t('Mapping (External → Internal)', 'Mapping (Extern → Intern)')}</th>
                <th>{t('Protocol', 'Protokoll')}</th>
                <th className="col-actions">{t('Actions', 'Aktionen')}</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((row, i) => {
                const type = String(row.type ?? 'static-nat');
                const pf = String(row.portforward) === 'enable';
                const extip = asText(row.extip);
                const mappedip = asText(row.mappedip);
                const extport = asText(row.extport);
                const mappedport = asText(row.mappedport);
                const extintf = String(row.extintf ?? '');
                const proto = String(row.protocol ?? '');
                return (
                  <tr key={String(row[mkey] ?? i)} className="row-click" onClick={() => onEdit(row)}>
                    <td>
                      <div style={{ fontWeight: 500 }} className="mono">{String(row.name)}</div>
                      {Boolean(row.comment) && <div className="dim truncate" style={{ fontSize: 'var(--fs-xs)', maxWidth: 180 }}>{String(row.comment)}</div>}
                    </td>
                    <td><span className="badge badge-neutral">{type}</span></td>
                    <td>{extintf ? <span className="chip" style={{ height: 20 }}>{extintf}</span> : <span className="dim">any</span>}</td>
                    <td>
                      <div className="vip-map">
                        <span className="vip-ep">
                          <span className="mono">{extip || '–'}</span>
                          {pf && extport && <span className="vip-port">:{extport}</span>}
                        </span>
                        <ArrowRight size={14} className="dim" style={{ flex: 'none' }} />
                        <span className="vip-ep">
                          <Network size={11} className="dim" />
                          <span className="mono" style={{ color: 'var(--accent)' }}>{mappedip || '–'}</span>
                          {pf && mappedport && <span className="vip-port">:{mappedport}</span>}
                        </span>
                      </div>
                    </td>
                    <td>{pf ? <span className="badge badge-blue">{proto || 'tcp'}</span> : <span className="dim">1:1 NAT</span>}</td>
                    <td className="col-actions" onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: 'inline-flex', gap: 4 }}>
                        <button className="btn-ghost btn-icon btn-sm" title={t('Edit', 'Bearbeiten')} onClick={() => onEdit(row)}><Pencil size={14} /></button>
                        <button className="btn-ghost btn-icon btn-sm" title={t('Duplicate', 'Duplizieren')} onClick={() => onClone(row)}><Copy size={14} /></button>
                        <button className="btn-ghost btn-icon btn-sm" title={t('Delete', 'Loeschen')} onClick={() => onDelete(row)}><Trash2 size={14} color="var(--red)" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination {...pager} />
        </>
      )}
    </>
  );
}
