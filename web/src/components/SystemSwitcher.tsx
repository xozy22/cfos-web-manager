// Topbar-Dropdown zum Anzeigen, Wechseln und Verwalten der cFOS-Systeme.

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronsUpDown, Check, Plus, Power, Settings2, Server, FlaskConical, Save,
} from 'lucide-react';
import {
  useConnection, useConnections, useConnectProfile, useDisconnect,
  useSaveConnection, useUpdateConnection, useDeleteConnection,
} from '../api/hooks';
import { useToast } from './Toast';
import { Modal, ConfirmDialog } from './common';
import { ConnectionForm, type ConnFormValue } from './ConnectionForm';
import { ConnectionList } from './ConnectionList';
import { ApiError, type SavedConnection } from '../api/client';
import { useT } from '../settings';

export function SystemSwitcher() {
  const t = useT();
  const { data: conn } = useConnection();
  const { data: connections = [] } = useConnections();
  const connectProfile = useConnectProfile();
  const disconnect = useDisconnect();
  const save = useSaveConnection();
  const update = useUpdateConnection();
  const del = useDeleteConnection();
  const toast = useToast();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState<null | 'add' | 'manage'>(null);
  const [editing, setEditing] = useState<SavedConnection | null>(null);
  const [toDelete, setToDelete] = useState<SavedConnection | null>(null);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const activeId = conn?.connectionId ?? null;
  const label = conn?.connectionName || conn?.host || t('disconnected', 'getrennt');

  async function switchTo(id: string) {
    if (id === activeId) { setOpen(false); return; }
    setSwitchingId(id);
    try {
      await connectProfile.mutateAsync(id);
      const target = connections.find((c) => c.id === id);
      toast.success(t('System switched', 'System gewechselt'), target?.name);
      setOpen(false);
      navigate('/');
    } catch (err) {
      toast.error(t('Switch failed', 'Wechsel fehlgeschlagen'), err instanceof ApiError ? err.message : String(err));
    } finally {
      setSwitchingId(null);
    }
  }

  async function handleLogout() {
    await disconnect.mutateAsync();
    toast.info(t('Connection closed', 'Verbindung getrennt'));
    navigate('/login');
  }

  async function handleAdd(v: ConnFormValue) {
    setFormError(null);
    try {
      await save.mutateAsync(v);
      toast.success(t('Connection saved', 'Verbindung gespeichert'), v.name || v.host);
      setModal(null);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : t('Save failed', 'Speichern fehlgeschlagen'));
    }
  }

  async function handleEdit(v: ConnFormValue) {
    if (!editing) return;
    setFormError(null);
    try {
      await update.mutateAsync({ id: editing.id, input: v });
      toast.success(t('Profile updated', 'Profil aktualisiert'), v.name || v.host);
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : t('Save failed', 'Speichern fehlgeschlagen'));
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

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="conn-pill" onClick={() => setOpen((o) => !o)} style={{ cursor: 'pointer', border: open ? '1px solid var(--accent-line)' : undefined }}>
        <span className={`status-dot ${conn?.connected ? 'ok' : 'bad'}`} />
        <span className="host truncate" style={{ maxWidth: 180 }}>{label}</span>
        {conn?.demo && <span className="badge badge-amber" style={{ height: 16, fontSize: 9 }}>Demo</span>}
        <ChevronsUpDown size={13} className="dim" />
      </button>

      {open && (
        <div className="switcher-pop">
          <div className="switcher-head">
            <div className="dim" style={{ fontSize: 'var(--fs-xs)' }}>{t('Currently connected', 'Aktuell verbunden')}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 3 }}>
              <span className={`status-dot ${conn?.connected ? 'ok' : 'bad'}`} />
              <span style={{ fontWeight: 600 }}>{label}</span>
              <span className="mono dim" style={{ fontSize: 'var(--fs-xs)', marginLeft: 'auto' }}>{conn?.host}</span>
            </div>
          </div>

          {connections.length > 0 && (
            <div className="switcher-section">
              <div className="switcher-label">{t('Switch systems', 'Systeme wechseln')}</div>
              {connections.map((c) => (
                <button key={c.id} className={`switcher-item ${c.id === activeId ? 'active' : ''}`}
                  onClick={() => switchTo(c.id)} disabled={!!switchingId}>
                  <span className="si-icon">
                    {c.host.toLowerCase() === 'demo' ? <FlaskConical size={14} /> : <Server size={14} />}
                  </span>
                  <span className="truncate" style={{ flex: 1, textAlign: 'left' }}>{c.name}</span>
                  {switchingId === c.id
                    ? <span className="spinner" />
                    : c.id === activeId && <Check size={14} color="var(--accent)" />}
                </button>
              ))}
            </div>
          )}

          <div className="switcher-foot">
            <button className="switcher-item" onClick={() => { setOpen(false); setFormError(null); setModal('add'); }}>
              <span className="si-icon"><Plus size={14} /></span> {t('Add connection', 'Verbindung hinzufuegen')}
            </button>
            <button className="switcher-item" onClick={() => { setOpen(false); setModal('manage'); }}>
              <span className="si-icon"><Settings2 size={14} /></span> {t('Manage connections', 'Verbindungen verwalten')}
            </button>
            <button className="switcher-item danger" onClick={handleLogout}>
              <span className="si-icon"><Power size={14} /></span> {t('Disconnect', 'Verbindung trennen')}
            </button>
          </div>
        </div>
      )}

      {/* Verbindung hinzufuegen */}
      {modal === 'add' && (
        <Modal title={t('Add connection', 'Verbindung hinzufuegen')} onClose={() => setModal(null)}>
          <ConnectionForm
            submitLabel={t('Save', 'Speichern')} submitIcon={<Save size={15} />}
            busy={save.isPending} error={formError}
            onSubmit={handleAdd} onCancel={() => setModal(null)}
          />
        </Modal>
      )}

      {/* Verwalten */}
      {modal === 'manage' && !editing && (
        <Modal title={t('Manage connections', 'Verbindungen verwalten')} onClose={() => setModal(null)}>
          {connections.length === 0 ? (
            <div className="dim" style={{ textAlign: 'center', padding: 20 }}>{t('No saved connections.', 'Keine gespeicherten Verbindungen.')}</div>
          ) : (
            <ConnectionList
              connections={connections}
              activeId={activeId}
              connectingId={switchingId}
              onConnect={switchTo}
              onEdit={(c) => { setFormError(null); setEditing(c); }}
              onDelete={(c) => setToDelete(c)}
            />
          )}
          <div className="row-gap" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
            <button className="btn" onClick={() => { setModal(null); setFormError(null); setModal('add'); }}>
              <Plus size={15} /> {t('Add new', 'Neue hinzufuegen')}
            </button>
          </div>
        </Modal>
      )}

      {/* Profil bearbeiten */}
      {editing && (
        <Modal title={t(`Edit: ${editing.name}`, `Bearbeiten: ${editing.name}`)} onClose={() => setEditing(null)}>
          <ConnectionForm
            isEdit
            initial={{ name: editing.name, host: editing.host, verifyTls: editing.verifyTls }}
            submitLabel={t('Save', 'Speichern')} submitIcon={<Save size={15} />}
            busy={update.isPending} error={formError}
            onSubmit={handleEdit} onCancel={() => setEditing(null)}
          />
        </Modal>
      )}

      {toDelete && (
        <ConfirmDialog
          danger title={t('Delete connection?', 'Verbindung loeschen?')}
          message={<>{t('The profile', 'Das Profil')} <b style={{ color: 'var(--text)' }}>{toDelete.name}</b> ({toDelete.host}) {t('will be removed.', 'wird entfernt.')}</>}
          busy={del.isPending}
          onConfirm={handleDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  );
}
