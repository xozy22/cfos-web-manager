// Generische Objektseite: Tabellen-CRUD oder Einzelkonfiguration (complex).

import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useSchema } from '../api/hooks';
import { useSettings } from '../settings';
import { objectKey } from '../schema/types';
import type { SchemaEntry } from '../schema/types';
import type { SchemaRegistry } from '../schema/registry';
import { labelForObject } from '../schema/nav';
import { TableEditor } from '../components/TableEditor';
import { ComplexEditor } from '../components/ComplexEditor';
import { ObjectMeta } from '../components/ObjectMeta';
import { VpnWizard } from '../components/VpnWizard';
import { LoadingState, ErrorState } from '../components/common';

export function ObjectPage() {
  const { path = '', name = '' } = useParams();
  const { t } = useSettings();
  const { data: registry, isLoading, error, refetch } = useSchema();

  if (isLoading) return <LoadingState label={t('Schema is loading…', 'Schema wird geladen…')} />;
  if (error || !registry) return <ErrorState error={error ?? t('Schema not available', 'Schema nicht verfuegbar')} onRetry={() => refetch()} />;

  const key = objectKey(path, name);
  const entry = registry.get(key);
  if (!entry) return <ErrorState error={t(`Unknown object: ${key}`, `Unbekanntes Objekt: ${key}`)} />;

  return entry.schema.category === 'table'
    ? <TableObject key={key} entry={entry} registry={registry} />
    : <ComplexObject key={key} entry={entry} registry={registry} />;
}

// ---------------------------------------------------------------------------
function TableObject({ entry, registry }: { entry: SchemaEntry; registry: SchemaRegistry }) {
  const { t } = useSettings();
  const isPhase1 = objectKey(entry.path, entry.name) === 'vpn/ipsec/phase1-interface';
  const [wizardOpen, setWizardOpen] = useState(false);

  return (
    <>
      <ObjectHeader
        entry={entry}
        actions={isPhase1 ? (
          <button className="btn" onClick={() => setWizardOpen(true)}><Lock size={15} /> {t('VPN wizard', 'VPN-Assistent')}</button>
        ) : undefined}
      />
      {wizardOpen && <VpnWizard onClose={() => setWizardOpen(false)} />}
      <TableEditor entry={entry} registry={registry} />
    </>
  );
}

// ---------------------------------------------------------------------------
function ComplexObject({ entry, registry }: { entry: SchemaEntry; registry: SchemaRegistry }) {
  return (
    <>
      <ObjectHeader entry={entry} />
      <ComplexEditor entry={entry} registry={registry} />
    </>
  );
}

// ---------------------------------------------------------------------------
export function ObjectHeader({ entry, actions }: { entry: SchemaEntry; actions?: React.ReactNode }) {
  const { lang } = useSettings();
  const title = labelForObject(objectKey(entry.path, entry.name), entry.name, lang);
  return (
    <div className="page-head">
      <div>
        <h1 className="page-title">{title}</h1>
        <ObjectMeta entry={entry} />
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}
