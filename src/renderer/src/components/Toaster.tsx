import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../store';

/** FR-25 non-blocking notifications. */
export function Toaster() {
  const toasts = useApp((s) => s.toasts);
  const dismiss = useApp((s) => s.dismissToast);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute right-5 bottom-[88px] z-40 flex flex-col items-end gap-2"
    >
      <AnimatePresence initial={false}>
        {toasts.map((x) => (
          <motion.div
            key={x.id}
            layout
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.2 }}
            data-testid="toast"
            data-kind={x.kind}
            className="shadow-card pointer-events-auto flex max-w-[380px] items-center gap-2.5 rounded-xl border border-line bg-glass px-4 py-3 text-[13px] backdrop-blur-xl"
          >
            {x.kind === 'success' ? (
              <CheckCircle2 size={18} className="shrink-0 text-success" />
            ) : x.kind === 'error' ? (
              <AlertCircle size={18} className="shrink-0 text-danger" />
            ) : (
              <Info size={18} className="shrink-0 text-accent" />
            )}
            <span className="selectable">{x.text}</span>
            <button
              type="button"
              aria-label="Dismiss"
              className="ml-1 text-muted hover:text-fg"
              onClick={() => dismiss(x.id)}
            >
              <X size={14} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
