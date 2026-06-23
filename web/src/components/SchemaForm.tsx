// Generiert aus einem Schema-Objekt ein vollstaendiges Bearbeitungsformular.

import { useMemo, useState } from 'react';
import type { SchemaEntry, SchemaNode } from '../schema/types';
import type { SchemaRegistry } from '../schema/registry';
import { FieldRenderer } from './fields';
import { useT } from '../settings';
import {
  defaultValueFor, visibleChildren, shortHelp, isWideField, optionToArray, memberToArray,
} from '../schema/values';

interface Props {
  entry: SchemaEntry;
  registry: SchemaRegistry;
  initial: Record<string, unknown> | null; // null = neuer Eintrag
  busy?: boolean;
  onSubmit: (payload: Record<string, unknown>) => void;
  onCancel: () => void;
  /** Optional: liefert je nach aktuellen Werten die sichtbaren Felder (z.B. typ-abhaengig). */
  relevantFields?: (values: Record<string, unknown>) => Set<string> | null;
}

function buildInitialValues(entry: SchemaEntry, loaded: Record<string, unknown> | null) {
  const values: Record<string, unknown> = loaded ? { ...loaded } : {};
  for (const [k, child] of visibleChildren(entry.schema)) {
    if (values[k] === undefined) values[k] = defaultValueFor(child);
  }
  return values;
}

function isEmpty(node: SchemaNode, v: unknown): boolean {
  if (node.category === 'table') {
    if (node.member_table || (node.children && Object.keys(node.children).length === 1)) {
      return memberToArray(v, node.mkey ?? 'name').length === 0;
    }
    return !Array.isArray(v) || v.length === 0;
  }
  if (node.type === 'option' && node.multiple_values) return optionToArray(v).length === 0;
  return v === '' || v === undefined || v === null;
}

export function SchemaForm({ entry, registry, initial, busy, onSubmit, onCancel, relevantFields }: Props) {
  const t = useT();
  const isCreate = initial === null;
  const mkey = entry.schema.mkey;
  const allFields = useMemo(() => visibleChildren(entry.schema), [entry]);
  const [values, setValues] = useState<Record<string, unknown>>(() => buildInitialValues(entry, initial));
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Typ-abhaengige Sichtbarkeit (z.B. Adress-Editor): nur passende Felder zeigen
  const rel = relevantFields ? relevantFields(values) : null;
  const fields = rel ? allFields.filter(([k]) => rel.has(k)) : allFields;

  function setField(k: string, v: unknown) {
    setValues((prev) => ({ ...prev, [k]: v }));
    if (errors[k]) setErrors((e) => { const n = { ...e }; delete n[k]; return n; });
  }

  function validate(): boolean {
    const errs: Record<string, string> = {};
    for (const [k, child] of fields) {
      if (child.required && isEmpty(child, values[k])) {
        errs[k] = t('Required', 'Pflichtfeld');
      }
      if (child.type === 'integer' && values[k] !== '' && values[k] != null) {
        const num = Number(values[k]);
        if (child['min-value'] != null && num < child['min-value']) errs[k] = `Minimum ${child['min-value']}`;
        if (child['max-value'] != null && num > child['max-value']) errs[k] = `Maximum ${child['max-value']}`;
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    const payload: Record<string, unknown> = {};
    for (const [k, child] of fields) {
      const v = values[k];
      // Beim Anlegen leere, optionale Felder weglassen, damit Defaults greifen
      if (isCreate && !child.required && isEmpty(child, v)) continue;
      payload[k] = v;
    }
    // Beim Bearbeiten zusaetzliche, nicht im Schema sichtbare Felder erhalten
    if (!isCreate && initial) {
      for (const [k, v] of Object.entries(initial)) {
        if (!(k in payload) && !k.startsWith('q_')) payload[k] = v;
      }
    }
    onSubmit(payload);
  }

  return (
    <form onSubmit={handleSubmit} className="stack">
      <div className="form-grid">
        {fields.map(([k, child]) => {
          const wide = isWideField(child);
          const lockMkey = !isCreate && k === mkey;
          return (
            <div key={k} className={`form-field ${wide ? 'col-span' : ''}`}>
              <label className="field-label">
                {child.name}
                {child.required && <span className="req">*</span>}
                {k === mkey && <span className="badge badge-accent" style={{ height: 16, fontSize: 9 }}>{t('Key', 'Schluessel')}</span>}
                {child.readonly && <span className="dim" style={{ fontSize: 9 }}>(readonly)</span>}
              </label>
              <FieldRenderer
                node={child}
                fieldKey={k}
                value={values[k]}
                registry={registry}
                disabled={busy || lockMkey || child.readonly}
                onChange={(v) => setField(k, v)}
              />
              {errors[k] && <div className="field-error">{errors[k]}</div>}
              {!errors[k] && child.help && child.category === 'unitary' && (
                <div className="field-hint">{shortHelp(child)}</div>
              )}
            </div>
          );
        })}
      </div>

      <div className="row-gap" style={{ justifyContent: 'flex-end', borderTop: '1px solid var(--border)', paddingTop: 16 }}>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>{t('Cancel', 'Abbrechen')}</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy && <span className="spinner" />}
          {isCreate ? t('Create', 'Anlegen') : t('Save', 'Speichern')}
        </button>
      </div>
    </form>
  );
}
