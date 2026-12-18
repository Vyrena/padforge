import { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, Radio, Terminal, Trash2 } from 'lucide-react';
import type { ConnectedDeviceInfo, HidLogEntry } from '../types/macropad';

export interface ProtocolConsoleProps {
  logs: HidLogEntry[];
  device: ConnectedDeviceInfo | null;
  open: boolean;
  onToggle: () => void;
  onClear: () => void;
  onProbe: () => void;
}

const DIR_STYLES: Record<HidLogEntry['dir'], { label: string; color: string }> = {
  tx: { label: 'TX', color: 'text-amber-400' },
  rx: { label: 'RX', color: 'text-emerald-400' },
  info: { label: 'INF', color: 'text-zinc-400' },
  warn: { label: 'WRN', color: 'text-yellow-400' },
  err: { label: 'ERR', color: 'text-rose-400' },
};

export function ProtocolConsole({
  logs,
  device,
  open,
  onToggle,
  onClear,
  onProbe,
}: ProtocolConsoleProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastLog = logs.length > 0 ? logs[logs.length - 1] : null;

  useEffect(() => {
    if (!open || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [logs.length, open]);

  return (
    <section
      className={`shrink-0 border-t border-zinc-800/80 bg-zinc-950/95 flex flex-col transition-[height] duration-150 ${
        open ? 'h-48' : 'h-8'
      }`}
    >
      {/* Header / Toggle bar */}
      <div
        role="button"
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        }}
        className="h-8 shrink-0 px-3 flex items-center justify-between gap-3 hover:bg-zinc-900/70 transition-colors cursor-pointer select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span className="text-[11px] font-semibold text-zinc-300 shrink-0">
            Protocol Console
          </span>
          <span className="font-mono text-[10px] px-1.5 py-0.25 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 shrink-0">
            {logs.length}
          </span>

          {!open && lastLog && (
            <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-500 truncate ml-2">
              <span className={DIR_STYLES[lastLog.dir].color}>
                [{DIR_STYLES[lastLog.dir].label}]
              </span>
              <span className="truncate">{lastLog.text}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {open && (
            <>
              {device && (
                <>
                  <span className="hidden sm:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                    Report ID {device.framing.reportId} · {device.framing.length}B
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onProbe();
                    }}
                    className="inline-flex items-center gap-1 h-6 px-2 rounded text-[10px] font-mono font-medium text-amber-300 bg-amber-500/10 border border-amber-500/25 hover:bg-amber-500/20 transition-colors cursor-pointer"
                    title="Send non-destructive 0xFB hardware probe packet"
                  >
                    <Radio className="w-3 h-3" />
                    <span>Probe 0xFB</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClear();
                }}
                disabled={logs.length === 0}
                className="inline-flex items-center gap-1 h-6 px-2 rounded text-[10px] font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors cursor-pointer"
                title="Clear console logs"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </>
          )}

          <span className="text-zinc-400 ml-0.5" aria-hidden="true">
            {open ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </span>
        </div>
      </div>

      {/* Log viewport */}
      {open && (
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto border-t border-zinc-800/70 bg-zinc-950 px-3 py-2 font-mono text-[11px] leading-relaxed"
        >
          {logs.length === 0 ? (
            <div className="h-full flex items-center justify-center text-zinc-600 text-xs">
              No HID traffic recorded yet.
            </div>
          ) : (
            <div className="space-y-0.5">
              {logs.map((entry) => {
                const style = DIR_STYLES[entry.dir];
                return (
                  <div
                    key={entry.id}
                    className="flex items-start gap-2.5 hover:bg-zinc-900/50 px-1 rounded"
                  >
                    <span className="text-zinc-600 shrink-0 select-none">
                      {entry.ts}
                    </span>
                    <span
                      className={`font-semibold w-7 shrink-0 select-none ${style.color}`}
                    >
                      {style.label}
                    </span>
                    <div className="min-w-0 flex-1 break-words">
                      <span className={style.color}>{entry.text}</span>
                      {entry.hex && (
                        <div className="text-zinc-500 text-[10px] tracking-wide break-all">
                          {entry.hex}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
