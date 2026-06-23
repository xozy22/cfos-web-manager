// Spezialisierte, dichte Darstellung von Firewall-Richtlinien.
// Zwei Ansichten: fortlaufende Liste und Interface-Paar-Gruppierung (wie FortiGate).

import { useMemo, useState } from 'react';
import {
  Pencil, Trash2, Plus, Search, Copy, ArrowRight, ShieldCheck, Globe, Power,
  List, Network, ChevronDown, Crosshair,
} from 'lucide-react';
import type { SchemaEntry } from '../schema/types';
import { memberToArray } from '../schema/values';
import { EmptyState } from './common';
import { PolicyLookup } from './PolicyLookup';
import { usePagination, Pagination } from './Pagination';
import { useT } from '../settings';

function Members({ value, accent }: { value: unknown; accent?: boolean }) {
  const arr = memberToArray(value, 'name');
  if (arr.length === 0) return <span className="dim">–</span>;
  return (
    <span className="chip-group">
      {arr.slice(0, 2).map((v) => {
        const isAny = /^(all|any)$/i.test(v);
        return (
          <span key={v} className="chip" style={{ height: 20, ...(isAny ? { color: 'var(--amber)', borderColor: '#e0a32e44' } : accent ? { color: 'var(--accent)' } : undefined) }}>
            {v}
          </span>
        );
      })}
      {arr.length > 2 && <span className="dim" style={{ fontSize: 'var(--fs-xs)' }}>+{arr.length - 2}</span>}
    </span>
  );
}

function profiles(row: Record<string, unknown>): string[] {
  const out: string[] = [];
  const map: Record<string, string> = {
    'av-profile': 'AV', 'webfilter-profile': 'WF', 'ips-sensor': 'IPS',
    'application-list': 'APP', 'ssl-ssh-profile': 'SSL', 'profile-protocol-options': 'PO',
  };
  for (const [k, short] of Object.entries(map)) {
    const v = row[k];
    if (v && String(v) !== '' && String(v).toLowerCase() !== 'no-inspection') out.push(short);
  }
  return out;
}

function intfLabel(value: unknown): string {
  const arr = memberToArray(value, 'name');
  return arr.length ? arr.join(', ') : 'any';
}

interface Props {
  entry: SchemaEntry;
  rows: Array<Record<string, unknown>>;
  togglingKey?: string | null;
  onToggleStatus?: (row: Record<string, unknown>) => void;
  onCreate: () => void;
  onEdit: (row: Record<string, unknown>) => void;
  onClone: (row: Record<string, unknown>) => void;
  onDelete: (row: Record<string, unknown>) => void;
}

export function PolicyTable({ entry, rows, togglingKey, onToggleStatus, onCreate, onEdit, onClone, onDelete }: Props) {
  const t = useT();
  const [q, setQ] = useState('');
  const [view, setView] = useState<'list' | 'pairs'>('list');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [lookupOpen, setLookupOpen] = useState(false);
  const mkey = entry.schema.mkey ?? 'policyid';

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((r) => JSON.stringify(r).toLowerCase().includes(needle));
  }, [rows, q]);

  const pager = usePagination(filtered);

  // Nach Interface-Paar (srcintf -> dstintf) gruppieren
  const pairs = useMemo(() => {
    const groups = new Map<string, { src: string; dst: string; rows: Array<[Record<string, unknown>, number]> }>();
    filtered.forEach((row, i) => {
      const src = intfLabel(row.srcintf);
      const dst = intfLabel(row.dstintf);
      const key = `${src}→${dst}`;
      if (!groups.has(key)) groups.set(key, { src, dst, rows: [] });
      groups.get(key)!.rows.push([row, i]);
    });
    return [...groups.entries()];
  }, [filtered]);

  function head(showIntf: boolean) {
    return (
      <thead>
        <tr>
          <th style={{ width: 40 }}>#</th>
          <th>{t('Name', 'Name')}</th>
          {showIntf && <><th>{t('Incoming', 'Eingang')}</th><th style={{ width: 24 }} /><th>{t('Outgoing', 'Ausgang')}</th></>}
          <th>{t('Source', 'Quelle')}</th>
          <th>{t('Destination', 'Ziel')}</th>
          <th>{t('Service', 'Dienst')}</th>
          <th>{t('Action', 'Aktion')}</th>
          <th>NAT</th>
          <th>Security</th>
          <th className="col-actions">{t('Actions', 'Aktionen')}</th>
        </tr>
      </thead>
    );
  }

  function row(r: Record<string, unknown>, i: number, showIntf: boolean) {
    const disabled = String(r.status) === 'disable';
    const action = String(r.action ?? 'accept').toLowerCase();
    const nat = String(r.nat) === 'enable';
    const prof = profiles(r);
    const id = String(r[mkey] ?? i);
    return (
      <tr key={id} className="row-click" style={disabled ? { opacity: 0.5 } : undefined} onClick={() => onEdit(r)}>
        <td className="mono dim">{String(r[mkey] ?? i + 1)}</td>
        <td>
          <div style={{ fontWeight: 500 }}>{String(r.name || '') || <span className="dim">{t('unnamed', 'ohne Namen')}</span>}</div>
          {Boolean(r.comments) && <div className="dim truncate" style={{ fontSize: 'var(--fs-xs)', maxWidth: 180 }}>{String(r.comments)}</div>}
        </td>
        {showIntf && <>
          <td><Members value={r.srcintf} /></td>
          <td><ArrowRight size={14} className="dim" /></td>
          <td><Members value={r.dstintf} /></td>
        </>}
        <td><Members value={r.srcaddr} /></td>
        <td><Members value={r.dstaddr} /></td>
        <td><Members value={r.service} accent /></td>
        <td><span className={`badge ${action === 'accept' ? 'badge-green' : 'badge-red'}`}><span className="badge-dot" />{action}</span></td>
        <td>{nat ? <span className="badge badge-blue"><Globe size={11} /> NAT</span> : <span className="dim">–</span>}</td>
        <td>{prof.length ? <span className="badge badge-violet" title={prof.join(' · ')}><ShieldCheck size={11} />{prof.length}</span> : <span className="dim">–</span>}</td>
        <td className="col-actions" onClick={(e) => e.stopPropagation()}>
          <div style={{ display: 'inline-flex', gap: 4 }}>
            {onToggleStatus && (
              <button className="btn-ghost btn-icon btn-sm" title={disabled ? t('Enable', 'Aktivieren') : t('Disable', 'Deaktivieren')}
                disabled={togglingKey === id} onClick={() => onToggleStatus(r)}>
                {togglingKey === id ? <span className="spinner" /> : <Power size={14} color={disabled ? 'var(--text-dim)' : 'var(--green)'} />}
              </button>
            )}
            <button className="btn-ghost btn-icon btn-sm" title={t('Edit', 'Bearbeiten')} onClick={() => onEdit(r)}><Pencil size={14} /></button>
            <button className="btn-ghost btn-icon btn-sm" title={t('Duplicate', 'Duplizieren')} onClick={() => onClone(r)}><Copy size={14} /></button>
            <button className="btn-ghost btn-icon btn-sm" title={t('Delete', 'Loeschen')} onClick={() => onDelete(r)}><Trash2 size={14} color="var(--red)" /></button>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <>
      <div className="toolbar">
        <div className="search-box">
          <Search size={14} />
          <input className="input" placeholder={t('Filter policies…', 'Richtlinien filtern…')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <span className="dim" style={{ fontSize: 'var(--fs-xs)' }}>{filtered.length} / {rows.length} {t('rules', 'Regeln')}</span>
        <div className="seg">
          <button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} title={t('Sequential list', 'Fortlaufende Liste')}><List size={14} /> {t('List', 'Liste')}</button>
          <button className={view === 'pairs' ? 'active' : ''} onClick={() => setView('pairs')} title={t('By interface pairs', 'Nach Interface-Paaren')}><Network size={14} /> {t('Interface pairs', 'Interface-Paare')}</button>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <button className="btn btn-sm" onClick={() => setLookupOpen(true)} title={t('Which rule matches a connection attempt?', 'Welche Regel greift fuer einen Verbindungsversuch?')}>
            <Crosshair size={14} /> Policy Lookup
          </button>
          <button className="btn btn-primary btn-sm" onClick={onCreate}><Plus size={15} /> {t('New rule', 'Neue Regel')}</button>
        </div>
      </div>

      {lookupOpen && <PolicyLookup onClose={() => setLookupOpen(false)} />}

      {rows.length === 0 ? (
        <div className="card"><EmptyState label={t('No policies defined.', 'Keine Richtlinien definiert.')}
          action={<button className="btn btn-primary btn-sm" onClick={onCreate}><Plus size={14} /> {t('Create first rule', 'Erste Regel anlegen')}</button>} /></div>
      ) : view === 'list' ? (
        <>
          <div className="tbl-wrap">
            <table className="tbl policy-tbl">
              {head(true)}
              <tbody>{pager.pageItems.map((r, i) => row(r, i, true))}</tbody>
            </table>
          </div>
          <Pagination {...pager} />
        </>
      ) : (
        <div className="stack" style={{ gap: 12 }}>
          {pairs.map(([key, g]) => {
            const isOpen = !collapsed.has(key);
            return (
              <div key={key} className="pair-group">
                <button className="pair-head" onClick={() => setCollapsed((s) => {
                  const n = new Set(s); n.has(key) ? n.delete(key) : n.add(key); return n;
                })}>
                  <ChevronDown size={15} className="pair-chevron" style={{ transform: isOpen ? 'none' : 'rotate(-90deg)' }} />
                  <span className="chip" style={{ height: 22 }}>{g.src}</span>
                  <ArrowRight size={13} className="dim" />
                  <span className="chip" style={{ height: 22 }}>{g.dst}</span>
                  <span className="dim" style={{ fontSize: 'var(--fs-xs)', marginLeft: 'auto' }}>{t(`${g.rows.length} rule${g.rows.length > 1 ? 's' : ''}`, `${g.rows.length} Regel${g.rows.length > 1 ? 'n' : ''}`)}</span>
                </button>
                {isOpen && (
                  <div className="tbl-wrap" style={{ borderRadius: '0 0 var(--r-lg) var(--r-lg)', borderTop: 'none' }}>
                    <table className="tbl policy-tbl">
                      {head(false)}
                      <tbody>{g.rows.map(([r, i]) => row(r, i, false))}</tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
