import { AlertTriangle, X } from 'lucide-react';

/**
 * Reusable cascading PopupChain dialog + gaslighting toast stack.
 * Closing each popup spawns the next funnier notice until the finite chain ends.
 */
export function PopupChainModal({ stepItem, onAdvance }) {
  if (!stepItem) return null;

  return (
    <div
      data-rage-ignore="true"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="popup-chain-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-5"
      style={{ backgroundColor: 'rgba(10, 14, 30, 0.62)' }}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-[#cbd5e1] bg-white p-5 text-[#1f2937] shadow-2xl"
        style={{
          transform: `translate(${(stepItem.step - 1) * 14 - 14}px, ${(stepItem.step - 1) * 10 - 10}px)`,
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#b91c1c]" aria-hidden="true" />
            <div>
              <div className="font-mono text-[10px] font-medium text-[#64748b] tabular-nums">
                ERP Notice {stepItem.step}/{stepItem.total}
              </div>
              <h3 id="popup-chain-title" className="mt-0.5 text-sm font-bold text-[#111827]">
                {stepItem.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onAdvance}
            aria-label="Close popup"
            className="cursor-pointer rounded p-1 text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#111827]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-[#4b5563]">
          {stepItem.body}
        </p>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onAdvance}
            className="cursor-pointer rounded-md bg-[#1e2d4a] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2a3f66]"
          >
            {stepItem.cta}
          </button>
        </div>
      </div>
    </div>
  );
}

export function GaslightToastStack({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      data-rage-ignore="true"
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-[min(320px,calc(100vw-40px))] flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start justify-between gap-2 rounded-xl border border-[#f5c062]/40 px-3.5 py-2.5 text-xs text-[#f8f4ec] shadow-xl"
          style={{ backgroundColor: 'rgba(13, 18, 36, 0.94)' }}
        >
          <span className="leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss message"
            className="cursor-pointer rounded p-0.5 text-[#9ea8ca] hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
