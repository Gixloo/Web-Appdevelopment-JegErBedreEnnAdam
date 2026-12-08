import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from './Icon';
import { t } from '../i18n';

// Kort melding nederst på skjermen, med valgfri «Angre»-knapp.
// Samme enkle store-mønster som confirm.tsx.

interface Toast {
  id: number;
  message: string;
  action?: { label: string; onClick: () => void | Promise<void> };
  ms: number;
}

let current: Toast | null = null;
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function showToast(message: string, action?: Toast['action'], ms = 5000) {
  current = { id: ++seq, message, action, ms };
  emit();
}

/** Melding med «Angre» etter en sletting. */
export function undoToast(message: string, undo: () => void | Promise<void>) {
  showToast(message, { label: t('Angre', 'Undo'), onClick: undo });
}

function dismiss(id: number) {
  if (current?.id === id) {
    current = null;
    emit();
  }
}

export function ToastHost() {
  const toast = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => dismiss(toast.id), toast.ms);
    return () => clearTimeout(t);
  }, [toast]);
  // Når meldingen lukkes, blir den stående et øyeblikk mens den synker ut. Keep it briefly while it sinks away.
  const last = useRef<Toast | null>(null);
  const [leaving, setLeaving] = useState<Toast | null>(null);
  useEffect(() => {
    const prev = last.current;
    last.current = toast;
    if (toast || !prev) return setLeaving(null);
    setLeaving(prev);
    const id = setTimeout(() => setLeaving(null), 180);
    return () => clearTimeout(id);
  }, [toast]);
  const shown = toast ?? leaving;
  if (!shown) return null;
  const closing = !toast;
  return (
    <div className={`mx-auto w-full max-w-xl px-3 pb-2 ${closing ? 'pointer-events-none' : ''}`} role="status" aria-live="polite">
      <div
        key={shown.id}
        className={`flex items-center gap-3 rounded-xl bg-raised py-2 pr-2 pl-4 shadow-lg shadow-black ${closing ? 'toast-out' : 'toast-in'}`}
        aria-hidden={closing || undefined}
      >
        <span className="flex-1 text-sm">{shown.message}</span>
        {shown.action && (
          <button
            type="button"
            tabIndex={closing ? -1 : undefined}
            className="min-h-10 rounded-xl px-3 font-semibold text-accent-ink active:bg-line"
            onClick={async () => {
              dismiss(shown.id);
              await shown.action!.onClick();
            }}
          >
            {shown.action.label}
          </button>
        )}
        <button
          type="button"
          tabIndex={closing ? -1 : undefined}
          aria-label={t('Lukk melding', 'Dismiss message')}
          className="grid size-10 place-items-center rounded-xl text-faint active:bg-line"
          onClick={() => dismiss(shown.id)}
        >
          <Icon name="x" size={18} />
        </button>
      </div>
    </div>
  );
}
