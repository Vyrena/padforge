import { useEffect } from 'react';
import {
  X,
  Zap,
  ShieldCheck,
  Layers,
  AlertTriangle,
  Loader2,
  Cpu,
} from 'lucide-react';
import type { ConnectedDeviceInfo, Dialect } from '../types/macropad';
import { hexId } from '../types/macropad';
import { DIALECT_CAPS } from '../protocol/encoders';

export interface FlashModalProps {
  open: boolean;
  mode: 'dirty' | 'all' | 'layer';
  activeLayer: number;
  dirtyCount: number;
  totalLayerCount: number;
  totalAllCount: number;
  device: ConnectedDeviceInfo | null;
  dialect: Dialect;
  isFlashing: boolean;
  progress: { done: number; total: number } | null;
  onModeChange: (mode: 'dirty' | 'all' | 'layer') => void;
  onConfirm: () => void;
  onClose: () => void;
}

export default function FlashModal({
  open,
  mode,
  activeLayer,
  dirtyCount,
  totalLayerCount,
  totalAllCount,
  device,
  dialect,
  isFlashing,
  progress,
  onModeChange,
  onConfirm,
  onClose,
}: FlashModalProps) {
  useEffect(() => {
    if (!open || isFlashing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isFlashing, onClose]);

  if (!open) return null;

  const caps = DIALECT_CAPS[dialect];
  const pct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.done / progress.total) * 100))
      : 0;

  const selectedCount =
    mode === 'dirty'
      ? dirtyCount
      : mode === 'layer'
        ? totalLayerCount
        : totalAllCount;

  const canConfirm = Boolean(device) && !isFlashing && selectedCount > 0;

  const options: {
    id: 'dirty' | 'layer' | 'all';
    title: string;
    badge?: string;
    count: number;
    desc: string;
    icon: typeof ShieldCheck;
  }[] = [
    {
      id: 'dirty',
      title: 'Modified keys only',
      badge: 'Recommended',
      count: dirtyCount,
      desc: 'Writes only the bindings you edited since connecting or last flashing. Untouched slots stay intact.',
      icon: ShieldCheck,
    },
    {
      id: 'layer',
      title: `Current layer only (Layer ${activeLayer + 1})`,
      count: totalLayerCount,
      desc: `Overwrites all non-empty bindings on Layer ${activeLayer + 1}. Layers ${[1, 2, 3]
        .filter((n) => n !== activeLayer + 1)
        .join(' & ')} are not touched.`,
      icon: Layers,
    },
    {
      id: 'all',
      title: 'All 3 layers',
      badge: 'Full write',
      count: totalAllCount,
      desc: 'Writes every configured binding across all 3 layers to device flash memory.',
      icon: Zap,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isFlashing) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="flash-modal-title"
        className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Zap className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2
                id="flash-modal-title"
                className="text-sm font-semibold text-zinc-100"
              >
                Write to Macropad
              </h2>
              <p className="text-[11px] text-zinc-400">
                Choose which bindings to save to onboard flash
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isFlashing}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors disabled:opacity-40 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Target device pill */}
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <Cpu className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="font-medium text-zinc-200 truncate">
                  {device ? device.productName || 'HID Macropad' : 'No device connected'}
                </div>
                {device && (
                  <div className="text-[11px] font-mono text-zinc-500">
                    {hexId(device.vendorId)}:{hexId(device.productId)}
                  </div>
                )}
              </div>
            </div>
            <span className="shrink-0 px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700/60 font-mono text-[11px] text-zinc-300">
              {caps.label}
            </span>
          </div>

          {/* Mode options */}
          <div className="space-y-2">
            {options.map((opt) => {
              const selected = mode === opt.id;
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isFlashing}
                  onClick={() => onModeChange(opt.id)}
                  className={`w-full flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer disabled:pointer-events-none ${
                    selected
                      ? 'bg-amber-500/10 border-amber-500/50 shadow-sm shadow-amber-500/5'
                      : 'bg-zinc-900/60 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/40'
                  }`}
                >
                  <div
                    className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      selected
                        ? 'border-amber-400 bg-amber-500/20'
                        : 'border-zinc-600'
                    }`}
                  >
                    {selected && (
                      <div className="w-2 h-2 rounded-full bg-amber-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Icon
                          className={`w-3.5 h-3.5 ${
                            selected ? 'text-amber-400' : 'text-zinc-400'
                          }`}
                        />
                        <span className="text-xs font-semibold text-zinc-100">
                          {opt.title}
                        </span>
                        {opt.badge && (
                          <span
                            className={`px-1.5 py-0.25 rounded text-[10px] font-medium ${
                              opt.id === 'dirty'
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : 'bg-zinc-800 text-zinc-400 border border-zinc-700/60'
                            }`}
                          >
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs font-semibold text-zinc-300 tabular-nums shrink-0">
                        {opt.count} {opt.count === 1 ? 'key' : 'keys'}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                      {opt.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Write-only notice */}
          <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-500/8 border border-amber-500/20 text-[11px] text-amber-200/90 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong className="font-semibold text-amber-200">
                Write-only firmware:
              </strong>{' '}
              existing bindings cannot be read back over USB. Untouched keys are
              preserved unless you choose{' '}
              <span className="font-medium">All 3 layers</span> or overwrite
              that slot explicitly.
            </span>
          </div>

          {/* Progress bar */}
          {isFlashing && progress && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                  Writing packets to flash…
                </span>
                <span className="font-mono text-zinc-400 tabular-nums">
                  {progress.done} / {progress.total} ({pct}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all duration-150"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-zinc-800/80 bg-zinc-950/50">
          <span className="text-[11px] text-zinc-500">
            {mode === 'dirty' && dirtyCount === 0
              ? 'No unsaved edits to write.'
              : `Will send ${selectedCount} ${selectedCount === 1 ? 'binding' : 'bindings'}.`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isFlashing}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-800 hover:bg-zinc-700/80 border border-zinc-700/60 transition-colors disabled:opacity-40 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={!canConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 active:bg-amber-500 text-zinc-950 transition-colors shadow-sm shadow-amber-500/15 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              {isFlashing ? (
                <Loader2 key="spin" className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Zap key="zap" className="w-3.5 h-3.5" />
              )}
              <span key={isFlashing ? 'flashing' : 'idle'}>
                {isFlashing ? 'Flashing…' : 'Write to Macropad'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
