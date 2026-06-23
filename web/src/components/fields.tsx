// Generischer FieldRenderer: bildet jeden Schema-Feldtyp auf ein Eingabeelement ab.

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, X, Search, Eye, EyeOff } from 'lucide-react';
import type { SchemaNode } from '../schema/types';
import type { SchemaRegistry } from '../schema/registry';
import { useDatasources } from '../api/hooks';
import {
  optionToArray, optionFromArray, memberToArray, memberFromArray,
  visibleChildren, shortHelp,
} from '../schema/values';
import { InlineCreateButton } from './InlineCreate';
import { useT } from '../settings';

export interface FieldProps {
  node: SchemaNode;
  fieldKey: string;
  value: unknown;
  onChange: (v: unknown) => void;
  registry: SchemaRegistry;
  disabled?: boolean;
}

// Klick ausserhalb schliesst Popover ----------------------------------------
function useClickOutside<T extends HTMLElement>(onClose: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);
  return ref;
}

// ---------------------------------------------------------------------------
// Wiederverwendbarer Multi-Select mit Chips, Suche und optionaler Freieingabe
// ---------------------------------------------------------------------------
interface PickerOption { value: string; hint?: string }
function MultiPicker({
  selected, options, onChange, loading, allowFree, disabled, placeholder,
}: {
  selected: string[];
  options: PickerOption[];
  onChange: (v: string[]) => void;
  loading?: boolean;
  allowFree?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useClickOutside<HTMLDivElement>(() => setOpen(false));

  const filtered = useMemo(() => {
    const sel = new Set(selected);
    const needle = q.trim().toLowerCase();
    return options
      .filter((o) => !needle || o.value.toLowerCase().includes(needle))
      .slice(0, 200)
      .map((o) => ({ ...o, checked: sel.has(o.value) }));
  }, [options, q, selected]);

  function toggle(v: string) {
    onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  }
  function addFree() {
    const v = q.trim();
    if (v && !selected.includes(v)) onChange([...selected, v]);
    setQ('');
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <div
        className="chip-group"
        style={{
          minHeight: 34, padding: '5px 8px', alignItems: 'center',
          background: 'var(--bg-sunken)', border: '1px solid var(--border)',
          borderRadius: 'var(--r-sm)', cursor: disabled ? 'not-allowed' : 'text',
        }}
        onClick={() => !disabled && setOpen(true)}
      >
        {selected.length === 0 && (
          <span className="dim" style={{ fontSize: 'var(--fs-sm)' }}>
            {placeholder ?? t('Select…', 'Auswaehlen…')}
          </span>
        )}
        {selected.map((v) => (
          <span key={v} className="chip">
            {v}
            {!disabled && (
              <span className="chip-x" onClick={(e) => { e.stopPropagation(); toggle(v); }}>
                <X size={12} />
              </span>
            )}
          </span>
        ))}
        {!disabled && (
          <button
            type="button"
            className="btn-ghost btn-icon btn-sm"
            style={{ marginLeft: 'auto', height: 22, width: 22 }}
            onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
            tabIndex={-1}
          >
            <ChevronDown size={14} />
          </button>
        )}
      </div>

      {open && !disabled && (
        <div className="picker-pop">
          <div className="picker-search">
            <Search size={13} />
            <input
              autoFocus
              className="picker-input"
              placeholder={allowFree ? t('Search or type…', 'Suchen oder eintippen…') : t('Search…', 'Suchen…')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && allowFree) { e.preventDefault(); addFree(); } }}
            />
          </div>
          <div className="picker-list">
            {loading && <div className="picker-empty"><span className="spinner" /> {t('Loading…', 'Lade…')}</div>}
            {!loading && filtered.length === 0 && (
              <div className="picker-empty">
                {allowFree && q.trim()
                  ? <button type="button" className="btn btn-sm" onClick={addFree}><Plus size={13} /> {t(`Add “${q.trim()}”`, `„${q.trim()}“ hinzufuegen`)}</button>
                  : t('No matches', 'Keine Treffer')}
              </div>
            )}
            {filtered.map((o) => (
              <label key={o.value} className="picker-item">
                <input type="checkbox" checked={o.checked} onChange={() => toggle(o.value)} />
                <span className="mono truncate">{o.value}</span>
                {o.hint && <span className="dim picker-hint">{o.hint}</span>}
              </label>
            ))}
            {allowFree && q.trim() && !filtered.some((f) => f.value === q.trim()) && filtered.length > 0 && (
              <button type="button" className="picker-add" onClick={addFree}>
                <Plus size={13} /> {t(`Add “${q.trim()}”`, `„${q.trim()}“ hinzufuegen`)}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Spezialisierte Felder
// ---------------------------------------------------------------------------
function OptionSingle({ node, value, onChange, disabled }: FieldProps) {
  const t = useT();
  const opts = node.options ?? [];
  return (
    <select className="select" value={String(value ?? '')} disabled={disabled}
      onChange={(e) => onChange(e.target.value)}>
      {!node.required && <option value="">{t('— not set —', '— nicht gesetzt —')}</option>}
      {opts.map((o) => (
        <option key={o.name} value={o.name}>
          {o.name}{o.help ? ` · ${o.help}` : ''}
        </option>
      ))}
    </select>
  );
}

function OptionMulti({ node, value, onChange, disabled }: FieldProps) {
  const t = useT();
  const selected = optionToArray(value);
  const options: PickerOption[] = (node.options ?? []).map((o) => ({ value: o.name, hint: o.help }));
  return (
    <MultiPicker
      selected={selected}
      options={options}
      disabled={disabled}
      onChange={(arr) => onChange(optionFromArray(arr))}
      placeholder={t('Select options…', 'Optionen waehlen…')}
    />
  );
}

function DatasourceSingle({ node, value, onChange, registry, disabled }: FieldProps) {
  const t = useT();
  const refs = (node.datasource ?? []).map((d) => registry.resolveDatasource(d));
  const { options, loading } = useDatasources(refs);
  const cur = String(value ?? '');
  // Combobox: bekannte Werte als Liste + Freieingabe
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <input
        className="input mono"
        list={`ds-${node.name}`}
        value={cur}
        disabled={disabled}
        placeholder={loading ? t('Loading references…', 'Lade Referenzen…') : t('Value or reference…', 'Wert oder Referenz…')}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={`ds-${node.name}`}>
        {options.map((o) => <option key={o.value} value={o.value} />)}
      </datalist>
      {!disabled && (
        <InlineCreateButton datasources={node.datasource ?? []} registry={registry}
          onCreated={(mkey) => onChange(mkey)} />
      )}
    </div>
  );
}

function MemberPicker({ node, value, onChange, registry, disabled }: FieldProps) {
  const t = useT();
  const field = node.mkey ?? 'name';
  const rawDs = node.datasource ?? Object.values(node.children ?? {})[0]?.datasource ?? [];
  const refs = rawDs.map((d) => registry.resolveDatasource(d));
  const { options, loading } = useDatasources(refs);
  const selected = memberToArray(value, field);
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <MultiPicker
          selected={selected}
          options={options.map((o) => ({ value: o.value }))}
          loading={loading}
          allowFree
          disabled={disabled}
          placeholder={t('Add members…', 'Mitglieder hinzufuegen…')}
          onChange={(arr) => onChange(memberFromArray(arr, field))}
        />
      </div>
      {!disabled && (
        <InlineCreateButton datasources={rawDs} registry={registry}
          onCreated={(mkey) => onChange(memberFromArray([...selected, mkey], field))} />
      )}
    </div>
  );
}

function TextField({ node, value, onChange, disabled }: FieldProps) {
  const isPw = node.type === 'password' || node.type === 'password-3';
  const [show, setShow] = useState(false);
  const mono = /ip|mac|uuid|address|classnet|netmask|prefix|network/.test(node.type ?? '');
  const placeholder = phForType(node.type);
  if (isPw) {
    return (
      <div style={{ position: 'relative' }}>
        <input
          className="input mono" type={show ? 'text' : 'password'} autoComplete="new-password"
          value={String(value ?? '')} disabled={disabled} placeholder="••••••••"
          onChange={(e) => onChange(e.target.value)} style={{ paddingRight: 36 }}
        />
        <button type="button" className="btn-ghost btn-icon btn-sm"
          style={{ position: 'absolute', right: 3, top: 3 }}
          onClick={() => setShow((s) => !s)} tabIndex={-1}>
          {show ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
      </div>
    );
  }
  if (node.type === 'var-string' && (node.size ?? 0) > 120) {
    return (
      <textarea className="textarea" value={String(value ?? '')} disabled={disabled}
        maxLength={node.size} onChange={(e) => onChange(e.target.value)} />
    );
  }
  return (
    <input
      className={`input ${mono ? 'mono' : ''}`}
      type="text"
      value={String(value ?? '')}
      disabled={disabled || node.readonly}
      maxLength={node.size}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function IntegerField({ node, value, onChange, disabled }: FieldProps) {
  return (
    <input
      className="input mono" type="number"
      value={value === '' || value === undefined || value === null ? '' : Number(value)}
      min={node['min-value']} max={node['max-value']}
      disabled={disabled || node.readonly}
      onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
    />
  );
}

function phForType(t?: string): string | undefined {
  switch (t) {
    case 'ipv4-address': case 'ipv4-address-any': return '0.0.0.0';
    case 'ipv4-classnet': case 'ipv4-classnet-any': case 'ipv4-classnet-host': return '0.0.0.0 0.0.0.0';
    case 'ipv4-netmask': return '255.255.255.0';
    case 'ipv6-address': case 'ipv6-network': case 'ipv6-prefix': return '::/0';
    case 'mac-address': return '00:00:00:00:00:00';
    default: return undefined;
  }
}

// Untertabelle mit mehreren Spalten (selten, aber moeglich) ------------------
function SubTableEditor({ node, value, onChange, registry, disabled }: FieldProps) {
  const t = useT();
  const rows = (Array.isArray(value) ? value : []) as Array<Record<string, unknown>>;
  const cols = visibleChildren(node);
  function update(i: number, key: string, v: unknown) {
    const next = rows.map((r, idx) => (idx === i ? { ...r, [key]: v } : r));
    onChange(next);
  }
  function add() {
    const blank: Record<string, unknown> = {};
    for (const [k, child] of cols) blank[k] = child.category === 'table' ? [] : '';
    onChange([...rows, blank]);
  }
  return (
    <div className="subtable">
      {rows.length === 0 && <div className="dim" style={{ fontSize: 'var(--fs-xs)', marginBottom: 8 }}>{t('No entries.', 'Keine Eintraege.')}</div>}
      {rows.map((row, i) => (
        <div key={i} className="subtable-row">
          <div className="subtable-fields">
            {cols.map(([k, child]) => (
              <div key={k} style={{ minWidth: 140, flex: 1 }}>
                <div className="field-label" style={{ marginBottom: 3 }}>{k}</div>
                <FieldRenderer node={child} fieldKey={k} value={row[k]} registry={registry}
                  disabled={disabled} onChange={(v) => update(i, k, v)} />
              </div>
            ))}
          </div>
          {!disabled && (
            <button type="button" className="btn-ghost btn-icon btn-sm" onClick={() => onChange(rows.filter((_, idx) => idx !== i))}>
              <X size={14} />
            </button>
          )}
        </div>
      ))}
      {!disabled && <button type="button" className="btn btn-sm" onClick={add}><Plus size={13} /> {t('Row', 'Zeile')}</button>}
    </div>
  );
}

// Komplexes Feld (verschachteltes Objekt) -----------------------------------
function ComplexFieldset({ node, value, onChange, registry, disabled }: FieldProps) {
  const obj = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const cols = visibleChildren(node);
  return (
    <div className="complex-grid">
      {cols.map(([k, child]) => (
        <div key={k} className={isWideChild(child) ? 'col-span' : ''}>
          <div className="field-label">
            {child.name}
            {child.required && <span className="req">*</span>}
          </div>
          <FieldRenderer node={child} fieldKey={k} value={obj[k]} registry={registry}
            disabled={disabled} onChange={(v) => onChange({ ...obj, [k]: v })} />
          {child.help && child.category === 'unitary' && <div className="field-hint">{shortHelp(child)}</div>}
        </div>
      ))}
    </div>
  );
}
function isWideChild(n: SchemaNode): boolean {
  return n.category !== 'unitary' || n.type === 'var-string' || (n.type === 'option' && !!n.multiple_values);
}

// ---------------------------------------------------------------------------
// Dispatcher
// ---------------------------------------------------------------------------
export function FieldRenderer(props: FieldProps) {
  const { node } = props;

  if (node.category === 'complex') return <ComplexFieldset {...props} />;

  if (node.category === 'table') {
    const isMember = node.member_table || (node.children && Object.keys(node.children).length === 1);
    return isMember ? <MemberPicker {...props} /> : <SubTableEditor {...props} />;
  }

  // unitary
  if (node.type === 'option') {
    return node.multiple_values ? <OptionMulti {...props} /> : <OptionSingle {...props} />;
  }
  if (node.type === 'integer') return <IntegerField {...props} />;
  if (node.datasource && node.datasource.length > 0) return <DatasourceSingle {...props} />;
  return <TextField {...props} />;
}
