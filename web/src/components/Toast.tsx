import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, XCircle, Info, X } from 'lucide-react';
import { useT } from '../settings';

type ToastKind = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  msg?: string;
}

interface ToastCtx {
  push: (kind: ToastKind, title: string, msg?: string) => void;
  success: (title: string, msg?: string) => void;
  error: (title: string, msg?: string) => void;
  info: (title: string, msg?: string) => void;
}

const Ctx = createContext<ToastCtx | null>(null);

let counter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const [toasts, setToasts] = useState<Toast[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const push = useCallback(
    (kind: ToastKind, title: string, msg?: string) => {
      const id = ++counter;
      setToasts((t) => [...t, { id, kind, title, msg }]);
      window.setTimeout(() => remove(id), kind === 'error' ? 7000 : 4000);
    },
    [remove],
  );

  const api: ToastCtx = {
    push,
    success: (t, m) => push('success', t, m),
    error: (t, m) => push('error', t, m),
    info: (t, m) => push('info', t, m),
  };

  const icons = {
    success: <CheckCircle2 size={17} color="var(--green)" />,
    error: <XCircle size={17} color="var(--red)" />,
    info: <Info size={17} color="var(--blue)" />,
  };

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toast-host">
        {toasts.map((toastItem) => (
          <div key={toastItem.id} className={`toast toast-${toastItem.kind}`}>
            <span style={{ marginTop: 1 }}>{icons[toastItem.kind]}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="toast-title">{toastItem.title}</div>
              {toastItem.msg && <div className="toast-msg">{toastItem.msg}</div>}
            </div>
            <button className="btn-ghost btn-icon btn-sm" title={t('Close', 'Schliessen')} onClick={() => remove(toastItem.id)}>
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): ToastCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useToast muss innerhalb von ToastProvider verwendet werden');
  return ctx;
}
