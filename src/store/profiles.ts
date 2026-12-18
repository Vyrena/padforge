import type {
  Ch57x1LedColor,
  Ch57x1LedEffect,
  Ch57x2LedVariant,
  Dialect,
  FlashedSnapshot,
  KeyChord,
  KnobBindings,
  LayerConfig,
  LedConfig,
  MacroAction,
  MouseActionKind,
  Orientation,
  Profile,
} from '../types/macropad';
import { MOD, MOUSE_BTN } from '../types/macropad';
import { formatMacroYaml } from '../protocol/keycodes';
import { DEFAULT_LAYOUT_ID, getLayoutPreset } from '../protocol/layouts';

const STORAGE_KEY = 'padforge_profiles_v1';
const LAYER_COUNT = 3;

const VALID_DIALECTS: ReadonlySet<Dialect> = new Set([
  'ch57x-2',
  'ch57x-1',
  'ch57x-3',
  'lctech',
]);

const VALID_ORIENTATIONS: ReadonlySet<Orientation> = new Set([
  'normal',
  'cw',
  'ccw',
  '180',
]);

const VALID_MOUSE_ACTIONS: ReadonlySet<MouseActionKind> = new Set([
  'click',
  'wheel',
  'move',
  'drag',
]);

const VALID_LED_EFFECTS: ReadonlySet<Ch57x1LedEffect> = new Set([
  'off',
  'backlight',
  'shock',
  'shock2',
  'press',
]);

const VALID_LED_COLORS: ReadonlySet<Ch57x1LedColor> = new Set([
  'white',
  'red',
  'orange',
  'yellow',
  'green',
  'cyan',
  'blue',
  'purple',
]);

const VALID_LED_VARIANTS: ReadonlySet<Ch57x2LedVariant> = new Set([
  'k8890',
  'vmacropad',
]);

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function defaultLedConfig(overrides?: Partial<LedConfig>): LedConfig {
  return {
    ch57x2Mode: 1,
    ch57x2Variant: 'k8890',
    ch57x1Effect: 'backlight',
    ch57x1Color: 'orange',
    ...overrides,
  };
}

export function emptyAction(): MacroAction {
  return { type: 'none' };
}

export function emptyKnob(): KnobBindings {
  return {
    ccw: { type: 'none' },
    press: { type: 'none' },
    cw: { type: 'none' },
  };
}

function cloneAction(action: MacroAction): MacroAction {
  if (action.type === 'keyboard') {
    return {
      type: 'keyboard',
      chords: action.chords.map((c) => ({ modifiers: c.modifiers, code: c.code })),
      ...(action.delay !== undefined ? { delay: action.delay } : {}),
    };
  }
  if (action.type === 'media') {
    return { type: 'media', code: action.code };
  }
  if (action.type === 'mouse') {
    return { ...action };
  }
  return { type: 'none' };
}

function cloneKnob(knob: KnobBindings): KnobBindings {
  return {
    ccw: cloneAction(knob.ccw),
    press: cloneAction(knob.press),
    cw: cloneAction(knob.cw),
  };
}

export function createEmptyLayer(
  name: string,
  buttons: number,
  knobs: number
): LayerConfig {
  const safeButtons = Math.max(0, Math.floor(buttons));
  const safeKnobs = Math.max(0, Math.floor(knobs));
  return {
    name,
    buttons: Array.from({ length: safeButtons }, () => emptyAction()),
    knobs: Array.from({ length: safeKnobs }, () => emptyKnob()),
  };
}

export function resizeProfileToLayout(profile: Profile, layoutId: string): Profile {
  const preset = getLayoutPreset(layoutId);
  const totalButtons = preset.rows * preset.cols;
  const totalKnobs = preset.knobs;

  const sourceLayers =
    profile.layers.length > 0
      ? profile.layers
      : Array.from({ length: LAYER_COUNT }, (_, i) =>
          createEmptyLayer(`Layer ${i + 1}`, totalButtons, totalKnobs)
        );

  const layers: LayerConfig[] = sourceLayers.map((layer, idx) => {
    const buttons: MacroAction[] = Array.from({ length: totalButtons }, (_, i) =>
      i < layer.buttons.length ? cloneAction(layer.buttons[i]) : emptyAction()
    );
    const knobs: KnobBindings[] = Array.from({ length: totalKnobs }, (_, i) =>
      i < layer.knobs.length ? cloneKnob(layer.knobs[i]) : emptyKnob()
    );
    return {
      name: layer.name || `Layer ${idx + 1}`,
      buttons,
      knobs,
    };
  });

  return {
    ...profile,
    layoutId: preset.id,
    layers,
    led: { ...profile.led },
    updatedAt: Date.now(),
  };
}

export function createStarterProfiles(): Profile[] {
  const now = Date.now();
  const layoutId = '3x1-1k';
  const dialect: Dialect = 'ch57x-2';

  const blankProfile: Profile = {
    id: 'starter-default',
    name: 'Default (Blank)',
    layoutId,
    orientation: 'normal',
    dialect,
    layers: [
      createEmptyLayer('Layer 1', 3, 1),
      createEmptyLayer('Layer 2', 3, 1),
      createEmptyLayer('Layer 3', 3, 1),
    ],
    led: defaultLedConfig({ ch57x2Mode: 0, ch57x1Effect: 'off' }),
    updatedAt: now - 3000,
  };

  const mediaProfile: Profile = {
    id: 'starter-media',
    name: 'Media & Desk',
    layoutId,
    orientation: 'normal',
    dialect,
    layers: [
      {
        name: 'Media',
        buttons: [
          { type: 'media', code: 0xb6 }, // Previous Track
          { type: 'media', code: 0xcd }, // Play/Pause
          { type: 'media', code: 0xb5 }, // Next Track
        ],
        knobs: [
          {
            ccw: { type: 'media', code: 0xea }, // Volume Down
            press: { type: 'media', code: 0xe2 }, // Mute
            cw: { type: 'media', code: 0xe9 }, // Volume Up
          },
        ],
      },
      {
        name: 'Edit & Zoom',
        buttons: [
          { type: 'keyboard', chords: [{ modifiers: MOD.CTRL, code: 0x06 }] }, // Ctrl+C
          { type: 'keyboard', chords: [{ modifiers: MOD.CTRL, code: 0x19 }] }, // Ctrl+V
          { type: 'keyboard', chords: [{ modifiers: MOD.CTRL, code: 0x1d }] }, // Ctrl+Z
        ],
        knobs: [
          {
            ccw: { type: 'mouse', action: 'wheel', wheel: -1, modifier: MOD.CTRL },
            press: { type: 'mouse', action: 'click', buttons: MOUSE_BTN.LEFT },
            cw: { type: 'mouse', action: 'wheel', wheel: 1, modifier: MOD.CTRL },
          },
        ],
      },
      createEmptyLayer('Layer 3', 3, 1),
    ],
    led: defaultLedConfig({ ch57x2Mode: 1, ch57x1Color: 'orange' }),
    updatedAt: now - 2000,
  };

  const codingProfile: Profile = {
    id: 'starter-coding',
    name: 'Coding & Dev',
    layoutId,
    orientation: 'normal',
    dialect,
    layers: [
      {
        name: 'IDE',
        buttons: [
          {
            type: 'keyboard',
            chords: [{ modifiers: MOD.CTRL | MOD.SHIFT, code: 0x13 }], // Ctrl+Shift+P
          },
          {
            type: 'keyboard',
            chords: [{ modifiers: MOD.CTRL, code: 0x35 }], // Ctrl+`
          },
          {
            type: 'keyboard',
            chords: [{ modifiers: 0, code: 0x3e }], // F5
          },
        ],
        knobs: [
          {
            ccw: { type: 'mouse', action: 'wheel', wheel: -2 },
            press: { type: 'media', code: 0xe2 }, // Mute
            cw: { type: 'mouse', action: 'wheel', wheel: 2 },
          },
        ],
      },
      createEmptyLayer('Layer 2', 3, 1),
      createEmptyLayer('Layer 3', 3, 1),
    ],
    led: defaultLedConfig({ ch57x2Mode: 2, ch57x1Color: 'cyan' }),
    updatedAt: now - 1000,
  };

  return [blankProfile, mediaProfile, codingProfile];
}

function clampInt(value: unknown, min: number, max: number, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(value)));
}

function sanitizeAction(raw: unknown): MacroAction {
  if (!raw || typeof raw !== 'object') return emptyAction();
  const obj = raw as Record<string, unknown>;

  if (obj.type === 'keyboard') {
    const rawChords = Array.isArray(obj.chords) ? obj.chords : [];
    const chords: KeyChord[] = [];
    for (const c of rawChords) {
      if (c && typeof c === 'object') {
        const co = c as Record<string, unknown>;
        chords.push({
          modifiers: clampInt(co.modifiers, 0, 0xff, 0),
          code: clampInt(co.code, 0, 0xff, 0),
        });
      }
    }
    if (chords.length === 0) return emptyAction();
    const delay =
      typeof obj.delay === 'number' && Number.isFinite(obj.delay) && obj.delay >= 0
        ? Math.trunc(obj.delay)
        : undefined;
    return delay !== undefined
      ? { type: 'keyboard', chords, delay }
      : { type: 'keyboard', chords };
  }

  if (obj.type === 'media') {
    return {
      type: 'media',
      code: clampInt(obj.code, 0, 0xffff, 0),
    };
  }

  if (obj.type === 'mouse') {
    const action = obj.action as MouseActionKind;
    if (!VALID_MOUSE_ACTIONS.has(action)) return emptyAction();
    return {
      type: 'mouse',
      action,
      ...(obj.buttons !== undefined
        ? { buttons: clampInt(obj.buttons, 0, 0x07, 0) }
        : {}),
      ...(obj.dx !== undefined ? { dx: clampInt(obj.dx, -127, 127, 0) } : {}),
      ...(obj.dy !== undefined ? { dy: clampInt(obj.dy, -127, 127, 0) } : {}),
      ...(obj.wheel !== undefined ? { wheel: clampInt(obj.wheel, -127, 127, 0) } : {}),
      ...(obj.modifier !== undefined
        ? { modifier: clampInt(obj.modifier, 0, 0xff, 0) }
        : {}),
    };
  }

  return emptyAction();
}

function sanitizeKnob(raw: unknown): KnobBindings {
  if (!raw || typeof raw !== 'object') return emptyKnob();
  const obj = raw as Record<string, unknown>;
  return {
    ccw: sanitizeAction(obj.ccw),
    press: sanitizeAction(obj.press),
    cw: sanitizeAction(obj.cw),
  };
}

function sanitizeLed(raw: unknown): LedConfig {
  const base = defaultLedConfig();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  return {
    ch57x2Mode: clampInt(obj.ch57x2Mode, 0, 15, base.ch57x2Mode),
    ch57x2Variant: VALID_LED_VARIANTS.has(obj.ch57x2Variant as Ch57x2LedVariant)
      ? (obj.ch57x2Variant as Ch57x2LedVariant)
      : base.ch57x2Variant,
    ch57x1Effect: VALID_LED_EFFECTS.has(obj.ch57x1Effect as Ch57x1LedEffect)
      ? (obj.ch57x1Effect as Ch57x1LedEffect)
      : base.ch57x1Effect,
    ch57x1Color: VALID_LED_COLORS.has(obj.ch57x1Color as Ch57x1LedColor)
      ? (obj.ch57x1Color as Ch57x1LedColor)
      : base.ch57x1Color,
  };
}

function sanitizeProfile(raw: unknown, forceNewId: boolean): Profile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.name !== 'string' || !obj.name.trim()) return null;
  if (!Array.isArray(obj.layers) || obj.layers.length === 0) return null;

  const layoutId =
    typeof obj.layoutId === 'string' && obj.layoutId.trim()
      ? obj.layoutId
      : DEFAULT_LAYOUT_ID;
  const preset = getLayoutPreset(layoutId);

  const dialect: Dialect = VALID_DIALECTS.has(obj.dialect as Dialect)
    ? (obj.dialect as Dialect)
    : 'ch57x-2';

  const orientation: Orientation = VALID_ORIENTATIONS.has(obj.orientation as Orientation)
    ? (obj.orientation as Orientation)
    : 'normal';

  const layers: LayerConfig[] = obj.layers.slice(0, 8).map((rawLayer, idx) => {
    const lo = rawLayer && typeof rawLayer === 'object'
      ? (rawLayer as Record<string, unknown>)
      : {};
    const name =
      typeof lo.name === 'string' && lo.name.trim()
        ? lo.name.trim()
        : `Layer ${idx + 1}`;
    const buttons = Array.isArray(lo.buttons)
      ? lo.buttons.map(sanitizeAction)
      : [];
    const knobs = Array.isArray(lo.knobs) ? lo.knobs.map(sanitizeKnob) : [];
    return { name, buttons, knobs };
  });

  while (layers.length < LAYER_COUNT) {
    layers.push(
      createEmptyLayer(
        `Layer ${layers.length + 1}`,
        preset.rows * preset.cols,
        preset.knobs
      )
    );
  }

  const id =
    !forceNewId && typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim()
      : generateId();

  const updatedAt =
    !forceNewId && typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : Date.now();

  const resized = resizeProfileToLayout(
    {
      id,
      name: obj.name.trim(),
      layoutId: preset.id,
      orientation,
      dialect,
      layers,
      led: sanitizeLed(obj.led),
      updatedAt,
    },
    preset.id
  );

  return { ...resized, updatedAt };
}

export function loadProfiles(): { profiles: Profile[]; activeId: string } {
  const fallback = (): { profiles: Profile[]; activeId: string } => {
    const starters = createStarterProfiles();
    return { profiles: starters, activeId: starters[0].id };
  };

  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return fallback();
    const record = parsed as Record<string, unknown>;
    if (!Array.isArray(record.profiles)) return fallback();

    const profiles = record.profiles
      .map((item) => sanitizeProfile(item, false))
      .filter((p): p is Profile => p !== null);

    if (profiles.length === 0) return fallback();

    const requestedActive = typeof record.activeId === 'string' ? record.activeId : '';
    const activeId = profiles.some((p) => p.id === requestedActive)
      ? requestedActive
      : profiles[0].id;

    return { profiles, activeId };
  } catch {
    return fallback();
  }
}

export function saveProfiles(profiles: Profile[], activeId: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, activeId, profiles })
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function createNewProfile(
  name: string,
  layoutId: string,
  dialect: Dialect
): Profile {
  const preset = getLayoutPreset(layoutId);
  const totalButtons = preset.rows * preset.cols;
  const safeName = name.trim() || 'Untitled Profile';
  return {
    id: generateId(),
    name: safeName,
    layoutId: preset.id,
    orientation: 'normal',
    dialect: VALID_DIALECTS.has(dialect) ? dialect : 'ch57x-2',
    layers: Array.from({ length: LAYER_COUNT }, (_, i) =>
      createEmptyLayer(`Layer ${i + 1}`, totalButtons, preset.knobs)
    ),
    led: defaultLedConfig(),
    updatedAt: Date.now(),
  };
}

export function duplicateProfile(profile: Profile): Profile {
  return {
    ...profile,
    id: generateId(),
    name: `${profile.name} (Copy)`,
    layers: profile.layers.map((layer) => ({
      name: layer.name,
      buttons: layer.buttons.map(cloneAction),
      knobs: layer.knobs.map(cloneKnob),
    })),
    led: { ...profile.led },
    updatedAt: Date.now(),
  };
}

/**
 * Populates a profile with non-conflicting macro host keys suitable for
 * AutoHotkey, OBS, Discord, PowerToys, Streamer.bot, etc.
 * Avoids F12 (browser DevTools) and Ctrl+Alt+Shift+Win (Windows Office shortcut).
 */
export function fillNonConflictingMacroKeys(
  profile: Profile,
  knobMode: 'media' | 'macro' = 'media',
): Profile {
  const preset = getLayoutPreset(profile.layoutId);
  const totalButtons = preset.rows * preset.cols;
  const totalKnobs = preset.knobs;

  const F13 = 0x68; // F13..F24 = 0x68..0x73 (12 keys)
  const F1 = 0x3a;  // F1..F11  = 0x3A..0x44 (skip F12 = 0x45)

  const buttonForLayer = (layerIdx: number, btnIdx: number): MacroAction => {
    const layerMods = [0, MOD.CTRL | MOD.ALT, MOD.CTRL | MOD.SHIFT | MOD.ALT][layerIdx] ?? 0;
    if (btnIdx < 12) {
      return { type: 'keyboard', chords: [{ modifiers: layerMods, code: F13 + btnIdx }] };
    }
    // Overflow buttons 12..15 use Ctrl+Alt+Shift+F1..F4 (or Shift+F1..F4 on layer 3)
    const overflowIdx = btnIdx - 12;
    const mod = layerIdx === 2 ? MOD.SHIFT | MOD.ALT : MOD.CTRL | MOD.SHIFT | MOD.ALT;
    return { type: 'keyboard', chords: [{ modifiers: mod, code: F1 + (overflowIdx % 11) }] };
  };

  const knobForLayer = (layerIdx: number, knobIdx: number): KnobBindings => {
    if (knobMode === 'media') {
      if (knobIdx === 0) {
        return {
          ccw: { type: 'media', code: 0xea },
          press: { type: 'media', code: 0xe2 },
          cw: { type: 'media', code: 0xe9 },
        };
      }
      if (knobIdx === 1) {
        return {
          ccw: { type: 'media', code: 0xb6 },
          press: { type: 'media', code: 0xcd },
          cw: { type: 'media', code: 0xb5 },
        };
      }
      return {
        ccw: { type: 'media', code: 0x70 },
        press: { type: 'media', code: 0x19e },
        cw: { type: 'media', code: 0x6f },
      };
    }
    const knobMods = [MOD.SHIFT, MOD.ALT | MOD.SHIFT, MOD.CTRL | MOD.SHIFT][layerIdx] ?? MOD.SHIFT;
    const base = F13 + (knobIdx * 3) % 12;
    return {
      ccw: { type: 'keyboard', chords: [{ modifiers: knobMods, code: base }] },
      press: { type: 'keyboard', chords: [{ modifiers: knobMods, code: F13 + ((knobIdx * 3 + 1) % 12) }] },
      cw: { type: 'keyboard', chords: [{ modifiers: knobMods, code: F13 + ((knobIdx * 3 + 2) % 12) }] },
    };
  };

  const layerNames = ['Macro (F13–F24)', 'Macro (Ctrl+Alt)', 'Macro (Ctrl+Shift+Alt)'];
  const layers: LayerConfig[] = Array.from({ length: LAYER_COUNT }, (_, lIdx) => ({
    name: layerNames[lIdx] ?? `Layer ${lIdx + 1}`,
    buttons: Array.from({ length: totalButtons }, (_, bIdx) => buttonForLayer(lIdx, bIdx)),
    knobs: Array.from({ length: totalKnobs }, (_, kIdx) => knobForLayer(lIdx, kIdx)),
  }));

  return {
    ...profile,
    layers,
    updatedAt: Date.now(),
  };
}

export function exportProfileJson(profile: Profile, snapshot?: FlashedSnapshot | null): string {
  if (snapshot && Object.keys(snapshot.slots).length > 0) {
    return JSON.stringify({ version: 1, profile, lastFlashed: snapshot }, null, 2);
  }
  return JSON.stringify(profile, null, 2);
}

export function importProfileJson(raw: string): Profile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Invalid JSON file. Could not parse profile data.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid profile JSON: expected an object.');
  }

  const record = parsed as Record<string, unknown>;
  const candidate =
    record.profile && typeof record.profile === 'object' ? record.profile : record;

  const clean = sanitizeProfile(candidate, true);
  if (!clean) {
    throw new Error(
      'Invalid profile structure: missing required "name" or "layers" fields.'
    );
  }
  return clean;
}

function yamlScalar(value: string | null): string {
  if (value === null) return 'null';
  if (
    value === '' ||
    /^(true|false|yes|no|null|~)$/i.test(value) ||
    /[:#\[\]{},&*!|>'"%@`\s-]/.test(value)
  ) {
    return `'${value.replace(/'/g, "''")}'`;
  }
  return value;
}

function mapOrientationToYaml(orientation: Orientation): string {
  switch (orientation) {
    case 'cw':
      return 'clockwise';
    case 'ccw':
      return 'counterclockwise';
    case '180':
      return 'upsidedown';
    case 'normal':
    default:
      return 'normal';
  }
}

export function exportProfileYaml(profile: Profile): string {
  const preset = getLayoutPreset(profile.layoutId);
  const lines: string[] = [
    `# PadForge profile export (ch57x-keyboard-tool format)`,
    `# Name: ${profile.name}`,
    `# Dialect: ${profile.dialect} | Layout: ${preset.name}`,
    `orientation: ${mapOrientationToYaml(profile.orientation)}`,
    `rows: ${preset.rows}`,
    `columns: ${preset.cols}`,
    `knobs: ${preset.knobs}`,
    `layers:`,
  ];

  profile.layers.forEach((layer, layerIdx) => {
    lines.push(`  # Layer ${layerIdx + 1}: ${layer.name}`);
    lines.push(`  - buttons:`);
    for (let r = 0; r < preset.rows; r++) {
      const rowEntries: string[] = [];
      for (let c = 0; c < preset.cols; c++) {
        const idx = r * preset.cols + c;
        const action = layer.buttons[idx] ?? emptyAction();
        rowEntries.push(yamlScalar(formatMacroYaml(action)));
      }
      lines.push(`      - [${rowEntries.join(', ')}]`);
    }

    if (preset.knobs > 0) {
      lines.push(`    knobs:`);
      for (let k = 0; k < preset.knobs; k++) {
        const knob = layer.knobs[k] ?? emptyKnob();
        const ccw = formatMacroYaml(knob.ccw);
        const press = formatMacroYaml(knob.press);
        const cw = formatMacroYaml(knob.cw);
        lines.push(`      - ccw: ${yamlScalar(ccw)}`);
        lines.push(`        press: ${yamlScalar(press)}`);
        lines.push(`        cw: ${yamlScalar(cw)}`);
      }
    }
  });

  return `${lines.join('\n')}\n`;
}
