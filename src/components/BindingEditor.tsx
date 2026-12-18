import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Music,
  Mouse,
  Ban,
  CircleDot,
  Plus,
  X,
  Zap,
  Loader2,
  Search,
  ChevronDown,
  MousePointerClick,
  Play,
  SkipForward,
  SkipBack,
  Square,
  Volume2,
  Volume1,
  VolumeX,
  Sun,
  SunDim,
  FastForward,
  Rewind,
  Calculator,
  Mail,
  FolderOpen,
  Globe,
  Home,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Disc3,
  Clock,
  Lock,
  Star,
  RotateCcw,
  CheckCircle2,
} from 'lucide-react';
import type {
  ControlTarget,
  Dialect,
  FlashedSlotRecord,
  KeyChord,
  MacroAction,
  MouseActionKind,
} from '../types/macropad';
import { MOD, MOUSE_BTN, actionsEqual } from '../types/macropad';
import {
  HID_KEYS,
  MEDIA_KEYS,
  domCodeToHid,
  domEventToModifiers,
  isModifierDomCode,
  hidCodeToDef,
  formatMacro,
  formatTargetLabel,
} from '../protocol/keycodes';
import { DIALECT_CAPS } from '../protocol/encoders';

export interface BindingEditorProps {
  target: ControlTarget | null;
  action: MacroAction;
  layer: number;
  dialect: Dialect;
  isDirty: boolean;
  onPadRecord?: FlashedSlotRecord | null;
  isConnected: boolean;
  isFlashing: boolean;
  onChange: (action: MacroAction) => void;
  onRevertToOnPad?: () => void;
  onFlashSingle: () => void;
}

type EditorTab = 'keyboard' | 'media' | 'mouse' | 'none';

const QUICK_PRESETS: { label: string; chord: KeyChord }[] = [
  { label: 'Ctrl+C', chord: { modifiers: MOD.CTRL, code: 0x06 } },
  { label: 'Ctrl+V', chord: { modifiers: MOD.CTRL, code: 0x19 } },
  { label: 'Ctrl+Z', chord: { modifiers: MOD.CTRL, code: 0x1d } },
  {
    label: 'Ctrl+Shift+Z',
    chord: { modifiers: MOD.CTRL | MOD.SHIFT, code: 0x1d },
  },
  { label: 'Alt+Tab', chord: { modifiers: MOD.ALT, code: 0x2b } },
  {
    label: 'Win+Shift+S',
    chord: { modifiers: MOD.WIN | MOD.SHIFT, code: 0x16 },
  },
];

const MOD_BUTTONS: { bit: number; label: string }[] = [
  { bit: MOD.CTRL, label: 'Ctrl' },
  { bit: MOD.SHIFT, label: 'Shift' },
  { bit: MOD.ALT, label: 'Alt' },
  { bit: MOD.WIN, label: 'Win' },
];

const MOUSE_MODIFIERS: { bit: number; label: string }[] = [
  { bit: 0, label: 'None' },
  { bit: MOD.CTRL, label: 'Ctrl' },
  { bit: MOD.SHIFT, label: 'Shift' },
  { bit: MOD.ALT, label: 'Alt' },
];

const MOUSE_BUTTON_OPTS: { bit: number; label: string }[] = [
  { bit: MOUSE_BTN.LEFT, label: 'Left' },
  { bit: MOUSE_BTN.RIGHT, label: 'Right' },
  { bit: MOUSE_BTN.MIDDLE, label: 'Middle' },
];

const WHEEL_PRESETS = [-3, -1, 1, 3];

function clampSigned8(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(-127, Math.min(127, Math.round(n)));
}

function getMediaIcon(code: number, label: string) {
  const lower = label.toLowerCase();
  if (code === 0x00cd || lower.includes('play')) return Play;
  if (code === 0x00b5 || lower.includes('next')) return SkipForward;
  if (code === 0x00b6 || lower.includes('prev')) return SkipBack;
  if (code === 0x00b7 || lower.includes('stop')) return Square;
  if (code === 0x00e2 || lower.includes('mute')) return VolumeX;
  if (code === 0x00e9 || lower.includes('vol') && lower.includes('up') || lower.includes('vol+')) return Volume2;
  if (code === 0x00ea || lower.includes('vol') && lower.includes('down') || lower.includes('vol-')) return Volume1;
  if (code === 0x00b3 || lower.includes('fast')) return FastForward;
  if (code === 0x00b4 || lower.includes('rewind')) return Rewind;
  if (code === 0x006f || lower.includes('bright') && (lower.includes('up') || lower.includes('+'))) return Sun;
  if (code === 0x0070 || lower.includes('bright') && (lower.includes('down') || lower.includes('-'))) return SunDim;
  if (code === 0x0192 || lower.includes('calc')) return Calculator;
  if (code === 0x019e || lower.includes('lock')) return Lock;
  if (code === 0x0182 || lower.includes('fav') || lower.includes('star')) return Star;
  if (code === 0x018a || lower.includes('mail')) return Mail;
  if (code === 0x0194 || lower.includes('file') || lower.includes('explorer')) return FolderOpen;
  if (code === 0x0221 || lower.includes('search')) return Search;
  if (code === 0x0223 || lower.includes('home')) return Home;
  if (code === 0x0224 || lower.includes('back')) return ArrowLeft;
  if (code === 0x0225 || lower.includes('forward')) return ArrowRight;
  if (code === 0x0227 || lower.includes('refresh')) return RotateCw;
  if (lower.includes('browser') || lower.includes('web')) return Globe;
  return Disc3;
}

interface KeyPickerProps {
  value: number;
  onChange: (code: number) => void;
}

function KeyPicker({ value, onChange }: KeyPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 0);
    const onOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc, true);
    };
  }, [open]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<string, typeof HID_KEYS>();
    for (const k of HID_KEYS) {
      if (
        q &&
        !k.label.toLowerCase().includes(q) &&
        !k.category.toLowerCase().includes(q) &&
        !k.code.toString(16).includes(q.replace(/^0x/, ''))
      ) {
        continue;
      }
      const list = map.get(k.category);
      if (list) list.push(k);
      else map.set(k.category, [k]);
    }
    return Array.from(map.entries());
  }, [query]);

  const currentDef = hidCodeToDef(value);
  const displayLabel =
    value === 0
      ? 'Modifier only'
      : currentDef
        ? currentDef.label
        : `0x${value.toString(16).toUpperCase().padStart(2, '0')}`;

  return (
    <div ref={containerRef} className="relative flex-1 min-w-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-zinc-950 border border-zinc-700/80 hover:border-zinc-600 text-xs text-zinc-100 font-mono transition-colors cursor-pointer"
      >
        <span className="truncate">{displayLabel}</span>
        <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
      </button>

      {open && (
        <div className="absolute right-0 left-0 mt-1 z-30 rounded-xl border border-zinc-700/80 bg-zinc-900 shadow-2xl overflow-hidden">
          <div className="flex items-center gap-2 px-2.5 py-2 border-b border-zinc-800 bg-zinc-950/60">
            <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search key (e.g. F13, Enter, A)…"
              className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
          </div>
          <div className="max-h-56 overflow-y-auto py-1">
            {!query.trim() && (
              <button
                type="button"
                onClick={() => {
                  onChange(0);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                  value === 0
                    ? 'bg-amber-500/15 text-amber-300'
                    : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                }`}
              >
                <span>Modifier only (no key)</span>
                <span className="font-mono text-[10px] text-zinc-500">0x00</span>
              </button>
            )}
            {grouped.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-zinc-500">
                No matching keys
              </div>
            ) : (
              grouped.map(([category, items]) => (
                <div key={category}>
                  <div className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 sticky top-0 bg-zinc-900/95 backdrop-blur-sm">
                    {category}
                  </div>
                  {items.map((k) => {
                    const selected = k.code === value;
                    return (
                      <button
                        key={k.code}
                        type="button"
                        onClick={() => {
                          onChange(k.code);
                          setOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-amber-500/15 text-amber-200 font-medium'
                            : 'text-zinc-200 hover:bg-zinc-800'
                        }`}
                      >
                        <span className="truncate">{k.label}</span>
                        <span className="font-mono text-[10px] text-zinc-500 ml-2">
                          0x{k.code.toString(16).toUpperCase().padStart(2, '0')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function BindingEditor({
  target,
  action,
  layer,
  dialect,
  isDirty,
  onPadRecord,
  isConnected,
  isFlashing,
  onChange,
  onRevertToOnPad,
  onFlashSingle,
}: BindingEditorProps) {
  // 'replace' replaces full shortcut list with the recorded chord;
  // 'append' appends a step; number replaces that specific chord index.
  const [recordingMode, setRecordingMode] = useState<
    'replace' | 'append' | number | null
  >(null);

  const caps = DIALECT_CAPS[dialect];
  const activeTab: EditorTab = action.type;

  // Cancel recording when switching target, layer, or leaving keyboard tab
  useEffect(() => {
    setRecordingMode(null);
  }, [target, layer, activeTab]);

  // Capture next non-modifier keydown while recording
  useEffect(() => {
    if (recordingMode === null) return;

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.code === 'Escape') {
        setRecordingMode(null);
        return;
      }

      if (isModifierDomCode(e.code)) return;

      const hid = domCodeToHid(e.code);
      if (typeof hid !== 'number' || hid <= 0) return;

      const mods = domEventToModifiers(e);
      const chord: KeyChord = { modifiers: mods, code: hid };
      const existing =
        action.type === 'keyboard' ? action.chords : [];
      const delay = action.type === 'keyboard' ? action.delay : undefined;

      let nextChords: KeyChord[];
      if (recordingMode === 'replace') {
        nextChords = [chord];
      } else if (recordingMode === 'append') {
        if (existing.length >= caps.maxChords) {
          setRecordingMode(null);
          return;
        }
        nextChords = [...existing, chord];
      } else {
        nextChords = existing.map((c, idx) =>
          idx === recordingMode ? chord : c,
        );
      }

      onChange({
        type: 'keyboard',
        chords: nextChords,
        ...(delay !== undefined ? { delay } : {}),
      });
      setRecordingMode(null);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [recordingMode, action, caps.maxChords, onChange]);

  const handleTabSelect = (tab: EditorTab) => {
    if (tab === activeTab) return;
    if (tab === 'keyboard') {
      onChange({ type: 'keyboard', chords: [] });
    } else if (tab === 'media') {
      onChange({ type: 'media', code: MEDIA_KEYS[0]?.code ?? 0x00cd });
    } else if (tab === 'mouse') {
      if (target?.kind === 'knob' && target.action !== 'press') {
        onChange({
          type: 'mouse',
          action: 'wheel',
          wheel: target.action === 'cw' ? 1 : -1,
          modifier: 0,
        });
      } else {
        onChange({
          type: 'mouse',
          action: 'click',
          buttons: MOUSE_BTN.LEFT,
          modifier: 0,
        });
      }
    } else {
      onChange({ type: 'none' });
    }
  };

  if (!target) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-2xl bg-zinc-800/70 border border-zinc-700/60 flex items-center justify-center mb-3">
          <MousePointerClick className="w-5 h-5 text-zinc-400" />
        </div>
        <h3 className="text-sm font-semibold text-zinc-200">
          No control selected
        </h3>
        <p className="text-xs text-zinc-500 mt-1 max-w-[220px] leading-relaxed">
          Click any key or knob direction on the macropad to view or edit its
          binding.
        </p>
      </div>
    );
  }

  const targetLabel = formatTargetLabel(target);
  const formattedBadge = formatMacro(action);

  const tabs: { id: EditorTab; label: string; icon: typeof Keyboard }[] = [
    { id: 'keyboard', label: 'Keyboard', icon: Keyboard },
    { id: 'media', label: 'Media', icon: Music },
    { id: 'mouse', label: 'Mouse', icon: Mouse },
    { id: 'none', label: 'Clear', icon: Ban },
  ];

  // Keyboard helpers
  const chords = action.type === 'keyboard' ? action.chords : [];
  const delayMs = action.type === 'keyboard' ? action.delay ?? 0 : 0;

  const updateChords = (next: KeyChord[]) => {
    onChange({
      type: 'keyboard',
      chords: next,
      ...(action.type === 'keyboard' && action.delay !== undefined
        ? { delay: action.delay }
        : {}),
    });
  };

  const toggleChordMod = (idx: number, bit: number) => {
    updateChords(
      chords.map((c, i) =>
        i === idx ? { ...c, modifiers: c.modifiers ^ bit } : c,
      ),
    );
  };

  const setChordKey = (idx: number, code: number) => {
    updateChords(chords.map((c, i) => (i === idx ? { ...c, code } : c)));
  };

  const removeChord = (idx: number) => {
    updateChords(chords.filter((_, i) => i !== idx));
  };

  const addStep = () => {
    if (chords.length >= caps.maxChords) return;
    updateChords([...chords, { modifiers: 0, code: 0x04 }]);
  };

  const setDelay = (val: number) => {
    const maxDelay = caps.maxDelayMs || 6000;
    const clamped = Math.max(0, Math.min(maxDelay, Math.round(val || 0)));
    onChange({
      type: 'keyboard',
      chords,
      delay: clamped > 0 ? clamped : undefined,
    });
  };

  // Mouse helpers
  const updateMouse = (
    patch: Partial<Extract<MacroAction, { type: 'mouse' }>>,
  ) => {
    if (action.type !== 'mouse') return;
    onChange({ ...action, ...patch });
  };

  const setMouseKind = (kind: MouseActionKind) => {
    if (action.type !== 'mouse') return;
    const modifier = action.modifier ?? 0;
    if (kind === 'click') {
      onChange({
        type: 'mouse',
        action: 'click',
        buttons: action.buttons || MOUSE_BTN.LEFT,
        modifier,
      });
    } else if (kind === 'wheel') {
      onChange({
        type: 'mouse',
        action: 'wheel',
        wheel: action.wheel || 1,
        modifier,
      });
    } else if (kind === 'move') {
      onChange({
        type: 'mouse',
        action: 'move',
        dx: action.dx ?? 0,
        dy: action.dy ?? 0,
        modifier,
      });
    } else {
      onChange({
        type: 'mouse',
        action: 'drag',
        buttons: action.buttons || MOUSE_BTN.LEFT,
        dx: action.dx ?? 0,
        dy: action.dy ?? 0,
        modifier,
      });
    }
  };

  const isListening = recordingMode !== null;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Header */}
      <div className="shrink-0 px-4 pt-4 pb-3 border-b border-zinc-800/80 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-zinc-100 truncate">
                {targetLabel}
              </h2>
              <span className="text-[11px] font-mono text-zinc-400 px-1.5 py-0.5 rounded bg-zinc-800/80 border border-zinc-700/50">
                Layer {layer + 1}
              </span>
            </div>
          </div>
          {isDirty && (
            <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/35">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              Unsaved
            </span>
          )}
        </div>

        {/* Current formatted badge */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-zinc-950/80 border border-zinc-800/90">
            <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium">
              Draft
            </span>
            <span
              className={`font-mono text-xs truncate ${
                action.type === 'none'
                  ? 'text-zinc-500 italic'
                  : 'text-amber-200 font-medium'
              }`}
            >
              {formattedBadge || 'Unassigned'}
            </span>
          </div>
          {onPadRecord && (
            <div className="flex items-center justify-between gap-2 px-3 py-1 rounded-lg bg-zinc-950/50 border border-zinc-800/60">
              <span className="text-[10px] uppercase tracking-wider text-emerald-400/80 font-medium inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>On Pad</span>
              </span>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono text-[11px] text-zinc-300 truncate">
                  {formatMacro(onPadRecord.action)}
                </span>
                {onRevertToOnPad && !actionsEqual(action, onPadRecord.action) && (
                  <button
                    type="button"
                    onClick={onRevertToOnPad}
                    title="Revert draft to last flashed binding"
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium text-amber-300 hover:bg-amber-500/15 border border-amber-500/25 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Revert</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Mode tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-zinc-950/80 border border-zinc-800/80">
          {tabs.map((t) => {
            const Icon = t.icon;
            const selected = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTabSelect(t.id)}
                className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                  selected
                    ? 'bg-zinc-800 text-amber-300 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 min-h-0">
        {/* KEYBOARD TAB */}
        {action.type === 'keyboard' && (
          <>
            {/* Record Shortcut button */}
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() =>
                  setRecordingMode((m) => (m === 'replace' ? null : 'replace'))
                }
                className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  recordingMode === 'replace'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 ring-2 ring-amber-500/30 animate-pulse'
                    : 'bg-zinc-800/90 hover:bg-zinc-800 border-zinc-700/80 hover:border-amber-500/40 text-zinc-100'
                }`}
              >
                <CircleDot
                  className={`w-4 h-4 ${
                    recordingMode === 'replace'
                      ? 'text-amber-400'
                      : 'text-amber-500'
                  }`}
                />
                <span>
                  {recordingMode === 'replace'
                    ? 'Listening… Press your shortcut'
                    : 'Record Shortcut'}
                </span>
              </button>
              <p className="text-[11px] text-center text-zinc-500">
                {isListening
                  ? 'Press any key combo now · Press Escape to cancel'
                  : 'Click and press a key combination on your keyboard'}
              </p>
            </div>

            {/* Quick presets */}
            <div className="space-y-2">
              <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                Quick Presets
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() =>
                      onChange({
                        type: 'keyboard',
                        chords: [{ ...p.chord }],
                      })
                    }
                    className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-amber-200 border border-zinc-800 hover:border-amber-500/35 transition-colors cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sequence list */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Key Sequence
                </label>
                <span className="text-[10px] font-mono text-zinc-500 tabular-nums">
                  {chords.length} / {caps.maxChords} steps
                </span>
              </div>

              {chords.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 p-4 text-center text-xs text-zinc-500">
                  No key steps yet. Record a shortcut, pick a preset, or add a
                  step below.
                </div>
              ) : (
                <div className="space-y-2">
                  {chords.map((chord, idx) => (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-xl border space-y-2 transition-colors ${
                        recordingMode === idx
                          ? 'bg-amber-500/10 border-amber-500/50'
                          : 'bg-zinc-900/70 border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-semibold text-zinc-500 uppercase">
                          Step {idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setRecordingMode((m) => (m === idx ? null : idx))
                            }
                            title="Record this step"
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                              recordingMode === idx
                                ? 'bg-amber-500 text-zinc-950'
                                : 'text-zinc-400 hover:text-amber-300 hover:bg-zinc-800'
                            }`}
                          >
                            <span>{recordingMode === idx ? 'Listening…' : 'Record'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeChord(idx)}
                            title="Remove step"
                            className="p-0.5 rounded text-zinc-500 hover:text-red-400 hover:bg-zinc-800 transition-colors cursor-pointer"
                            aria-label={`Remove step ${idx + 1}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Modifier toggles */}
                      <div className="grid grid-cols-4 gap-1">
                        {MOD_BUTTONS.map((m) => {
                          const active = (chord.modifiers & m.bit) !== 0;
                          return (
                            <button
                              key={m.label}
                              type="button"
                              onClick={() => toggleChordMod(idx, m.bit)}
                              className={`py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                                  : 'bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                              }`}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Key selector */}
                      <KeyPicker
                        value={chord.code}
                        onChange={(code) => setChordKey(idx, code)}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Add / Record step buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={addStep}
                  disabled={chords.length >= caps.maxChords}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-800/80 hover:bg-zinc-800 text-zinc-200 border border-zinc-700/60 transition-colors disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Step
                </button>
                {chords.length > 0 && chords.length < caps.maxChords && (
                  <button
                    type="button"
                    onClick={() =>
                      setRecordingMode((m) =>
                        m === 'append' ? null : 'append',
                      )
                    }
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      recordingMode === 'append'
                        ? 'bg-amber-500/20 border-amber-500/50 text-amber-200 animate-pulse'
                        : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
                    }`}
                  >
                    <CircleDot className="w-3.5 h-3.5 text-amber-400" />
                    <span>Record Step</span>
                  </button>
                )}
              </div>

              {dialect === 'ch57x-2' && (
                <p className="text-[11px] text-zinc-500">
                  Note: <span className="font-mono">ch57x-2</span> supports up
                  to 5 steps per multi-step macro.
                </p>
              )}
            </div>

            {/* Inter-step Delay */}
            <div className="pt-3 border-t border-zinc-800/70 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-zinc-500" />
                  Inter-step Delay
                </label>
                {caps.supportsDelay && (
                  <span className="text-[10px] font-mono text-zinc-500">
                    0–{caps.maxDelayMs || 6000} ms
                  </span>
                )}
              </div>
              {caps.supportsDelay ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={caps.maxDelayMs || 6000}
                    step={10}
                    value={delayMs}
                    onChange={(e) => setDelay(Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500/50 focus:outline-none text-xs font-mono text-zinc-100 tabular-nums"
                  />
                  <span className="text-xs text-zinc-500 font-mono">ms</span>
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500">
                  Delay not supported on{' '}
                  <span className="font-mono">{dialect}</span>.
                </p>
              )}
            </div>
          </>
        )}

        {/* MEDIA TAB */}
        {action.type === 'media' && (
          <div className="space-y-2.5">
            <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Media &amp; Consumer Keys
            </label>
            <div className="grid grid-cols-2 gap-2">
              {MEDIA_KEYS.map((m) => {
                const selected = action.code === m.code;
                const Icon = getMediaIcon(m.code, m.label);
                return (
                  <button
                    key={m.code}
                    type="button"
                    onClick={() => onChange({ type: 'media', code: m.code })}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left text-xs font-medium transition-all cursor-pointer ${
                      selected
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-200 shadow-sm shadow-amber-500/5'
                        : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800/60'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        selected ? 'text-amber-400' : 'text-zinc-400'
                      }`}
                    />
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* MOUSE TAB */}
        {action.type === 'mouse' && (
          <div className="space-y-4">
            {/* Action type */}
            <div className="space-y-2">
              <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                Action Type
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['click', 'wheel', 'move', 'drag'] as MouseActionKind[]).map(
                  (kind) => {
                    const disabled = kind === 'drag' && !caps.supportsDrag;
                    const selected = action.action === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        disabled={disabled}
                        title={
                          disabled
                            ? `Drag is not supported on ${dialect}`
                            : undefined
                        }
                        onClick={() => setMouseKind(kind)}
                        className={`py-2 rounded-lg text-xs font-medium capitalize border transition-colors ${
                          disabled
                            ? 'opacity-35 cursor-not-allowed bg-zinc-900/40 border-zinc-800 text-zinc-500'
                            : selected
                              ? 'bg-amber-500/15 border-amber-500/50 text-amber-200 cursor-pointer'
                              : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700 cursor-pointer'
                        }`}
                      >
                        {kind}
                      </button>
                    );
                  },
                )}
              </div>
            </div>

            {/* Buttons for Click / Drag */}
            {(action.action === 'click' || action.action === 'drag') && (
              <div className="space-y-2">
                <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Mouse Button
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {MOUSE_BUTTON_OPTS.map((b) => {
                    const active = ((action.buttons ?? 0) & b.bit) !== 0;
                    return (
                      <button
                        key={b.label}
                        type="button"
                        onClick={() => {
                          const next = (action.buttons ?? 0) ^ b.bit;
                          updateMouse({ buttons: next || b.bit });
                        }}
                        className={`py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                            : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Wheel */}
            {action.action === 'wheel' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                    Scroll Delta
                  </label>
                  <span className="text-[10px] font-mono text-zinc-500">
                    -127..127 (+ up, - down)
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {WHEEL_PRESETS.map((v) => {
                    const selected = (action.wheel ?? 0) === v;
                    return (
                      <button
                        key={v}
                        type="button"
                        onClick={() => updateMouse({ wheel: v })}
                        className={`py-1.5 rounded-lg text-xs font-mono font-medium border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                            : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        {v > 0 ? `+${v}` : v}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="number"
                  min={-127}
                  max={127}
                  value={action.wheel ?? 0}
                  onChange={(e) =>
                    updateMouse({ wheel: clampSigned8(Number(e.target.value)) })
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500/50 focus:outline-none text-xs font-mono text-zinc-100 tabular-nums"
                />
              </div>
            )}

            {/* Move / Drag deltas */}
            {(action.action === 'move' || action.action === 'drag') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                    Relative Offset
                  </label>
                  <span className="text-[10px] font-mono text-zinc-500">
                    -127..127
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <span className="text-[11px] font-mono text-zinc-400">
                      dX (horiz)
                    </span>
                    <input
                      type="number"
                      min={-127}
                      max={127}
                      value={action.dx ?? 0}
                      onChange={(e) =>
                        updateMouse({
                          dx: clampSigned8(Number(e.target.value)),
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500/50 focus:outline-none text-xs font-mono text-zinc-100 tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] font-mono text-zinc-400">
                      dY (vert)
                    </span>
                    <input
                      type="number"
                      min={-127}
                      max={127}
                      value={action.dy ?? 0}
                      onChange={(e) =>
                        updateMouse({
                          dy: clampSigned8(Number(e.target.value)),
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500/50 focus:outline-none text-xs font-mono text-zinc-100 tabular-nums"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Optional modifier */}
            <div className="space-y-2 pt-3 border-t border-zinc-800/70">
              <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                Held Modifier
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {MOUSE_MODIFIERS.map((m) => {
                  const selected = (action.modifier ?? 0) === m.bit;
                  return (
                    <button
                      key={m.label}
                      type="button"
                      onClick={() => updateMouse({ modifier: m.bit })}
                      className={`py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                          : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-zinc-500">
                Tip: Pair <span className="font-mono text-zinc-400">Ctrl</span>{' '}
                + <span className="font-mono text-zinc-400">Wheel</span> on a
                knob for smooth zoom.
              </p>
            </div>
          </div>
        )}

        {/* CLEAR TAB */}
        {action.type === 'none' && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-2 text-center">
            <div className="w-10 h-10 rounded-full bg-zinc-800 border border-zinc-700/60 flex items-center justify-center mx-auto">
              <Ban className="w-4 h-4 text-zinc-400" />
            </div>
            <h3 className="text-xs font-semibold text-zinc-200">
              Unassigned / Cleared
            </h3>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              This slot is set to do nothing. Flashing it will clear any
              previous binding stored on{' '}
              <span className="font-mono text-zinc-300">{targetLabel}</span>{' '}
              (Layer {layer + 1}).
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="shrink-0 p-4 border-t border-zinc-800/80 bg-zinc-900/80 space-y-2">
        <button
          type="button"
          onClick={onFlashSingle}
          disabled={!isConnected || isFlashing}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 active:bg-amber-500 text-zinc-950 transition-colors shadow-sm shadow-amber-500/15 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
        >
          {isFlashing ? (
            <Loader2 key="spin" className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Zap key="zap" className="w-3.5 h-3.5" />
          )}
          <span key={isFlashing ? 'flashing' : 'idle'}>
            {isFlashing ? 'Flashing…' : 'Flash This Key'}
          </span>
        </button>
        <p className="text-[11px] text-center text-zinc-500">
          {isConnected
            ? `Writes only ${targetLabel} on Layer ${layer + 1}.`
            : 'Connect your pad to flash directly.'}
        </p>
      </div>
    </div>
  );
}
