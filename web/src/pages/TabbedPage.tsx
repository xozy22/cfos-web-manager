// Generische Sammelseite: horizontales Tab-Menue, pro Tab ein oder mehrere
// Objekte (Einzelkonfiguration -> Editor, Tabelle -> CRUD-Liste).

import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSchema } from '../api/hooks';
import { useSettings } from '../settings';
import { sectionById } from '../schema/sections';
import { labelForObject } from '../schema/nav';
import { ComplexEditor } from '../components/ComplexEditor';
import { TableEditor } from '../components/TableEditor';
import { ObjectMeta } from '../components/ObjectMeta';
import { LoadingState, ErrorState } from '../components/common';

export function TabbedPage() {
  const { id } = useParams();
  const { lang, t } = useSettings();
  const section = sectionById(id);
  const { data: registry, isLoading, error, refetch } = useSchema();
  const [active, setActive] = useState(0);

  if (!section) return <ErrorState error={t(`Unknown section: ${id}`, `Unbekannter Bereich: ${id}`)} />;
  if (isLoading) return <LoadingState label={t('Schema is loading…', 'Schema wird geladen…')} />;
  if (error || !registry) return <ErrorState error={error ?? t('Schema not available', 'Schema nicht verfuegbar')} onRetry={() => refetch()} />;

  const tab = section.tabs[Math.min(active, section.tabs.length - 1)];
  const multi = tab.objects.length > 1;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{section.label[lang]}</h1>
          <div className="page-sub">{section.sub[lang]}</div>
        </div>
      </div>

      <div className="tabs">
        {section.tabs.map((tb, i) => (
          <button key={tb.label[lang]} className={`tab ${i === active ? 'active' : ''}`} onClick={() => setActive(i)}>
            {tb.label[lang]}
          </button>
        ))}
      </div>

      <div className="stack" style={{ gap: 22, marginTop: 20 }}>
        {tab.objects.map((o) => {
          const entry = registry.get(o.key);
          const heading = o.title?.[lang] ?? (multi ? labelForObject(o.key, entry?.name ?? o.key, lang) : null);
          return (
            <section key={o.key}>
              {heading && <div className="syslog-section-head">{heading}</div>}
              {!entry ? (
                <div className="dim" style={{ fontSize: 'var(--fs-sm)' }}>{t('Object not in schema:', 'Objekt nicht im Schema:')} <span className="mono">{o.key}</span></div>
              ) : (
                <>
                  <ObjectMeta entry={entry} style={{ marginBottom: 12 }} />
                  {entry.schema.category === 'table'
                    ? <TableEditor key={o.key} entry={entry} registry={registry} />
                    : <ComplexEditor key={o.key} entry={entry} registry={registry} />}
                </>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
