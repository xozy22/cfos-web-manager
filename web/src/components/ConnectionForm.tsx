// Wiederverwendbares Formular zum Anlegen/Bearbeiten einer cFOS-Verbindung.

import { useState, type ReactNode } from 'react';
import { Server, KeyRound, Tag, Eye, EyeOff, ShieldAlert } from 'lucide-react';
import { useT } from '../settings';

export interface ConnFormValue {
  name: string;
  host: string;
  apiKey: string;
  verifyTls: boolean;
}

interface Props {
  initial?: Partial<ConnFormValue>;
  /** Bearbeitungsmodus: API-Key-Feld ist optional ("unveraendert lassen"). */
  isEdit?: boolean;
  busy?: boolean;
  error?: string | null;
  submitLabel: string;
  submitIcon?: ReactNode;
  /** Zusatzinhalt zwischen Feldern und Buttons (z. B. Speichern-Toggle). */
  children?: ReactNode;
  onSubmit: (v: ConnFormValue) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
}

export function ConnectionForm({
  initial, isEdit, busy, error, submitLabel, submitIcon, children, onSubmit, onCancel, autoFocus = true,
}: Props) {
  const t = useT();
  const [name, setName] = useState(initial?.name ?? '');
  const [host, setHost] = useState(initial?.host ?? '');
  const [apiKey, setApiKey] = useState('');
  const [verifyTls, setVerifyTls] = useState(initial?.verifyTls ?? false);
  const [showKey, setShowKey] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    onSubmit({ name: name.trim(), host: host.trim(), apiKey: apiKey.trim(), verifyTls });
  }

  return (
    <form onSubmit={submit} className="stack" style={{ gap: 14 }}>
      <div>
        <label className="field-label"><Tag size={13} /> {t('Display name', 'Anzeigename')}</label>
        <input className="input" placeholder={t('e.g. Firewall Site North', 'z. B. Firewall Standort Nord')} value={name}
          autoFocus={autoFocus} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <label className="field-label"><Server size={13} /> {t('Host / IP address', 'Host / IP-Adresse')}</label>
        <input className="input mono" placeholder="192.168.1.99" value={host} required
          onChange={(e) => setHost(e.target.value)} />
      </div>
      <div>
        <label className="field-label">
          <KeyRound size={13} /> {t('REST API key', 'REST-API-Key')} {isEdit && <span className="dim" style={{ fontWeight: 400 }}>{t('(empty = unchanged)', '(leer = unveraendert)')}</span>}
        </label>
        <div style={{ position: 'relative' }}>
          <input className="input mono" type={showKey ? 'text' : 'password'} autoComplete="new-password"
            placeholder={isEdit ? '••••••••' : t('API token of the api-user', 'API-Token des api-user')} value={apiKey} required={!isEdit}
            onChange={(e) => setApiKey(e.target.value)} style={{ paddingRight: 36 }} />
          <button type="button" className="btn-ghost btn-icon btn-sm" style={{ position: 'absolute', right: 3, top: 3 }}
            onClick={() => setShowKey((s) => !s)} tabIndex={-1}>
            {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
        onClick={() => setVerifyTls((v) => !v)}>
        <span className="toggle" data-on={verifyTls} />
        <span style={{ fontSize: 'var(--fs-sm)' }}>{t('Verify TLS certificate', 'TLS-Zertifikat pruefen')}</span>
        <span className="dim" style={{ fontSize: 'var(--fs-xs)', marginLeft: 'auto' }}>
          {verifyTls ? t('strict', 'streng') : t('self-signed allowed', 'selbstsigniert erlaubt')}
        </span>
      </label>

      {children}

      {error && (
        <div className="toast toast-error" style={{ boxShadow: 'none', animation: 'none' }}>
          <ShieldAlert size={16} color="var(--red)" style={{ marginTop: 1 }} />
          <div>
            <div className="toast-title" style={{ fontSize: 'var(--fs-sm)' }}>{t('Failed', 'Fehlgeschlagen')}</div>
            <div className="toast-msg">{error}</div>
          </div>
        </div>
      )}

      <div className="row-gap" style={{ justifyContent: 'flex-end', marginTop: 2 }}>
        {onCancel && <button type="button" className="btn" onClick={onCancel} disabled={busy}>{t('Cancel', 'Abbrechen')}</button>}
        <button type="submit" className="btn btn-primary" disabled={busy} style={{ minWidth: 120 }}>
          {busy ? <span className="spinner" /> : submitIcon}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
