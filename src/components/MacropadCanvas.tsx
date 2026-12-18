import { RotateCw } from 'lucide-react';
import type {
  ControlTarget,
  KnobAction,
  KnobBindings,
  LayoutPreset,
  MacroAction,
  Orientation,
  Profile,
} from '../types/macropad';
import { isSameTarget, targetKey } from '../types/macropad';
import { formatMacro } from '../protocol/keycodes';
import {
  getLayoutPreset,
  getOrientedDimensions,
  virtualToPhysicalButton,
  visualToPhysicalKnob,
} from '../protocol/layouts';

export interface MacropadCanvasProps {
  profile: Profile;
  activeLayer: number;
  selectedTarget: ControlTarget | null;
  dirtyKeys: Set<string>;
  onPadSyncedKeys?: Set<string>;
  pressedTargetKey?: string | null;
  onSelectTarget: (target: ControlTarget) => void;
  onRotate: () => void;
}

const KNOB_POS_ORDER: Array<LayoutPreset['knobPosition']> = [
  'top',
  'right',
  'bottom',
  'left',
];

function getVisualKnobPosition(
  base: LayoutPreset['knobPosition'],
  orientation: Orientation
): LayoutPreset['knobPosition'] {
  const offset =
    orientation === 'cw' ? 1 : orientation === '180' ? 2 : orientation === 'ccw' ? 3 : 0;
  const idx = KNOB_POS_ORDER.indexOf(base);
  return KNOB_POS_ORDER[(idx + offset) % 4];
}

function getUnderglowColor(profile: Profile): string | null {
  const { led, dialect } = profile;
  if (dialect === 'ch57x-1') {
    if (led.ch57x1Effect === 'off') return null;
    switch (led.ch57x1Color) {
      case 'white':
        return 'rgba(228, 228, 231, 0.16)';
      case 'red':
        return 'rgba(239, 68, 68, 0.22)';
      case 'orange':
        return 'rgba(245, 158, 11, 0.24)';
      case 'yellow':
        return 'rgba(234, 179, 8, 0.20)';
      case 'green':
        return 'rgba(16, 185, 129, 0.22)';
      case 'cyan':
        return 'rgba(6, 182, 212, 0.24)';
      case 'blue':
        return 'rgba(59, 130, 246, 0.24)';
      case 'purple':
        return 'rgba(168, 85, 247, 0.24)';
      default:
        return 'rgba(245, 158, 11, 0.20)';
    }
  }

  if (led.ch57x2Mode === 0) return null;
  const palette = [
    'rgba(245, 158, 11, 0.24)',
    'rgba(56, 189, 248, 0.22)',
    'rgba(168, 85, 247, 0.22)',
    'rgba(52, 211, 153, 0.22)',
    'rgba(244, 63, 94, 0.22)',
  ];
  return palette[(led.ch57x2Mode - 1) % palette.length];
}

function getActionBadge(
  action: MacroAction
): { label: string; className: string } | null {
  if (action.type === 'media') {
    return {
      label: 'MED',
      className: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    };
  }
  if (action.type === 'mouse') {
    return {
      label: 'MSE',
      className: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    };
  }
  if (action.type === 'keyboard' && action.chords.length > 1) {
    return {
      label: 'SEQ',
      className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    };
  }
  return null;
}

function CornerScrew() {
  return (
    <span
      aria-hidden="true"
      className="w-2.5 h-2.5 rounded-full bg-zinc-900 border border-zinc-700/80 shadow-[inset_0_1px_1px_rgba(0,0,0,0.9)] flex items-center justify-center"
    >
      <span className="w-1.5 h-[1px] bg-zinc-600/80 rotate-45" />
    </span>
  );
}

interface RotaryKnobProps {
  physicalIndex: number;
  bindings: KnobBindings;
  activeLayer: number;
  selectedTarget: ControlTarget | null;
  dirtyKeys: Set<string>;
  onPadSyncedKeys?: Set<string>;
  pressedTargetKey?: string | null;
  onSelectTarget: (target: ControlTarget) => void;
}

function RotaryKnob({
  physicalIndex,
  bindings,
  activeLayer,
  selectedTarget,
  dirtyKeys,
  pressedTargetKey,
  onSelectTarget,
}: RotaryKnobProps) {
  const makeTarget = (action: KnobAction): ControlTarget => ({
    kind: 'knob',
    index: physicalIndex,
    action,
  });

  const ccwTarget = makeTarget('ccw');
  const pressTarget = makeTarget('press');
  const cwTarget = makeTarget('cw');

  const ccwKey = targetKey(activeLayer, ccwTarget);
  const pressKey = targetKey(activeLayer, pressTarget);
  const cwKey = targetKey(activeLayer, cwTarget);

  const ccwSelected = isSameTarget(selectedTarget, ccwTarget);
  const pressSelected = isSameTarget(selectedTarget, pressTarget);
  const cwSelected = isSameTarget(selectedTarget, cwTarget);

  const ccwDirty = dirtyKeys.has(ccwKey);
  const pressDirty = dirtyKeys.has(pressKey);
  const cwDirty = dirtyKeys.has(cwKey);

  const pressPressed = pressedTargetKey === pressKey;

  const formatLabel = (action: MacroAction) =>
    action.type === 'none' ? '—' : formatMacro(action, true);

  return (
    <div className="flex flex-col items-center gap-2 p-2.5 rounded-xl bg-zinc-950/75 border border-zinc-800/80 shadow-[inset_0_2px_8px_rgba(0,0,0,0.75)]">
      {/* Knob index label */}
      <div className="w-full flex items-center justify-between px-0.5">
        <span className="font-mono text-[10px] font-medium text-zinc-500">
          E{physicalIndex + 1}
        </span>
        {(ccwDirty || pressDirty || cwDirty) && (
          <span
            className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]"
            title="Unsaved knob changes"
          />
        )}
      </div>

      {/* Tactile circular metallic dial (click center = press) */}
      <button
        type="button"
        onClick={() => onSelectTarget(pressTarget)}
        title={`Knob ${physicalIndex + 1} Press: ${
          bindings.press.type === 'none' ? 'Empty' : formatMacro(bindings.press, false)
        }`}
        className={`group relative w-20 h-20 rounded-full flex items-center justify-center transition-all cursor-pointer select-none ${
          pressSelected
            ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-zinc-950 shadow-[0_0_20px_rgba(245,158,11,0.35)]'
            : 'hover:ring-1 hover:ring-zinc-600'
        } ${pressPressed ? 'scale-95 translate-y-0.5' : 'active:scale-95'}`}
        style={{
          background:
            'repeating-conic-gradient(from 0deg, #3f3f46 0deg 4deg, #18181b 4deg 9deg)',
          boxShadow: pressSelected
            ? undefined
            : '0 8px 18px rgba(0,0,0,0.7), inset 0 1px 1px rgba(255,255,255,0.12)',
        }}
      >
        {/* Brushed aluminum top cap */}
        <span
          className="w-[62px] h-[62px] rounded-full border border-zinc-600/60 flex flex-col items-center justify-center px-1.5 shadow-[inset_0_2px_4px_rgba(255,255,255,0.08),0_2px_6px_rgba(0,0,0,0.8)]"
          style={{
            background:
              'conic-gradient(from 135deg, #27272a, #3f3f46, #1f1f23, #3f3f46, #27272a)',
          }}
        >
          {/* Indicator notch */}
          <span className="absolute top-2.5 w-1 h-2 rounded-full bg-amber-400/90 shadow-[0_0_4px_rgba(251,191,36,0.7)]" />
          <span className="text-[9px] font-mono text-zinc-400 leading-none mb-0.5">
            ⏺
          </span>
          <span
            className={`text-[10px] font-semibold leading-tight text-center line-clamp-2 max-w-full ${
              bindings.press.type === 'none' ? 'text-zinc-500' : 'text-zinc-100'
            }`}
          >
            {bindings.press.type === 'none' ? 'Press' : formatLabel(bindings.press)}
          </span>
        </span>
        {pressDirty && (
          <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-amber-400 border border-zinc-950" />
        )}
      </button>

      {/* CCW / CW tactile segment buttons */}
      <div className="grid grid-cols-2 gap-1.5 w-full min-w-[116px]">
        <button
          type="button"
          onClick={() => onSelectTarget(ccwTarget)}
          title={`Knob ${physicalIndex + 1} CCW: ${
            bindings.ccw.type === 'none' ? 'Empty' : formatMacro(bindings.ccw, false)
          }`}
          className={`relative flex flex-col items-center justify-center px-1.5 py-1 rounded-md border text-center transition-all cursor-pointer ${
            ccwSelected
              ? 'bg-amber-500/15 border-amber-400 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
              : 'bg-zinc-900/90 border-zinc-800 text-zinc-300 hover:bg-zinc-800 hover:border-zinc-700'
          }`}
        >
          <span className="text-[10px] leading-none text-zinc-400 mb-0.5">↺</span>
          <span
            className={`text-[10px] font-medium truncate max-w-full ${
              bindings.ccw.type === 'none' && !ccwSelected ? 'text-zinc-500' : ''
            }`}
          >
            {formatLabel(bindings.ccw)}
          </span>
          {ccwDirty && (
            <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectTarget(cwTarget)}
          title={`Knob ${physicalIndex + 1} CW: ${
            bindings.cw.type === 'none' ? 'Empty' : formatMacro(bindings.cw, false)
          }`}
          className={`relative flex flex-col items-center justify-center px-1.5 py-1 rounded-md border text-center transition-all cursor-pointer ${
            cwSelected
              ? 'bg-amber-500/15 border-amber-400 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
              : 'bg-zinc-900/90 border-zinc-800 text-zinc-300 hover:bg-zinc-800 hover:border-zinc-700'
          }`}
        >
          <span className="text-[10px] leading-none text-zinc-400 mb-0.5">↻</span>
          <span
            className={`text-[10px] font-medium truncate max-w-full ${
              bindings.cw.type === 'none' && !cwSelected ? 'text-zinc-500' : ''
            }`}
          >
            {formatLabel(bindings.cw)}
          </span>
          {cwDirty && (
            <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
          )}
        </button>
      </div>
    </div>
  );
}

export function MacropadCanvas({
  profile,
  activeLayer,
  selectedTarget,
  dirtyKeys,
  onPadSyncedKeys,
  pressedTargetKey,
  onSelectTarget,
  onRotate,
}: MacropadCanvasProps) {
  const preset = getLayoutPreset(profile.layoutId);
  const dims = getOrientedDimensions(preset, profile.orientation);
  const layer = profile.layers[activeLayer] ?? profile.layers[0];
  const totalButtons = preset.rows * preset.cols;
  const maxDim = Math.max(dims.rows, dims.cols);
  const visualKnobPos = getVisualKnobPosition(preset.knobPosition, profile.orientation);
  const underglow = getUnderglowColor(profile);

  const keySizeClass =
    totalButtons <= 6 && maxDim <= 4
      ? 'w-20 h-20 sm:w-24 sm:h-24'
      : totalButtons <= 12 && maxDim <= 4
        ? 'w-16 h-16 sm:w-20 sm:h-20'
        : 'w-16 h-16 sm:w-[72px] sm:h-[72px]';

  const knobHorizontal = visualKnobPos === 'top' || visualKnobPos === 'bottom';
  const knobsFirst = visualKnobPos === 'top' || visualKnobPos === 'left';

  const chassisFlexClass = knobHorizontal
    ? 'flex-col items-center'
    : 'flex-row items-center';

  const keyGrid = (
    <div
      className="grid gap-2.5 p-2.5 rounded-xl bg-zinc-950/90 border border-zinc-800/80 shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)]"
      style={{
        gridTemplateColumns: `repeat(${dims.cols}, minmax(0, 1fr))`,
      }}
    >
      {Array.from({ length: dims.rows * dims.cols }, (_, cellIdx) => {
        const visualRow = Math.floor(cellIdx / dims.cols);
        const visualCol = cellIdx % dims.cols;
        const physIdx = virtualToPhysicalButton(
          visualRow,
          visualCol,
          preset,
          profile.orientation
        );

        if (physIdx < 0 || physIdx >= totalButtons) {
          return <div key={cellIdx} className={keySizeClass} />;
        }

        const action: MacroAction = layer?.buttons[physIdx] ?? { type: 'none' };
        const target: ControlTarget = { kind: 'button', index: physIdx };
        const keyStr = targetKey(activeLayer, target);
        const isSelected = isSameTarget(selectedTarget, target);
        const isDirty = dirtyKeys.has(keyStr);
        const isOnPad = Boolean(onPadSyncedKeys?.has(keyStr)) && !isDirty;
        const isPressed = pressedTargetKey === keyStr;
        const badge = getActionBadge(action);
        const isEmpty = action.type === 'none';

        return (
          <button
            key={cellIdx}
            type="button"
            onClick={() => onSelectTarget(target)}
            title={`Key ${physIdx + 1}: ${
              isEmpty ? 'Empty' : formatMacro(action, false)
            }`}
            className={`group relative ${keySizeClass} rounded-xl p-1.5 flex flex-col justify-between text-left transition-all duration-100 cursor-pointer select-none border ${
              isSelected
                ? 'bg-gradient-to-b from-zinc-800 to-zinc-900 border-amber-400 ring-2 ring-amber-400/50 shadow-[0_0_20px_rgba(245,158,11,0.28),0_4px_0_0_#18181b]'
                : 'bg-gradient-to-b from-zinc-800/95 to-zinc-900 border-zinc-700/80 shadow-[0_4px_0_0_#09090b,0_6px_12px_rgba(0,0,0,0.5)] hover:-translate-y-0.5 hover:border-zinc-500/90 hover:shadow-[0_6px_0_0_#09090b,0_10px_16px_rgba(0,0,0,0.6)]'
            } ${
              isPressed
                ? 'translate-y-0.5 shadow-[0_1px_0_0_#09090b] border-amber-300'
                : 'active:translate-y-0.5 active:shadow-[0_1px_0_0_#09090b]'
            }`}
          >
            {/* Inner sculpted keycap dish */}
            <span
              className={`absolute inset-1 rounded-lg pointer-events-none border ${
                isSelected
                  ? 'bg-zinc-900/85 border-amber-400/25'
                  : 'bg-zinc-900/75 border-zinc-700/35 group-hover:bg-zinc-800/60'
              }`}
            />

            {/* Top row: index + dirty/badge */}
            <div className="relative z-10 w-full flex items-center justify-between px-1 pt-0.5">
              <span
                className={`font-mono text-[10px] font-medium ${
                  isSelected ? 'text-amber-400' : 'text-zinc-500'
                }`}
              >
                K{physIdx + 1}
              </span>
              {isDirty ? (
                <span
                  className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]"
                  title="Unsaved change (differs from last flashed)"
                />
              ) : isOnPad ? (
                <span className="flex items-center gap-1">
                  {badge && (
                    <span
                      className={`font-mono text-[9px] font-semibold leading-none px-1 py-0.5 rounded border ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  )}
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.85)]"
                    title="Matches last flashed snapshot"
                  />
                </span>
              ) : badge ? (
                <span
                  className={`font-mono text-[9px] font-semibold leading-none px-1 py-0.5 rounded border ${badge.className}`}
                >
                  {badge.label}
                </span>
              ) : null}
            </div>

            {/* Center formatted binding */}
            <div className="relative z-10 flex-1 w-full flex items-center justify-center px-1 pb-1">
              <span
                className={`text-center leading-tight break-words line-clamp-2 ${
                  totalButtons <= 6 ? 'text-xs sm:text-[13px]' : 'text-[11px]'
                } ${
                  isEmpty
                    ? 'font-normal text-zinc-600'
                    : isSelected
                      ? 'font-semibold text-amber-100'
                      : 'font-semibold text-zinc-100'
                }`}
              >
                {isEmpty ? 'Empty' : formatMacro(action, true)}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );

  const knobBank =
    preset.knobs > 0 ? (
      <div
        className={`flex gap-3 ${knobHorizontal ? 'flex-row justify-center' : 'flex-col justify-center'}`}
      >
        {Array.from({ length: preset.knobs }, (_, visualIdx) => {
          const physKnob = visualToPhysicalKnob(
            visualIdx,
            preset.knobs,
            profile.orientation
          );
          const bindings = layer?.knobs[physKnob] ?? {
            ccw: { type: 'none' },
            press: { type: 'none' },
            cw: { type: 'none' },
          };
          return (
            <RotaryKnob
              key={visualIdx}
              physicalIndex={physKnob}
              bindings={bindings}
              activeLayer={activeLayer}
              selectedTarget={selectedTarget}
              dirtyKeys={dirtyKeys}
              pressedTargetKey={pressedTargetKey}
              onSelectTarget={onSelectTarget}
            />
          );
        })}
      </div>
    ) : null;

  return (
    <div className="relative flex-1 min-h-[320px] stage-grid bg-zinc-950/60 flex flex-col items-center justify-center p-6 sm:p-10 overflow-auto">
      {/* Hardware enclosure with soft ambient LED underglow */}
      <div className="relative my-auto">
        {underglow && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 rounded-[36px] blur-2xl transition-colors duration-500"
            style={{ backgroundColor: underglow }}
          />
        )}

        {/* Matte aluminum/acrylic chassis */}
        <div className="relative rounded-3xl bg-gradient-to-b from-zinc-800 via-zinc-900 to-zinc-950 p-4 sm:p-5 border border-zinc-700/75 shadow-[0_24px_60px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)]">
          {/* Corner screws */}
          <div className="pointer-events-none absolute top-2.5 left-2.5">
            <CornerScrew />
          </div>
          <div className="pointer-events-none absolute top-2.5 right-2.5">
            <CornerScrew />
          </div>
          <div className="pointer-events-none absolute bottom-2.5 left-2.5">
            <CornerScrew />
          </div>
          <div className="pointer-events-none absolute bottom-2.5 right-2.5">
            <CornerScrew />
          </div>

          {/* Inner beveled faceplate */}
          <div className="rounded-2xl bg-zinc-900/90 border border-zinc-800/90 p-3.5 sm:p-4 shadow-[inset_0_1px_3px_rgba(0,0,0,0.7)]">
            {/* Top silkscreen & 3 layer indicator LEDs */}
            <div className="flex items-center justify-between gap-6 mb-3 px-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold tracking-[0.18em] text-zinc-500 uppercase">
                  PADFORGE · {preset.shortName}
                </span>
                {profile.orientation !== 'normal' && (
                  <span className="font-mono text-[9px] px-1 py-0.5 rounded bg-zinc-800 text-zinc-400 uppercase">
                    {profile.orientation}
                  </span>
                )}
              </div>

              <div
                className="flex items-center gap-1.5"
                title={`Active layer: ${activeLayer + 1}`}
              >
                {[0, 1, 2].map((idx) => {
                  const active = idx === activeLayer;
                  return (
                    <span
                      key={idx}
                      className={`w-2 h-2 rounded-full border transition-all ${
                        active
                          ? 'bg-amber-400 border-amber-200/80 shadow-[0_0_8px_rgba(251,191,36,0.95)]'
                          : 'bg-zinc-950 border-zinc-700/80'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Keys + Knobs */}
            <div className={`flex gap-3.5 ${chassisFlexClass}`}>
              {knobsFirst ? (
                <>
                  {knobBank}
                  {keyGrid}
                </>
              ) : (
                <>
                  {keyGrid}
                  {knobBank}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Floating orientation button + hint bar */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs text-zinc-500">
        <button
          type="button"
          onClick={onRotate}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900/90 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 hover:border-zinc-700 transition-colors cursor-pointer"
          title="Rotate visual orientation 90° clockwise"
        >
          <RotateCw className="w-3 h-3 text-amber-400" />
          <span>Rotate 90°</span>
        </button>
        <span className="text-[11px] text-zinc-500">
          Click any key or knob direction to edit · Key 1 = physical slot 1
        </span>
      </div>
    </div>
  );
}
