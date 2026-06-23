// Verbindungs-Manager: gespeicherte Systeme auswaehlen oder neue Verbindung herstellen.

import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Terminal, Plus, ArrowLeft, ArrowRight, FlaskConical } from 'lucide-react';
import {
  useConnection, useConnect, useConnections, useConnectProfile, useDeleteConnection,
} from '../api/hooks';
import { useToast } from '../components/Toast';
import { ConnectionForm, type ConnFormValue } from '../components/ConnectionForm';
import { ConnectionList } from '../components/ConnectionList';
import { ConfirmDialog } from '../components/common';
import { ApiError, type SavedConnection } from '../api/client';
import { useT } from '../settings';

export function LoginPage() {
  const t = useT();
  const { data: conn } = useConnection();
  const { data: connections = [], isLoading: loadingConns } = useConnections();
  const connect = useConnect();
  const connectProfile = useConnectProfile();
  const del = useDeleteConnection();
  const navigate = useNavigate();
  const toast = useToast();

  const [mode, setMode] = useState<'list' | 'form'>('list');
  const [save, setSave] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<SavedConnection | null>(null);

  if (conn?.connected) return <Navigate to="/" replace />;

  const hasProfiles = connections.length > 0;
  const showForm = mode === 'form' || (!loadingConns && !hasProfiles);

  async function handleConnectProfile(id: string) {
    setError(null);
    setConnectingId(id);
    try {
      await connectProfile.mutateAsync(id);
      navigate('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('Connection failed', 'Verbindung fehlgeschlagen'));
      setConnectingId(null);
    }
  }

  async function handleNewConnection(v: ConnFormValue) {
    setError(null);
    try {
      await connect.mutateAsync({ ...v, save });
      toast.success(t('Connected', 'Verbunden'), t(`${v.host} is reachable.`, `${v.host} ist erreichbar.`));
      navigate('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('Connection failed', 'Verbindung fehlgeschlagen'));
    }
  }

  async function handleDelete() {
    if (!toDelete) return;
    try {
      await del.mutateAsync(toDelete.id);
      toast.info(t('Profile removed', 'Profil entfernt'), toDelete.name);
      setToDelete(null);
    } catch (err) {
      toast.error(t('Delete failed', 'Loeschen fehlgeschlagen'), err instanceof ApiError ? err.message : String(err));
    }
  }

  async function quickDemo() {
    setError(null);
    try {
      await connect.mutateAsync({ host: 'demo', apiKey: 'demo', verifyTls: false, save: false });
      navigate('/');
    } catch {
      setError(t('Demo mode could not be started', 'Demo-Modus konnte nicht gestartet werden'));
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-grid-bg" />
      <div className="login-card" style={{ maxWidth: 460 }}>
        <div className="login-brand">
          <div className="brand-mark" style={{ width: 38, height: 38 }}>
            <Terminal size={19} color="#fff1ef" strokeWidth={2.6} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 'var(--fs-lg)', letterSpacing: '-0.02em' }}>
              cFOS<span style={{ color: 'var(--accent)' }}> Web Manager</span>
            </div>
            <div className="brand-tag">Container FortiOS · REST-API</div>
          </div>
        </div>

        {showForm ? (
          <>
            {hasProfiles && (
              <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start', marginBottom: 12 }}
                onClick={() => { setMode('list'); setError(null); }}>
                <ArrowLeft size={14} /> {t('Back to selection', 'Zurueck zur Auswahl')}
              </button>
            )}
            <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 18 }}>
              {t('Establish a new connection. The API key is held exclusively on the server side.', 'Neue Verbindung herstellen. Der API-Key wird ausschliesslich serverseitig gehalten.')}
            </p>
            <ConnectionForm
              submitLabel={t('Connect', 'Verbinden')}
              submitIcon={<ArrowRight size={16} />}
              busy={connect.isPending}
              error={error}
              onSubmit={handleNewConnection}
              onCancel={hasProfiles ? () => { setMode('list'); setError(null); } : undefined}
            >
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                onClick={() => setSave((s) => !s)}>
                <span className="toggle" data-on={save} />
                <span style={{ fontSize: 'var(--fs-sm)' }}>{t('Save connection', 'Verbindung speichern')}</span>
              </label>
            </ConnectionForm>
          </>
        ) : (
          <>
            <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 16 }}>
              {t('Choose a saved system or create a new connection.', 'Waehle ein gespeichertes System oder lege eine neue Verbindung an.')}
            </p>
            <ConnectionList
              connections={connections}
              connectingId={connectingId}
              onConnect={handleConnectProfile}
              onDelete={(c) => setToDelete(c)}
            />
            {error && (
              <div className="toast toast-error" style={{ boxShadow: 'none', animation: 'none', marginTop: 12 }}>
                <div><div className="toast-msg">{error}</div></div>
              </div>
            )}
            <div className="row-gap" style={{ marginTop: 16 }}>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => { setMode('form'); setError(null); }}>
                <Plus size={16} /> {t('New connection', 'Neue Verbindung')}
              </button>
              <button className="btn" onClick={quickDemo} disabled={connect.isPending} title={t('Try without a device', 'Ohne Geraet ausprobieren')}>
                <FlaskConical size={15} /> {t('Demo', 'Demo')}
              </button>
            </div>
          </>
        )}
      </div>

      {toDelete && (
        <ConfirmDialog
          danger
          title={t('Delete connection?', 'Verbindung loeschen?')}
          message={<>{t('The saved profile', 'Das gespeicherte Profil')} <b style={{ color: 'var(--text)' }}>{toDelete.name}</b> ({toDelete.host}) {t('will be removed.', 'wird entfernt.')}</>}
          busy={del.isPending}
          onConfirm={handleDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  );
}
