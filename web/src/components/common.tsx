// Kleine, wiederverwendbare UI-Bausteine.

import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X, Loader2, Inbox } from 'lucide-react';
import { ApiError } from '../api/client';
import { useT } from '../settings';

export function Modal({
  title, onClose, children, footer, wide,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('keydown', onKey);
    // Hintergrund-Scroll sperren, solange das Modal offen ist
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  // Per Portal an document.body rendern – sonst verankert ein Vorfahre mit
  // backdrop-filter (z. B. die Topbar) das position:fixed-Backdrop falsch.
  return createPortal(
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" style={wide ? { maxWidth: 900 } : undefined} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3 style={{ fontSize: 'var(--fs-md)' }}>{title}</h3>
          <button className="btn-ghost btn-icon" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  title, message, confirmLabel, danger, busy, onConfirm, onCancel,
}: {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button className="btn" onClick={onCancel} disabled={busy}>{t('Cancel', 'Abbrechen')}</button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
            {busy && <span className="spinner" />}{confirmLabel ?? t('Delete', 'Loeschen')}
          </button>
        </>
      }
    >
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        {danger && <AlertTriangle size={20} color="var(--red)" style={{ flex: 'none', marginTop: 2 }} />}
        <div style={{ color: 'var(--text-muted)', fontSize: 'var(--fs-sm)' }}>{message}</div>
      </div>
    </Modal>
  );
}

export function LoadingState({ label }: { label?: string }) {
  const t = useT();
  return (
    <div className="center-fill">
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, color: 'var(--text-dim)' }}>
        <Loader2 size={26} className="spin-icon" style={{ animation: 'spin 0.8s linear infinite', color: 'var(--accent)' }} />
        <span style={{ fontSize: 'var(--fs-sm)' }}>{label ?? t('Loading…', 'Lade…')}</span>
      </div>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const t = useT();
  const msg = error instanceof ApiError ? error.message : error instanceof Error ? error.message : String(error);
  const detail = error instanceof ApiError ? error.detail : undefined;
  return (
    <div className="center-fill">
      <div className="card card-pad" style={{ maxWidth: 480, textAlign: 'center' }}>
        <AlertTriangle size={26} color="var(--amber)" style={{ marginBottom: 10 }} />
        <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('Something went wrong', 'Etwas ist schiefgelaufen')}</div>
        <div className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: detail ? 10 : 16 }}>{msg}</div>
        {detail != null && (
          <pre style={{
            textAlign: 'left', fontSize: 'var(--fs-xs)', color: 'var(--text-dim)', background: 'var(--bg-sunken)',
            padding: 10, borderRadius: 'var(--r-sm)', overflow: 'auto', maxHeight: 160, marginBottom: 16,
          }}>{typeof detail === 'string' ? detail : JSON.stringify(detail, null, 2)}</pre>
        )}
        {onRetry && <button className="btn btn-primary" onClick={onRetry}>{t('Try again', 'Erneut versuchen')}</button>}
      </div>
    </div>
  );
}

export function EmptyState({ label, action }: { label: string; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <Inbox size={30} style={{ opacity: 0.6 }} />
      <div>{label}</div>
      {action}
    </div>
  );
}

/** Statusfarbe fuer haeufige Optionswerte (enable/accept/deny…). */
export function valueBadge(value: string): { cls: string; label: string } {
  const v = value.toLowerCase();
  if (['enable', 'enabled', 'up', 'accept', 'allow'].includes(v)) return { cls: 'badge-green', label: value };
  if (['disable', 'disabled', 'down', 'deny', 'block'].includes(v)) return { cls: 'badge-red', label: value };
  if (['monitor', 'all', 'utm'].includes(v)) return { cls: 'badge-amber', label: value };
  return { cls: 'badge-neutral', label: value };
}
