import { MOD, MOUSE_BTN } from '../types/macropad';
import type { ControlTarget, KeyChord, MacroAction } from '../types/macropad';

export interface HidKeyDef {
  code: number;
  label: string;
  shortLabel: string;
  category:
    | 'letters'
    | 'numbers'
    | 'function'
    | 'navigation'
    | 'editing'
    | 'punctuation'
    | 'numpad'
    | 'system';
  domCodes: string[];
  yamlName: string;
}

const LETTERS: HidKeyDef[] = Array.from({ length: 26 }, (_, i) => {
  const ch = String.fromCharCode(65 + i);
  return {
    code: 0x04 + i,
    label: ch,
    shortLabel: ch,
    category: 'letters',
    domCodes: [`Key${ch}`],
    yamlName: ch.toLowerCase(),
  };
});

const NUMBERS: HidKeyDef[] = [
  ...Array.from({ length: 9 }, (_, i) => {
    const d = String(i + 1);
    return {
      code: 0x1e + i,
      label: d,
      shortLabel: d,
      category: 'numbers' as const,
      domCodes: [`Digit${d}`],
      yamlName: d,
    };
  }),
  {
    code: 0x27,
    label: '0',
    shortLabel: '0',
    category: 'numbers',
    domCodes: ['Digit0'],
    yamlName: '0',
  },
];

const FUNCTION_F1_F12: HidKeyDef[] = Array.from({ length: 12 }, (_, i) => {
  const n = i + 1;
  return {
    code: 0x3a + i,
    label: `F${n}`,
    shortLabel: `F${n}`,
    category: 'function',
    domCodes: [`F${n}`],
    yamlName: `f${n}`,
  };
});

const FUNCTION_F13_F24: HidKeyDef[] = Array.from({ length: 12 }, (_, i) => {
  const n = i + 13;
  return {
    code: 0x68 + i,
    label: `F${n}`,
    shortLabel: `F${n}`,
    category: 'function',
    domCodes: [`F${n}`],
    yamlName: `f${n}`,
  };
});

export const HID_KEYS: HidKeyDef[] = [
  ...LETTERS,
  ...NUMBERS,
  // Editing & whitespace
  { code: 0x28, label: 'Enter', shortLabel: 'Ent', category: 'editing', domCodes: ['Enter'], yamlName: 'enter' },
  { code: 0x29, label: 'Escape', shortLabel: 'Esc', category: 'system', domCodes: ['Escape'], yamlName: 'esc' },
  { code: 0x2a, label: 'Backspace', shortLabel: 'Bksp', category: 'editing', domCodes: ['Backspace'], yamlName: 'backspace' },
  { code: 0x2b, label: 'Tab', shortLabel: 'Tab', category: 'editing', domCodes: ['Tab'], yamlName: 'tab' },
  { code: 0x2c, label: 'Space', shortLabel: 'Spc', category: 'editing', domCodes: ['Space'], yamlName: 'space' },
  // Punctuation
  { code: 0x2d, label: 'Minus (-)', shortLabel: '-', category: 'punctuation', domCodes: ['Minus'], yamlName: '-' },
  { code: 0x2e, label: 'Equal (=)', shortLabel: '=', category: 'punctuation', domCodes: ['Equal'], yamlName: '=' },
  { code: 0x2f, label: 'Left Bracket ([)', shortLabel: '[', category: 'punctuation', domCodes: ['BracketLeft'], yamlName: '[' },
  { code: 0x30, label: 'Right Bracket (])', shortLabel: ']', category: 'punctuation', domCodes: ['BracketRight'], yamlName: ']' },
  { code: 0x31, label: 'Backslash (\\)', shortLabel: '\\', category: 'punctuation', domCodes: ['Backslash'], yamlName: '\\' },
  { code: 0x33, label: 'Semicolon (;)', shortLabel: ';', category: 'punctuation', domCodes: ['Semicolon'], yamlName: ';' },
  { code: 0x34, label: "Quote (')", shortLabel: "'", category: 'punctuation', domCodes: ['Quote'], yamlName: "'" },
  { code: 0x35, label: 'Grave (`)', shortLabel: '`', category: 'punctuation', domCodes: ['Backquote'], yamlName: '`' },
  { code: 0x36, label: 'Comma (,)', shortLabel: ',', category: 'punctuation', domCodes: ['Comma'], yamlName: 'comma' },
  { code: 0x37, label: 'Dot (.)', shortLabel: '.', category: 'punctuation', domCodes: ['Period'], yamlName: '.' },
  { code: 0x38, label: 'Slash (/)', shortLabel: '/', category: 'punctuation', domCodes: ['Slash'], yamlName: '/' },
  { code: 0x39, label: 'Caps Lock', shortLabel: 'Caps', category: 'system', domCodes: ['CapsLock'], yamlName: 'capslock' },
  ...FUNCTION_F1_F12,
  // System & navigation
  { code: 0x46, label: 'Print Screen', shortLabel: 'PrtSc', category: 'system', domCodes: ['PrintScreen'], yamlName: 'printscreen' },
  { code: 0x47, label: 'Scroll Lock', shortLabel: 'ScrLk', category: 'system', domCodes: ['ScrollLock'], yamlName: 'scrolllock' },
  { code: 0x48, label: 'Pause', shortLabel: 'Pause', category: 'system', domCodes: ['Pause'], yamlName: 'pause' },
  { code: 0x49, label: 'Insert', shortLabel: 'Ins', category: 'editing', domCodes: ['Insert'], yamlName: 'insert' },
  { code: 0x4a, label: 'Home', shortLabel: 'Home', category: 'navigation', domCodes: ['Home'], yamlName: 'home' },
  { code: 0x4b, label: 'Page Up', shortLabel: 'PgUp', category: 'navigation', domCodes: ['PageUp'], yamlName: 'pageup' },
  { code: 0x4c, label: 'Delete', shortLabel: 'Del', category: 'editing', domCodes: ['Delete'], yamlName: 'delete' },
  { code: 0x4d, label: 'End', shortLabel: 'End', category: 'navigation', domCodes: ['End'], yamlName: 'end' },
  { code: 0x4e, label: 'Page Down', shortLabel: 'PgDn', category: 'navigation', domCodes: ['PageDown'], yamlName: 'pagedown' },
  { code: 0x4f, label: 'Right Arrow', shortLabel: '→', category: 'navigation', domCodes: ['ArrowRight'], yamlName: 'right' },
  { code: 0x50, label: 'Left Arrow', shortLabel: '←', category: 'navigation', domCodes: ['ArrowLeft'], yamlName: 'left' },
  { code: 0x51, label: 'Down Arrow', shortLabel: '↓', category: 'navigation', domCodes: ['ArrowDown'], yamlName: 'down' },
  { code: 0x52, label: 'Up Arrow', shortLabel: '↑', category: 'navigation', domCodes: ['ArrowUp'], yamlName: 'up' },
  // Numpad
  { code: 0x53, label: 'Num Lock', shortLabel: 'Num', category: 'numpad', domCodes: ['NumLock'], yamlName: 'numlock' },
  { code: 0x54, label: 'Numpad /', shortLabel: 'N/', category: 'numpad', domCodes: ['NumpadDivide'], yamlName: 'kp/' },
  { code: 0x55, label: 'Numpad *', shortLabel: 'N*', category: 'numpad', domCodes: ['NumpadMultiply'], yamlName: 'kp*' },
  { code: 0x56, label: 'Numpad -', shortLabel: 'N-', category: 'numpad', domCodes: ['NumpadSubtract'], yamlName: 'kp-' },
  { code: 0x57, label: 'Numpad +', shortLabel: 'N+', category: 'numpad', domCodes: ['NumpadAdd'], yamlName: 'kp+' },
  { code: 0x58, label: 'Numpad Enter', shortLabel: 'NEnt', category: 'numpad', domCodes: ['NumpadEnter'], yamlName: 'kpenter' },
  { code: 0x59, label: 'Numpad 1', shortLabel: 'N1', category: 'numpad', domCodes: ['Numpad1'], yamlName: 'kp1' },
  { code: 0x5a, label: 'Numpad 2', shortLabel: 'N2', category: 'numpad', domCodes: ['Numpad2'], yamlName: 'kp2' },
  { code: 0x5b, label: 'Numpad 3', shortLabel: 'N3', category: 'numpad', domCodes: ['Numpad3'], yamlName: 'kp3' },
  { code: 0x5c, label: 'Numpad 4', shortLabel: 'N4', category: 'numpad', domCodes: ['Numpad4'], yamlName: 'kp4' },
  { code: 0x5d, label: 'Numpad 5', shortLabel: 'N5', category: 'numpad', domCodes: ['Numpad5'], yamlName: 'kp5' },
  { code: 0x5e, label: 'Numpad 6', shortLabel: 'N6', category: 'numpad', domCodes: ['Numpad6'], yamlName: 'kp6' },
  { code: 0x5f, label: 'Numpad 7', shortLabel: 'N7', category: 'numpad', domCodes: ['Numpad7'], yamlName: 'kp7' },
  { code: 0x60, label: 'Numpad 8', shortLabel: 'N8', category: 'numpad', domCodes: ['Numpad8'], yamlName: 'kp8' },
  { code: 0x61, label: 'Numpad 9', shortLabel: 'N9', category: 'numpad', domCodes: ['Numpad9'], yamlName: 'kp9' },
  { code: 0x62, label: 'Numpad 0', shortLabel: 'N0', category: 'numpad', domCodes: ['Numpad0'], yamlName: 'kp0' },
  { code: 0x63, label: 'Numpad .', shortLabel: 'N.', category: 'numpad', domCodes: ['NumpadDecimal'], yamlName: 'kp.' },
  // Application & extended function
  { code: 0x65, label: 'Application', shortLabel: 'Menu', category: 'system', domCodes: ['ContextMenu'], yamlName: 'menu' },
  ...FUNCTION_F13_F24,
];

const DOM_TO_HID = new Map<string, number>();
const HID_BY_CODE = new Map<number, HidKeyDef>();

for (const def of HID_KEYS) {
  HID_BY_CODE.set(def.code, def);
  for (const domCode of def.domCodes) {
    DOM_TO_HID.set(domCode, def.code);
  }
}

const MODIFIER_DOM_CODES = new Set([
  'ControlLeft',
  'ControlRight',
  'ShiftLeft',
  'ShiftRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
]);

export function domCodeToHid(domCode: string): number | null {
  return DOM_TO_HID.get(domCode) ?? null;
}

export function domEventToModifiers(
  e: KeyboardEvent | { ctrlKey: boolean; shiftKey: boolean; altKey: boolean; metaKey: boolean }
): number {
  let mask = 0;
  if (e.ctrlKey) mask |= MOD.CTRL;
  if (e.shiftKey) mask |= MOD.SHIFT;
  if (e.altKey) mask |= MOD.ALT;
  if (e.metaKey) mask |= MOD.WIN;
  return mask;
}

export function isModifierDomCode(domCode: string): boolean {
  return MODIFIER_DOM_CODES.has(domCode);
}

export function hidCodeToDef(code: number): HidKeyDef | undefined {
  return HID_BY_CODE.get(code);
}

export interface MediaKeyDef {
  code: number;
  label: string;
  shortLabel: string;
  icon: string;
  yamlName: string;
  lctechBit?: number;
}

export const MEDIA_KEYS: MediaKeyDef[] = [
  { code: 0xcd, label: 'Play / Pause', shortLabel: 'Play', icon: 'Play', yamlName: 'play', lctechBit: 3 },
  { code: 0xb5, label: 'Next Track', shortLabel: 'Next', icon: 'SkipForward', yamlName: 'next', lctechBit: 1 },
  { code: 0xb6, label: 'Previous Track', shortLabel: 'Prev', icon: 'SkipBack', yamlName: 'prev', lctechBit: 0 },
  { code: 0xb7, label: 'Stop', shortLabel: 'Stop', icon: 'Square', yamlName: 'stop' },
  { code: 0xe2, label: 'Mute', shortLabel: 'Mute', icon: 'VolumeX', yamlName: 'mute', lctechBit: 4 },
  { code: 0xe9, label: 'Volume Up', shortLabel: 'Vol+', icon: 'Volume2', yamlName: 'volumeup', lctechBit: 7 },
  { code: 0xea, label: 'Volume Down', shortLabel: 'Vol-', icon: 'Volume1', yamlName: 'volumedown', lctechBit: 8 },
  { code: 0x6f, label: 'Brightness Up', shortLabel: 'Bri+', icon: 'Sun', yamlName: 'brightnessup' },
  { code: 0x70, label: 'Brightness Down', shortLabel: 'Bri-', icon: 'SunDim', yamlName: 'brightnessdown' },
  { code: 0x192, label: 'Calculator', shortLabel: 'Calc', icon: 'Calculator', yamlName: 'calc', lctechBit: 15 },
  { code: 0x19e, label: 'Screen Lock', shortLabel: 'Lock', icon: 'Lock', yamlName: 'lock' },
  { code: 0x223, label: 'Browser Home', shortLabel: 'Home', icon: 'Home', yamlName: 'www', lctechBit: 18 },
  { code: 0x224, label: 'Browser Back', shortLabel: 'Back', icon: 'ArrowLeft', yamlName: 'back' },
  { code: 0x225, label: 'Browser Forward', shortLabel: 'Fwd', icon: 'ArrowRight', yamlName: 'forward' },
  { code: 0x182, label: 'Favorites', shortLabel: 'Fav', icon: 'Star', yamlName: 'favorites' },
];

const MEDIA_BY_CODE = new Map<number, MediaKeyDef>(MEDIA_KEYS.map((m) => [m.code, m]));

export function mediaCodeToDef(code: number): MediaKeyDef | undefined {
  return MEDIA_BY_CODE.get(code);
}

export function formatModifiers(mask: number): string[] {
  const parts: string[] = [];
  if (mask & MOD.CTRL) parts.push('Ctrl');
  if (mask & MOD.SHIFT) parts.push('Shift');
  if (mask & MOD.ALT) parts.push('Alt');
  if (mask & MOD.WIN) parts.push('Win');
  if (mask & MOD.RCTRL) parts.push('RCtrl');
  if (mask & MOD.RSHIFT) parts.push('RShift');
  if (mask & MOD.RALT) parts.push('RAlt');
  if (mask & MOD.RWIN) parts.push('RWin');
  return parts;
}

function formatModifiersYaml(mask: number): string[] {
  const parts: string[] = [];
  if (mask & MOD.CTRL) parts.push('ctrl');
  if (mask & MOD.SHIFT) parts.push('shift');
  if (mask & MOD.ALT) parts.push('alt');
  if (mask & MOD.WIN) parts.push('win');
  if (mask & MOD.RCTRL) parts.push('rctrl');
  if (mask & MOD.RSHIFT) parts.push('rshift');
  if (mask & MOD.RALT) parts.push('ralt');
  if (mask & MOD.RWIN) parts.push('rwin');
  return parts;
}

export function formatChord(chord: KeyChord): string {
  const mods = formatModifiers(chord.modifiers);
  if (chord.code === 0) {
    return mods.length > 0 ? mods.join('+') : 'None';
  }
  const def = hidCodeToDef(chord.code);
  const key = def ? def.shortLabel : `0x${chord.code.toString(16).toUpperCase().padStart(2, '0')}`;
  return mods.length > 0 ? `${mods.join('+')}+${key}` : key;
}

function formatMouseButtons(buttons: number, compact: boolean): string {
  const list: string[] = [];
  if (buttons & MOUSE_BTN.LEFT) list.push(compact ? 'L' : 'Left');
  if (buttons & MOUSE_BTN.RIGHT) list.push(compact ? 'R' : 'Right');
  if (buttons & MOUSE_BTN.MIDDLE) list.push(compact ? 'M' : 'Middle');
  return list.length > 0 ? list.join('+') : compact ? 'No' : 'None';
}

export function formatMacro(action: MacroAction, compact = false): string {
  switch (action.type) {
    case 'none':
      return compact ? '—' : 'Unassigned';
    case 'keyboard': {
      if (action.chords.length === 0) return compact ? '—' : 'Unassigned';
      if (compact && action.chords.length > 2) {
        return `${formatChord(action.chords[0])} +${action.chords.length - 1}`;
      }
      const sep = compact ? ',' : ', ';
      const base = action.chords.map(formatChord).join(sep);
      return !compact && action.delay && action.delay > 0 ? `${base} (${action.delay}ms)` : base;
    }
    case 'media': {
      const def = mediaCodeToDef(action.code);
      if (!def) return `Media 0x${action.code.toString(16).toUpperCase()}`;
      return compact ? def.shortLabel : def.label;
    }
    case 'mouse': {
      const mods = formatModifiers(action.modifier ?? 0);
      const prefix = mods.length > 0 ? `${mods.join('+')}+` : '';
      switch (action.action) {
        case 'click': {
          const btn = formatMouseButtons(action.buttons ?? MOUSE_BTN.LEFT, true);
          return `${prefix}${btn}-Click`;
        }
        case 'wheel': {
          const w = action.wheel ?? 0;
          const sign = w > 0 ? '+' : '';
          return `${prefix}${compact ? 'Whl' : 'Wheel'} ${sign}${w}`;
        }
        case 'move': {
          const dx = action.dx ?? 0;
          const dy = action.dy ?? 0;
          return `${prefix}Move ${dx},${dy}`;
        }
        case 'drag': {
          const btn = formatMouseButtons(action.buttons ?? MOUSE_BTN.LEFT, true);
          const dx = action.dx ?? 0;
          const dy = action.dy ?? 0;
          return `${prefix}${btn}-Drag ${dx},${dy}`;
        }
      }
    }
  }
}

export function formatMacroYaml(action: MacroAction): string | null {
  switch (action.type) {
    case 'none':
      return null;
    case 'keyboard': {
      if (action.chords.length === 0) return null;
      const parts = action.chords.map((chord) => {
        const mods = formatModifiersYaml(chord.modifiers);
        if (chord.code === 0) return mods.join('-');
        const def = hidCodeToDef(chord.code);
        const key = def ? def.yamlName : `0x${chord.code.toString(16)}`;
        return mods.length > 0 ? `${mods.join('-')}-${key}` : key;
      });
      const prefix = action.delay && action.delay > 0 ? `{delay(${action.delay})}` : '';
      return `${prefix}${parts.join(',')}`;
    }
    case 'media': {
      const def = mediaCodeToDef(action.code);
      return def ? def.yamlName : `media(0x${action.code.toString(16)})`;
    }
    case 'mouse': {
      const mods = formatModifiersYaml(action.modifier ?? 0);
      const prefix = mods.length > 0 ? `${mods.join('-')}-` : '';
      switch (action.action) {
        case 'click': {
          const btns = action.buttons ?? MOUSE_BTN.LEFT;
          if (btns === MOUSE_BTN.LEFT) return `${prefix}click(left)`;
          if (btns === MOUSE_BTN.RIGHT) return `${prefix}click(right)`;
          if (btns === MOUSE_BTN.MIDDLE) return `${prefix}click(middle)`;
          return `${prefix}click(${btns})`;
        }
        case 'wheel':
          return `${prefix}wheel(${action.wheel ?? 0})`;
        case 'move':
          return `${prefix}move(${action.dx ?? 0},${action.dy ?? 0})`;
        case 'drag': {
          const btns = action.buttons ?? MOUSE_BTN.LEFT;
          const btnName =
            btns === MOUSE_BTN.LEFT
              ? 'left'
              : btns === MOUSE_BTN.RIGHT
                ? 'right'
                : btns === MOUSE_BTN.MIDDLE
                  ? 'middle'
                  : String(btns);
          return `${prefix}drag(${btnName},${action.dx ?? 0},${action.dy ?? 0})`;
        }
      }
    }
  }
}

export function formatTargetLabel(target: ControlTarget): string {
  if (target.kind === 'button') {
    return `Key ${target.index + 1}`;
  }
  const glyph = target.action === 'ccw' ? '↺' : target.action === 'press' ? '⏺' : '↻';
  return `Knob ${target.index + 1} ${glyph}`;
}
