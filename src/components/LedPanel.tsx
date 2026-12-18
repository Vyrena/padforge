import {
  Sparkles,
  Sun,
  PowerOff,
  Zap,
  AlertCircle,
  Loader2,
  Check,
  Info,
} from 'lucide-react';
import type {
  Ch57x1LedColor,
  Ch57x1LedEffect,
  Ch57x2LedVariant,
  Dialect,
  LedConfig,
} from '../types/macropad';
import { DIALECT_CAPS } from '../protocol/encoders';

export interface LedPanelProps {
  led: LedConfig;
  dialect: Dialect;
  activeLayer: number;
  isConnected: boolean;
  isFlashing: boolean;
  onChange: (led: LedConfig) => void;
  onApply: () => void;
}

const CH57X2_MODES: { value: number; label: string; hint: string }[] = [
  { value: 0, label: 'Off', hint: 'LEDs disabled' },
  { value: 1, label: 'Steady', hint: 'Static / press' },
  { value: 2, label: 'Mode 2', hint: 'Reactive / cycle' },
  { value: 3, label: 'Mode 3', hint: 'Wave / breathe' },
  { value: 4, label: 'Mode 4', hint: 'Spectrum / trail' },
  { value: 5, label: 'Mode 5', hint: 'Firmware preset' },
];

const CH57X2_VARIANTS: { value: Ch57x2LedVariant; label: string; desc: string }[] = [
  {
    value: 'k8890',
    label: 'Standard k8890',
    desc: 'Default 1189:8890 LED framing',
  },
  {
    value: 'vmacropad',
    label: 'VMacropad',
    desc: 'Alternate firmware packet layout',
  },
];

const CH57X1_EFFECTS: { value: Ch57x1LedEffect; label: string; desc: string }[] = [
  { value: 'off', label: 'Off', desc: 'All LEDs turned off' },
  { value: 'backlight', label: 'Backlight', desc: 'Static underglow (all colors + white)' },
  { value: 'shock', label: 'Shock', desc: 'Ripple burst on keypress' },
  { value: 'shock2', label: 'Shock 2', desc: 'Alternate ripple pattern' },
  { value: 'press', label: 'Press', desc: 'Light individual key on press' },
];

const CH57X1_COLORS: {
  value: Ch57x1LedColor;
  label: string;
  swatch: string;
  ring: string;
}[] = [
  { value: 'white', label: 'White', swatch: 'bg-zinc-100', ring: 'ring-zinc-200' },
  { value: 'red', label: 'Red', swatch: 'bg-red-500', ring: 'ring-red-400' },
  { value: 'orange', label: 'Orange', swatch: 'bg-orange-500', ring: 'ring-orange-400' },
  { value: 'yellow', label: 'Yellow', swatch: 'bg-yellow-400', ring: 'ring-yellow-300' },
  { value: 'green', label: 'Green', swatch: 'bg-emerald-500', ring: 'ring-emerald-400' },
  { value: 'cyan', label: 'Cyan', swatch: 'bg-cyan-400', ring: 'ring-cyan-300' },
  { value: 'blue', label: 'Blue', swatch: 'bg-blue-500', ring: 'ring-blue-400' },
  { value: 'purple', label: 'Purple', swatch: 'bg-purple-500', ring: 'ring-purple-400' },
];

export default function LedPanel({
  led,
  dialect,
  activeLayer,
  isConnected,
  isFlashing,
  onChange,
  onApply,
}: LedPanelProps) {
  const caps = DIALECT_CAPS[dialect];

  const handleCh57x1Effect = (effect: Ch57x1LedEffect) => {
    const nextColor: Ch57x1LedColor =
      effect !== 'backlight' && effect !== 'off' && led.ch57x1Color === 'white'
        ? 'cyan'
        : led.ch57x1Color;
    onChange({ ...led, ch57x1Effect: effect, ch57x1Color: nextColor });
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              RGB &amp; Backlight
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Protocol:{' '}
              <span className="font-mono text-zinc-300">{caps.label}</span>
              {dialect === 'ch57x-1' && (
                <span className="text-zinc-500"> · Layer {activeLayer + 1}</span>
              )}
            </p>
          </div>
          {caps.supportsLed ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
              Supported
            </span>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-800 text-zinc-400 border border-zinc-700/60">
              Unavailable
            </span>
          )}
        </div>

        {/* ch57x-2 */}
        {dialect === 'ch57x-2' && (
          <>
            <div className="space-y-2.5">
              <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                Lighting Mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                {CH57X2_MODES.map((m) => {
                  const selected = led.ch57x2Mode === m.value;
                  return (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => onChange({ ...led, ch57x2Mode: m.value })}
                      className={`group flex items-start gap-2.5 p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-amber-500/12 border-amber-500/50 text-amber-200 shadow-sm shadow-amber-500/5'
                          : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800/60'
                      }`}
                    >
                      <div
                        className={`mt-0.5 w-6 h-6 rounded-md flex items-center justify-center shrink-0 font-mono text-xs font-semibold ${
                          selected
                            ? 'bg-amber-500 text-zinc-950'
                            : 'bg-zinc-800 text-zinc-400 group-hover:text-zinc-200'
                        }`}
                      >
                        {m.value === 0 ? (
                          <PowerOff className="w-3.5 h-3.5" />
                        ) : (
                          m.value
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium leading-tight">
                          {m.label}
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate mt-0.5">
                          {m.hint}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-zinc-500 flex items-start gap-1.5 leading-relaxed">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-zinc-500" />
                Exact animation per mode number depends on your macropad&apos;s
                firmware revision. Some boards only expose modes 0–2.
              </p>
            </div>

            <div className="space-y-2 pt-1 border-t border-zinc-800/70">
              <div className="flex items-center justify-between pt-3">
                <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Packet Framing
                </label>
                <span className="text-[10px] font-mono text-zinc-500">
                  1189:8890
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-zinc-950/80 border border-zinc-800/80">
                {CH57X2_VARIANTS.map((v) => {
                  const selected = led.ch57x2Variant === v.value;
                  return (
                    <button
                      key={v.value}
                      type="button"
                      onClick={() =>
                        onChange({ ...led, ch57x2Variant: v.value })
                      }
                      title={v.desc}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-zinc-800 text-amber-300 shadow-sm'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                If your LEDs don&apos;t respond with{' '}
                <span className="text-zinc-400">Standard k8890</span>, try
                switching to{' '}
                <span className="text-zinc-400">VMacropad</span> framing.
              </p>
            </div>
          </>
        )}

        {/* ch57x-1 */}
        {dialect === 'ch57x-1' && (
          <>
            <div className="space-y-2">
              <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                Effect
              </label>
              <div className="space-y-1.5">
                {CH57X1_EFFECTS.map((eff) => {
                  const selected = led.ch57x1Effect === eff.value;
                  return (
                    <button
                      key={eff.value}
                      type="button"
                      onClick={() => handleCh57x1Effect(eff.value)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-amber-500/12 border-amber-500/50 text-amber-200'
                          : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {eff.value === 'off' ? (
                          <PowerOff className="w-3.5 h-3.5 text-zinc-400" />
                        ) : (
                          <Sun
                            className={`w-3.5 h-3.5 ${
                              selected ? 'text-amber-400' : 'text-zinc-500'
                            }`}
                          />
                        )}
                        <div>
                          <div className="text-xs font-medium">{eff.label}</div>
                          <div className="text-[10px] text-zinc-500">
                            {eff.desc}
                          </div>
                        </div>
                      </div>
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {led.ch57x1Effect !== 'off' && (
              <div className="space-y-2.5 pt-3 border-t border-zinc-800/70">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                    Color
                  </label>
                  <span className="text-[11px] capitalize text-zinc-300 font-medium">
                    {led.ch57x1Color}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {CH57X1_COLORS.map((c) => {
                    const isColorDisabled =
                      c.value === 'white' && led.ch57x1Effect !== 'backlight';
                    const selected = led.ch57x1Color === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        disabled={isColorDisabled}
                        onClick={() =>
                          onChange({ ...led, ch57x1Color: c.value })
                        }
                        title={
                          isColorDisabled
                            ? 'White is only supported in Backlight mode on ch57x-1'
                            : c.label
                        }
                        className={`flex flex-col items-center gap-1.5 py-2 px-1 rounded-lg border transition-all ${
                          isColorDisabled
                            ? 'opacity-30 cursor-not-allowed border-zinc-800/60 bg-zinc-900/30'
                            : selected
                              ? 'border-amber-500/60 bg-amber-500/10 cursor-pointer'
                              : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700 cursor-pointer'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full ${c.swatch} ${
                            selected
                              ? `ring-2 ring-offset-2 ring-offset-zinc-900 ${c.ring}`
                              : ''
                          }`}
                        />
                        <span className="text-[10px] text-zinc-400">
                          {c.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {led.ch57x1Effect !== 'backlight' && (
                  <p className="text-[11px] text-zinc-500">
                    On <span className="font-mono">ch57x-1</span>, white is only
                    supported in static Backlight mode.
                  </p>
                )}
              </div>
            )}
          </>
        )}

        {/* Unsupported dialects (ch57x-3, lctech) */}
        {!caps.supportsLed && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-zinc-200 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 text-zinc-400 shrink-0" />
              LED control not supported
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Lighting commands are not documented or supported for the{' '}
              <span className="font-mono text-zinc-200">{dialect}</span>{' '}
              dialect. Some boards using this controller either omit RGB LEDs or
              use an undocumented vendor report.
            </p>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              You can still configure and flash all key, media, mouse, and knob
              bindings from the Key Binding tab.
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="shrink-0 p-4 border-t border-zinc-800/80 bg-zinc-900/80 space-y-2">
        <button
          type="button"
          onClick={onApply}
          disabled={!isConnected || isFlashing || !caps.supportsLed}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 active:bg-amber-500 text-zinc-950 transition-colors shadow-sm shadow-amber-500/15 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
        >
          {isFlashing ? (
            <Loader2 key="spin" className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Zap key="zap" className="w-3.5 h-3.5" />
          )}
          <span key={isFlashing ? 'applying' : 'idle'}>
            {isFlashing ? 'Applying…' : 'Apply Lighting'}
          </span>
        </button>
        {!isConnected && caps.supportsLed && (
          <p className="text-[11px] text-center text-zinc-500">
            Connect your pad to apply lighting changes.
          </p>
        )}
      </div>
    </div>
  );
}
