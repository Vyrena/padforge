import { useEffect, useMemo, useState } from 'react';
import {
  X,
  ScanLine,
  ArrowLeft,
  SkipForward,
  CheckCircle2,
  Keyboard,
  Volume2,
  RotateCcw,
  Info,
} from 'lucide-react';
import type { ControlTarget, LayoutPreset, MacroAction } from '../types/macropad';
import {
  MEDIA_KEYS,
  domCodeToHid,
  domEventToModifiers,
  formatMacro,
  formatTargetLabel,
  isModifierDomCode,
} from '../protocol/keycodes';

export interface BackupWizardResultItem {
  layer: number;
  target: ControlTarget;
  action: MacroAction;
}

export interface BackupWizardModalProps {
  open: boolean;
  preset: LayoutPreset;
  initialLayer: number;
  onClose: () => void;
  onComplete: (items: BackupWizardResultItem[], markAsOnPad: boolean) => void;
}

const QUICK_MEDIA_CODES = [0x00e9, 0x00ea, 0x00e2, 0x00cd, 0x00b6, 0x00b5];

export function BackupWizardModal({
  open,
  preset,
  initialLayer,
  onClose,
  onComplete,
}: BackupWizardModalProps) {
  const [layer, setLayer] = useState(initialLayer);
  const [stepIdx, setStepIdx] = useState(0);
  const [captured, setCaptured] = useState<Array<MacroAction | null>>([]);
  const [markAsOnPad, setMarkAsOnPad] = useState(true);
  const [showMediaPicker, setShowMediaPicker] = useState(false);

  const steps = useMemo<ControlTarget[]>(() => {
    const list: ControlTarget[] = [];
    const totalButtons = preset.rows * preset.cols;
    for (let i = 0; i < totalButtons; i++) {
      list.push({ kind: 'button', index: i });
    }
    for (let k = 0; k < preset.knobs; k++) {
      list.push({ kind: 'knob', index: k, action: 'ccw' });
      list.push({ kind: 'knob', index: k, action: 'press' });
      list.push({ kind: 'knob', index: k, action: 'cw' });
    }
    return list;
  }, [preset]);

  useEffect(() => {
    if (open) {
      setLayer(initialLayer);
      setStepIdx(0);
      setCaptured(Array(steps.length).fill(null));
      setShowMediaPicker(false);
    }
  }, [open, initialLayer, steps.length]);

  const isFinished = stepIdx >= steps.length;
  const currentTarget = isFinished ? null : steps[stepIdx];

  const recordAndAdvance = (action: MacroAction | null) => {
    setCaptured((prev) => {
      const next = prev.slice();
      next[stepIdx] = action;
      return next;
    });
    setShowMediaPicker(false);
    setStepIdx((i) => Math.min(steps.length, i + 1));
  };

  useEffect(() => {
    if (!open || isFinished || showMediaPicker) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
        // Ignore bare Escape so user can cancel manually, or advance? Close only via X.
        return;
      }
      e.preventDefault();
      e.stopPropagation();

      if (isModifierDomCode(e.code)) return;
      const hid = domCodeToHid(e.code);
      if (typeof hid !== 'number' || hid <= 0) return;

      const modifiers = domEventToModifiers(e);
      recordAndAdvance({ type: 'keyboard', chords: [{ modifiers, code: hid }] });
    };

    const onWheel = (e: WheelEvent) => {
      if (!currentTarget || currentTarget.kind !== 'knob' || currentTarget.action === 'press') {
        return;
      }
      if (e.deltaY === 0) return;
      e.preventDefault();
      const wheel = e.deltaY < 0 ? 1 : -1;
      const modifier = (e.ctrlKey ? 1 : 0) | (e.shiftKey ? 2 : 0) | (e.altKey ? 4 : 0);
      recordAndAdvance({ type: 'mouse', action: 'wheel', wheel, modifier });
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('wheel', onWheel, true);
    };
  });

  if (!open) return null;

  const capturedCount = captured.filter((a) => a !== null).length;
  const quickMedia = MEDIA_KEYS.filter((m) => QUICK_MEDIA_CODES.includes(m.code));

  const handleSave = () => {
    const items: BackupWizardResultItem[] = [];
    for (let i = 0; i < steps.length; i++) {
      const action = captured[i];
      if (action) {
        items.push({ layer, target: steps[i], action });
      }
    }
    onComplete(items, markAsOnPad);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-wizard-title"
        className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <ScanLine className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 id="backup-wizard-title" className="text-sm font-semibold text-zinc-100">
                Guided Pad Backup
              </h2>
              <p className="text-[11px] text-zinc-400">
                Record your existing {preset.name} bindings without flashing anything
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
            aria-label="Close backup wizard"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Layer selector */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-zinc-400">Target layer:</span>
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-zinc-950 border border-zinc-800">
              {[0, 1, 2].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setLayer(idx)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                    layer === idx
                      ? 'bg-amber-500 text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span>Layer {idx + 1}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Progress strip */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>
                {isFinished
                  ? 'All controls reviewed'
                  : `Step ${stepIdx + 1} of ${steps.length}`}
              </span>
              <span className="font-mono text-zinc-500">
                {capturedCount} captured
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-200"
                style={{
                  width: `${Math.round((Math.min(stepIdx, steps.length) / Math.max(1, steps.length)) * 100)}%`,
                }}
              />
            </div>
          </div>

          {!isFinished && currentTarget ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/8 p-6 text-center space-y-2.5">
                <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/35 text-amber-300 animate-pulse">
                  <Keyboard className="w-5 h-5" />
                </div>
                <div className="text-lg font-semibold text-zinc-100">
                  {currentTarget.kind === 'button'
                    ? `Press Key ${currentTarget.index + 1}`
                    : currentTarget.action === 'press'
                      ? `Press Knob ${currentTarget.index + 1}`
                      : currentTarget.action === 'ccw'
                        ? `Turn Knob ${currentTarget.index + 1} Left (↺)`
                        : `Turn Knob ${currentTarget.index + 1} Right (↻)`}
                </div>
                <p className="text-xs text-zinc-400">
                  Listening for the next keypress
                  {currentTarget.kind === 'knob' && currentTarget.action !== 'press'
                    ? ' or scroll'
                    : ''}{' '}
                  from your physical macropad…
                </p>
              </div>

              {/* Media key fallback */}
              <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    <span>Is this a media key? (Windows blocks browsers from seeing them)</span>
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickMedia.map((m) => (
                    <button
                      key={m.code}
                      type="button"
                      onClick={() => recordAndAdvance({ type: 'media', code: m.code })}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-amber-200 border border-zinc-800 cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3 text-sky-400" />
                      <span>{m.shortLabel}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowMediaPicker((v) => !v)}
                    className="px-2 py-1 rounded-md text-[11px] text-zinc-400 hover:text-zinc-200 bg-zinc-900/60 border border-zinc-800 cursor-pointer"
                  >
                    <span>{showMediaPicker ? 'Hide list' : 'More…'}</span>
                  </button>
                </div>
                {showMediaPicker && (
                  <div className="grid grid-cols-3 gap-1.5 pt-1 max-h-32 overflow-y-auto">
                    {MEDIA_KEYS.map((m) => (
                      <button
                        key={m.code}
                        type="button"
                        onClick={() => recordAndAdvance({ type: 'media', code: m.code })}
                        className="px-2 py-1 rounded text-[10px] text-left truncate bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 cursor-pointer"
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-emerald-300 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Review captured bindings for Layer {layer + 1} ({capturedCount} recorded):
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-1">
                {steps.map((t, i) => {
                  const act = captured[i];
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setStepIdx(i)}
                      title="Click to re-record this control"
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-950/80 border border-zinc-800 hover:border-amber-500/40 text-left text-xs cursor-pointer"
                    >
                      <span className="font-mono text-[11px] text-zinc-400">
                        {formatTargetLabel(t)}
                      </span>
                      <span
                        className={`font-mono text-[11px] truncate ${
                          act ? 'text-emerald-300 font-medium' : 'text-zinc-600 italic'
                        }`}
                      >
                        {act ? formatMacro(act, true) : 'Skipped'}
                      </span>
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center gap-2 text-xs text-zinc-300 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={markAsOnPad}
                  onChange={(e) => setMarkAsOnPad(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-950 text-emerald-500"
                />
                <span>Also record these as my &ldquo;On Pad&rdquo; baseline snapshot</span>
              </label>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-t border-zinc-800/80 bg-zinc-950/50">
          {!isFinished ? (
            <>
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => recordAndAdvance(null)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Skip</span>
                </button>
                {capturedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setStepIdx(steps.length)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
                  >
                    <span>Finish Early</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStepIdx(0)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 cursor-pointer"
                >
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  disabled={capturedCount === 0}
                  onClick={handleSave}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 disabled:opacity-40 cursor-pointer"
                >
                  <span>Save to Profile</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
