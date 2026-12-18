export type Dialect = 'ch57x-2' | 'ch57x-1' | 'ch57x-3' | 'lctech';

export type Orientation = 'normal' | 'cw' | 'ccw' | '180';

export type KnobAction = 'ccw' | 'press' | 'cw';

export type ControlTarget =
  | { kind: 'button'; index: number }
  | { kind: 'knob'; index: number; action: KnobAction };

/** Standard USB HID modifier bitmask (byte 0 of boot keyboard report). */
export const MOD = {
  CTRL: 0x01,
  SHIFT: 0x02,
  ALT: 0x04,
  WIN: 0x08,
  RCTRL: 0x10,
  RSHIFT: 0x20,
  RALT: 0x40,
  RWIN: 0x80,
} as const;

export const MOUSE_BTN = {
  LEFT: 0x01,
  RIGHT: 0x02,
  MIDDLE: 0x04,
} as const;

export interface KeyChord {
  /** Bitmask from MOD.* */
  modifiers: number;
  /** USB HID Keyboard/Keypad usage ID (0x04 = A, 0 = modifier-only). */
  code: number;
}

export type MouseActionKind = 'click' | 'wheel' | 'move' | 'drag';

export type MacroAction =
  | { type: 'none' }
  | { type: 'keyboard'; chords: KeyChord[]; delay?: number }
  | { type: 'media'; code: number }
  | {
      type: 'mouse';
      action: MouseActionKind;
      /** Bitmask from MOUSE_BTN.* */
      buttons?: number;
      /** Signed -127..127 */
      dx?: number;
      /** Signed -127..127 */
      dy?: number;
      /** Signed -127..127 */
      wheel?: number;
      /** 0, MOD.CTRL (1), MOD.SHIFT (2), or MOD.ALT (4) */
      modifier?: number;
    };

export interface KnobBindings {
  ccw: MacroAction;
  press: MacroAction;
  cw: MacroAction;
}

export interface LayerConfig {
  name: string;
  buttons: MacroAction[];
  knobs: KnobBindings[];
}

export type Ch57x2LedVariant = 'k8890' | 'vmacropad';

export type Ch57x1LedEffect = 'off' | 'backlight' | 'shock' | 'shock2' | 'press';

export type Ch57x1LedColor =
  | 'white'
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'cyan'
  | 'blue'
  | 'purple';

export interface LedConfig {
  /** Used for ch57x-2 (1189:8890) */
  ch57x2Mode: number;
  ch57x2Variant: Ch57x2LedVariant;
  /** Used for ch57x-1 (per-layer or global) */
  ch57x1Effect: Ch57x1LedEffect;
  ch57x1Color: Ch57x1LedColor;
}

export interface LayoutPreset {
  id: string;
  name: string;
  shortName: string;
  rows: number;
  cols: number;
  knobs: number;
  knobPosition: 'top' | 'right' | 'left' | 'bottom';
  description: string;
}

export interface Profile {
  id: string;
  name: string;
  layoutId: string;
  orientation: Orientation;
  dialect: Dialect;
  layers: LayerConfig[];
  led: LedConfig;
  updatedAt: number;
}

export interface DialectCapabilities {
  id: Dialect;
  label: string;
  subtitle: string;
  maxButtons: number;
  maxKnobs: number;
  maxChords: number;
  supportsDelay: boolean;
  maxDelayMs: number;
  supportsDrag: boolean;
  supportsReadProbe: boolean;
  supportsLed: boolean;
  supportsLiveLayerSelect: boolean;
  reportLength: number;
  usesReportId3Prefix: boolean;
  notes: string;
}

export interface HidFraming {
  reportId: number;
  length: number;
  prefix: number | null;
  reason: string;
  hasOutputReports: boolean;
}

export interface ConnectedDeviceInfo {
  vendorId: number;
  productId: number;
  productName: string;
  detectedDialect: Dialect;
  framing: HidFraming;
  reportSummary: string[];
  hasVendorPage: boolean;
  probedLayout?: { keys: number; knobs: number };
}

export interface HidLogEntry {
  id: number;
  ts: string;
  dir: 'tx' | 'rx' | 'info' | 'warn' | 'err';
  text: string;
  hex?: string;
}

export function targetKey(layer: number, target: ControlTarget): string {
  if (target.kind === 'button') return `${layer}:b:${target.index}`;
  return `${layer}:k:${target.index}:${target.action}`;
}

export function parseTargetKey(key: string): { layer: number; target: ControlTarget } {
  const parts = key.split(':');
  const layer = Number(parts[0]);
  if (parts[1] === 'b') {
    return { layer, target: { kind: 'button', index: Number(parts[2]) } };
  }
  return {
    layer,
    target: { kind: 'knob', index: Number(parts[2]), action: parts[3] as KnobAction },
  };
}

export function isSameTarget(a: ControlTarget | null, b: ControlTarget | null): boolean {
  if (!a || !b) return false;
  if (a.kind !== b.kind || a.index !== b.index) return false;
  if (a.kind === 'knob' && b.kind === 'knob') return a.action === b.action;
  return true;
}

export interface FlashedSlotRecord {
  action: MacroAction;
  flashedAt: number;
  profileName?: string;
}

export interface FlashedSnapshot {
  deviceKey: string;
  updatedAt: number;
  slots: Record<string, FlashedSlotRecord>;
}

export function actionsEqual(a: MacroAction | undefined, b: MacroAction | undefined): boolean {
  if (!a || !b) return (!a || a.type === 'none') && (!b || b.type === 'none');
  if (a.type !== b.type) return false;
  switch (a.type) {
    case 'none':
      return true;
    case 'media':
      return b.type === 'media' && a.code === b.code;
    case 'keyboard':
      if (b.type !== 'keyboard') return false;
      if ((a.delay ?? 0) !== (b.delay ?? 0)) return false;
      if (a.chords.length !== b.chords.length) return false;
      return a.chords.every(
        (c, i) => c.modifiers === b.chords[i].modifiers && c.code === b.chords[i].code,
      );
    case 'mouse':
      if (b.type !== 'mouse') return false;
      return (
        a.action === b.action &&
        (a.buttons ?? 0) === (b.buttons ?? 0) &&
        (a.dx ?? 0) === (b.dx ?? 0) &&
        (a.dy ?? 0) === (b.dy ?? 0) &&
        (a.wheel ?? 0) === (b.wheel ?? 0) &&
        (a.modifier ?? 0) === (b.modifier ?? 0)
      );
  }
}

export function hexId(n: number): string {
  return n.toString(16).toUpperCase().padStart(4, '0');
}
