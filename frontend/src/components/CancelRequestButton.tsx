import { useState } from 'react';

interface Props {
  /** Texto del botón inicial, p. ej. "Cancelar solicitud". */
  label: string;
  /** Advertencia que se muestra al pedir confirmación. */
  warning: string;
  onConfirm: (reason: string) => Promise<void>;
}

/** Botón de cancelar con confirmación en línea y motivo opcional. */
export default function CancelRequestButton({ label, warning, onConfirm }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full py-2.5 px-4 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
      >
        <span className="material-symbols-outlined text-[16px]">cancel</span>
        {label}
      </button>
    );
  }

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm(reason.trim());
      setOpen(false);
      setReason('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-3 rounded-2xl border border-red-200 bg-red-50/60 space-y-2.5">
      <p className="text-xs font-bold text-red-800">{warning}</p>
      <input
        type="text"
        value={reason}
        maxLength={500}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Motivo (opcional)"
        className="w-full bg-white border border-red-200 rounded-xl px-3 py-2 text-xs text-on-surface outline-none focus:ring-2 focus:ring-red-300"
      />
      <div className="flex gap-2">
        <button
          onClick={() => { setOpen(false); setReason(''); }}
          disabled={busy}
          className="flex-1 py-2 rounded-xl bg-surface-container text-on-surface text-xs font-bold hover:bg-surface-container-high transition-colors cursor-pointer disabled:opacity-50"
        >
          Volver
        </button>
        <button
          onClick={handleConfirm}
          disabled={busy}
          className="flex-1 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-50"
        >
          {busy ? 'Cancelando...' : 'Sí, cancelar'}
        </button>
      </div>
    </div>
  );
}
