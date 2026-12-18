import { useToast } from '../context/ToastContext';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

export default function ToastViewport() {
  const { toasts, dismiss } = useToast();
  if (toasts.length === 0) return null;
  return (
    <div className="toast-viewport" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const Icon = toast.kind === 'success' ? CheckCircle2 : toast.kind === 'error' ? XCircle : Info;
        return (
          <div key={toast.id} className={`toast toast-${toast.kind} ${toast.leaving ? 'is-leaving' : ''}`} role="status">
            <Icon size={18} aria-hidden="true" className="toast-icon" />
            <span className="toast-message">{toast.message}</span>
            <button type="button" className="toast-close" onClick={() => dismiss(toast.id)} aria-label="Dismiss notification">
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
