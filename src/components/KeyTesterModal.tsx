import { useEffect, useState, useCallback } from 'react';
import {
  X,
  Activity,
  Pause,
  Play,
  Trash2,
  Copy,
  Check,
  Info,
  Download,
  Keyboard,
  Mouse,
} from 'lucide-react';
import type { ControlTarget, MacroAction } from '../types/macropad';
import { MOD, MOUSE_BTN } from '../types/macropad';
import {
  domCodeToHid,
  domEventToModifiers,
  isModifierDomCode,
  formatMacro,
  formatTargetLabel,
} from '../protocol/keycodes';

export interface KeyTesterModalProps {
  open: boolean;
  selectedTarget: ControlTarget | null;
  onClose: () => void;
  onAssignToSelected: (action: MacroAction) => void;
}

interface CapturedEvent {
  id: number;
  time: string;
  source: 'key' | 'wheel' | 'mouse';
  label: string;
  rawCode: string;
  hidHex?: string;
  action: MacroAction | null;
}

let nextEventId = 1;

function nowTime(): string {
  const d = new Date();
  return d.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getPointerModifier(e: MouseEvent | WheelEvent): number {
  let m = 0;
  if (e.ctrlKey) m |= MOD.CTRL;
  if (e.shiftKey) m |= MOD.SHIFT;
  if (e.altKey) m |= MOD.ALT;
  return m;
}

function formatHexByte(n: number): string {
  return `0x${n.toString(16).toUpperCase().padStart(2, '0')}`;
}

export default function KeyTesterModal({
  open,
  selectedTarget,
  onClose,
  onAssignToSelected,
}: KeyTesterModalProps) {
  const [events, setEvents] = useState<CapturedEvent[]>([]);
  const [paused, setPaused] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedId, setSavedId] = useState<number | null>(null);

  const pushEvent = useCallback((entry: Omit<CapturedEvent, 'id' | 'time'>) => {
    setEvents((prev) => {
      const next: CapturedEvent = {
        ...entry,
        id: nextEventId++,
        time: nowTime(),
      };
      return [next, ...prev].slice(0, 60);
    });
  }, []);

  useEffect(() => {
    if (!open) {
      setPaused(false);
      setCopied(false);
      setSavedId(null);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (paused) {
        if (e.key === 'Escape') onClose();
        return;
      }
      if (e.repeat) return;

      e.preventDefault();
      e.stopPropagation();

      if (isModifierDomCode(e.code)) {
        const mods = domEventToModifiers(e);
        pushEvent({
          source: 'key',
          label: e.key.length === 1 ? e.key.toUpperCase() : e.key,
          rawCode: e.code,
          hidHex: mods ? `MOD ${formatHexByte(mods)}` : undefined,
          action: null,
        });
        return;
      }

      const mods = domEventToModifiers(e);
      const hid = domCodeToHid(e.code);
      if (typeof hid === 'number' && hid > 0) {
        const action: MacroAction = {
          type: 'keyboard',
          chords: [{ modifiers: mods, code: hid }],
        };
        pushEvent({
          source: 'key',
          label: formatMacro(action),
          rawCode: e.code,
          hidHex: formatHexByte(hid),
          action,
        });
      } else {
        const keyLabel = e.key === ' ' ? 'Space' : e.key || e.code;
        pushEvent({
          source: 'key',
          label: keyLabel,
          rawCode: e.code,
          action: null,
        });
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (paused) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-tester-scroll]')) return;

      if (Math.abs(e.deltaY) < 0.5) return;
      const dir = e.deltaY < 0 ? 1 : -1;
      const modifier = getPointerModifier(e);
      const action: MacroAction = {
        type: 'mouse',
        action: 'wheel',
        wheel: dir,
        modifier,
      };
      pushEvent({
        source: 'wheel',
        label: formatMacro(action),
        rawCode: `wheel(dY=${Math.round(e.deltaY)})`,
        action,
      });
    };

    const onMouseDown = (e: MouseEvent) => {
      if (paused) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'button, a, input, select, textarea, [data-tester-ignore]',
        )
      ) {
        return;
      }

      let btnBit = 0;
      let raw = `button(${e.button})`;
      if (e.button === 0) {
        btnBit = MOUSE_BTN.LEFT;
        raw = 'MouseLeft';
      } else if (e.button === 1) {
        btnBit = MOUSE_BTN.MIDDLE;
        raw = 'MouseMiddle';
        e.preventDefault();
      } else if (e.button === 2) {
        btnBit = MOUSE_BTN.RIGHT;
        raw = 'MouseRight';
      }

      const modifier = getPointerModifier(e);
      const action: MacroAction | null = btnBit
        ? { type: 'mouse', action: 'click', buttons: btnBit, modifier }
        : null;

      pushEvent({
        source: 'mouse',
        label: action ? formatMacro(action) : raw,
        rawCode: raw,
        action,
      });
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('mousedown', onMouseDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('mousedown', onMouseDown, true);
    };
  }, [open, paused, onClose, pushEvent]);

  const handleCopyBackup = async () => {
    if (events.length === 0) return;
    const lines = [...events]
      .reverse()
      .map(
        (ev, i) =>
          `${String(i + 1).padStart(2, '0')}. [${ev.time}] ${ev.label}  (${ev.rawCode}${ev.hidHex ? ` / HID ${ev.hidHex}` : ''})`,
      );
    const text = `# PadForge Key Tester Backup (${new Date().toISOString()})\n${lines.join('\n')}\n`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleAssign = (ev: CapturedEvent) => {
    if (!ev.action || !selectedTarget) return;
    onAssignToSelected(ev.action);
    setSavedId(ev.id);
    setTimeout(() => setSavedId((curr) => (curr === ev.id ? null : curr)), 1500);
  };

  if (!open) return null;

  const targetLabel = selectedTarget ? formatTargetLabel(selectedTarget) : null;
  const latest = events[0] ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      data-tester-ignore
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="key-tester-title"
        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80 shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                paused
                  ? 'bg-zinc-800 border-zinc-700 text-zinc-400'
                  : 'bg-amber-500/15 border-amber-500/35 text-amber-400'
              }`}
            >
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="key-tester-title"
                  className="text-sm font-semibold text-zinc-100"
                >
                  Live Key Tester &amp; Backup Helper
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                    paused
                      ? 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      paused ? 'bg-zinc-500' : 'bg-emerald-400 animate-pulse'
                    }`}
                  />
                  {paused ? 'Paused' : 'Listening'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Inspect &amp; record what your physical macropad currently sends
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors cursor-pointer"
            aria-label="Close key tester"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Explanation banner */}
        <div className="px-5 pt-4 shrink-0">
          <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-500/8 border border-amber-500/20 text-xs text-zinc-300 leading-relaxed">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-mono text-amber-200">1189:8890</span> (
              <span className="font-mono text-zinc-200">ch57x-2</span>) firmware
              is <strong className="text-zinc-100">write-only</strong> — stored
              bindings cannot be read back over USB. Press any key or turn a
              knob on your macropad while this window is open, then save it to{' '}
              {targetLabel ? (
                <span className="font-mono text-amber-300">{targetLabel}</span>
              ) : (
                'a selected key'
              )}{' '}
              or copy the log as a text backup before flashing.
            </div>
          </div>
        </div>

        {/* Big live readout */}
        <div className="px-5 pt-3 shrink-0">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/90 px-5 py-6 flex flex-col items-center justify-center text-center min-h-[112px]">
            {latest ? (
              <>
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 font-mono text-lg font-semibold tracking-tight">
                  {latest.label}
                </div>
                <div className="mt-2 flex items-center gap-2 text-[11px] font-mono text-zinc-500">
                  <span>{latest.rawCode}</span>
                  {latest.hidHex && (
                    <>
                      <span>·</span>
                      <span className="text-zinc-400">HID {latest.hidHex}</span>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <p className="text-xs font-medium text-zinc-300">
                  {paused
                    ? 'Capture paused — click Resume to listen'
                    : 'Press any key, turn a knob, or click inside this box…'}
                </p>
                <p className="text-[11px] text-zinc-500">
                  Note: media keys (volume/play) are intercepted by the OS and
                  may not appear in browser events.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between gap-2 px-5 pt-3 pb-2 shrink-0">
          <div className="text-[11px] font-medium text-zinc-400">
            Captured history{' '}
            <span className="font-mono text-zinc-500">({events.length})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700/80 text-zinc-200 border border-zinc-700/60 transition-colors cursor-pointer"
            >
              {paused ? (
                <Play key="play" className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Pause key="pause" className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span key={paused ? 'resume' : 'pause'}>
                {paused ? 'Resume' : 'Pause'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleCopyBackup}
              disabled={events.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700/80 text-zinc-200 border border-zinc-700/60 transition-colors disabled:opacity-40 cursor-pointer"
            >
              {copied ? (
                <Check key="check" className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy key="copy" className="w-3.5 h-3.5" />
              )}
              <span key={copied ? 'copied' : 'copy'}>
                {copied ? 'Copied' : 'Copy Backup'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setEvents([])}
              disabled={events.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 border border-transparent hover:border-zinc-700/60 transition-colors disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
        </div>

        {/* History list */}
        <div
          data-tester-scroll
          className="flex-1 overflow-y-auto px-5 pb-4 min-h-[140px]"
        >
          {events.length === 0 ? (
            <div className="h-full min-h-[120px] flex items-center justify-center rounded-xl border border-dashed border-zinc-800 text-xs text-zinc-500">
              No events captured yet.
            </div>
          ) : (
            <ul className="space-y-1.5">
              {events.map((ev) => {
                const isSaved = savedId === ev.id;
                return (
                  <li
                    key={ev.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-zinc-950/60 border border-zinc-800/80 hover:border-zinc-700/80 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {ev.source === 'key' ? (
                        <Keyboard className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      ) : (
                        <Mouse className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      )}
                      <span className="px-2 py-0.5 rounded bg-zinc-800 border border-zinc-700/70 font-mono text-xs font-medium text-zinc-100 truncate">
                        {ev.label}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-500 truncate">
                        {ev.rawCode}
                      </span>
                      {ev.hidHex && (
                        <span className="hidden sm:inline text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                          {ev.hidHex}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-mono text-zinc-600 tabular-nums">
                        {ev.time}
                      </span>
                      {ev.action && targetLabel && (
                        <button
                          type="button"
                          onClick={() => handleAssign(ev)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                            isSaved
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
                          }`}
                        >
                          {isSaved ? (
                            <Check key="check" className="w-3 h-3" />
                          ) : (
                            <Download key="dl" className="w-3 h-3" />
                          )}
                          <span key={isSaved ? 'saved' : 'save'}>
                            {isSaved ? 'Saved' : `Save to ${targetLabel}`}
                          </span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-zinc-800/80 bg-zinc-950/50 shrink-0 text-[11px] text-zinc-500">
          <span>
            {paused
              ? 'Press Escape or click Done to close.'
              : 'All keys (including Escape) are captured while listening.'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700/80 text-zinc-100 border border-zinc-700/60 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
