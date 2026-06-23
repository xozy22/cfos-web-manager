// Liste gespeicherter Verbindungsprofile als anklickbare Karten.

import { Pencil, Trash2, Server, Plug, Check, Clock } from 'lucide-react';
import type { SavedConnection } from '../api/client';
import { useT } from '../settings';

type TFn = (en: string, de: string) => string;

function relTime(ts: number | null, t: TFn): string {
  if (!ts) return t('never connected', 'noch nie verbunden');
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return t('just now', 'gerade eben');
  if (min < 60) return t(`${min} min ago`, `vor ${min} min`);
  const h = Math.floor(min / 60);
  if (h < 24) return t(`${h} h ago`, `vor ${h} h`);
  const d = Math.floor(h / 24);
  return t(`${d} day${d > 1 ? 's' : ''} ago`, `vor ${d} Tag${d > 1 ? 'en' : ''}`);
}

interface Props {
  connections: SavedConnection[];
  activeId?: string | null;
  connectingId?: string | null;
  onConnect: (id: string) => void;
  onEdit?: (c: SavedConnection) => void;
  onDelete?: (c: SavedConnection) => void;
}

export function ConnectionList({ connections, activeId, connectingId, onConnect, onEdit, onDelete }: Props) {
  const t = useT();
  return (
    <div className="conn-list">
      {connections.map((c) => {
        const active = c.id === activeId;
        const connecting = c.id === connectingId;
        const isDemo = c.host.toLowerCase() === 'demo';
        return (
          <div key={c.id} className={`conn-card ${active ? 'active' : ''}`}
            role="button" tabIndex={0}
            onClick={() => !connecting && onConnect(c.id)}
            onKeyDown={(e) => { if (e.key === 'Enter') onConnect(c.id); }}>
            <div className="conn-card-icon">
              {active ? <Check size={16} /> : <Server size={15} />}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="conn-card-name truncate">
                {c.name}
                {isDemo && <span className="badge badge-amber" style={{ height: 16, fontSize: 9 }}>{t('Demo', 'Demo')}</span>}
                {active && <span className="badge badge-green" style={{ height: 16, fontSize: 9 }}>{t('active', 'aktiv')}</span>}
              </div>
              <div className="conn-card-sub">
                <span className="mono">{c.host}</span>
                <span className="dim" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={10} /> {relTime(c.lastConnectedAt, t)}
                </span>
              </div>
            </div>
            <div className="conn-card-actions" onClick={(e) => e.stopPropagation()}>
              {onEdit && (
                <button className="btn-ghost btn-icon btn-sm" title={t('Edit', 'Bearbeiten')} onClick={() => onEdit(c)}>
                  <Pencil size={13} />
                </button>
              )}
              {onDelete && (
                <button className="btn-ghost btn-icon btn-sm" title={t('Delete', 'Loeschen')} onClick={() => onDelete(c)}>
                  <Trash2 size={13} color="var(--red)" />
                </button>
              )}
            </div>
            <div className="conn-card-go">
              {connecting ? <span className="spinner" /> : <Plug size={15} />}
            </div>
          </div>
        );
      })}
    </div>
  );
}
