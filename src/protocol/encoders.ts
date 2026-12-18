import { mediaCodeToDef } from './keycodes';
import type {
  Ch57x1LedColor,
  ControlTarget,
  Dialect,
  DialectCapabilities,
  HidFraming,
  KnobAction,
  LedConfig,
  MacroAction,
} from '../types/macropad';

export const DIALECT_CAPS: Record<Dialect, DialectCapabilities> = {
  'ch57x-2': {
    id: 'ch57x-2',
    label: 'CH57x v2 (k8890)',
    subtitle: 'VID:PID 1189:8890',
    maxButtons: 12,
    maxKnobs: 3,
    maxChords: 5,
    supportsDelay: false,
    maxDelayMs: 0,
    supportsDrag: true,
    supportsReadProbe: false,
    supportsLed: true,
    supportsLiveLayerSelect: true,
    reportLength: 64,
    usesReportId3Prefix: true,
    notes: 'Most common mini macropad firmware. Write-only; supports up to 5-chord macros and live layer switching.',
  },
  'ch57x-1': {
    id: 'ch57x-1',
    label: 'CH57x v1 (k884x)',
    subtitle: '1189:8840/8842/8850 · 514C:8851',
    maxButtons: 15,
    maxKnobs: 3,
    maxChords: 18,
    supportsDelay: true,
    maxDelayMs: 6000,
    supportsDrag: true,
    supportsReadProbe: true,
    supportsLed: true,
    supportsLiveLayerSelect: false,
    reportLength: 64,
    usesReportId3Prefix: true,
    notes: 'Supports up to 18-chord sequences, per-key macro delays, RGB effects, and 12-key + 4-knob layouts.',
  },
  'ch57x-3': {
    id: 'ch57x-3',
    label: 'CH57x v3 (k8850)',
    subtitle: 'VID:PID 514C:8850',
    maxButtons: 16,
    maxKnobs: 3,
    maxChords: 18,
    supportsDelay: true,
    maxDelayMs: 6000,
    supportsDrag: true,
    supportsReadProbe: true,
    supportsLed: false,
    supportsLiveLayerSelect: false,
    reportLength: 64,
    usesReportId3Prefix: true,
    notes: 'Newer 0xFD-framed protocol used on 16-key pads. Some 514C:8850 units respond to 0xFB probes as v1.',
  },
  lctech: {
    id: 'lctech',
    label: 'LCTECH (LCKEY)',
    subtitle: '1189:8890 ("LCKEY")',
    maxButtons: 12,
    maxKnobs: 3,
    maxChords: 1,
    supportsDelay: false,
    maxDelayMs: 0,
    supportsDrag: false,
    supportsReadProbe: false,
    supportsLed: false,
    supportsLiveLayerSelect: false,
    reportLength: 12,
    usesReportId3Prefix: false,
    notes: 'Compact 12-byte report protocol identified by "LCKEY" in the USB product string. Single chord only.',
  },
};

export const DIALECT_LIST: DialectCapabilities[] = [
  DIALECT_CAPS['ch57x-2'],
  DIALECT_CAPS['ch57x-1'],
  DIALECT_CAPS['ch57x-3'],
  DIALECT_CAPS.lctech,
];

export function assertSafePayload(payload: Uint8Array): void {
  if (payload.length > 0 && payload[0] === 0xef) {
    throw new Error('Blocked unsafe bootloader command (0xEF).');
  }
  if (payload.length === 12 && payload[0] === 0x06) {
    let allZero = true;
    for (let i = 1; i < 12; i++) {
      if (payload[i] !== 0) {
        allZero = false;
        break;
      }
    }
    if (allZero) {
      throw new Error('Blocked unsafe LCTECH factory reset command (0x06).');
    }
  }
}

export function knobActionOffset(action: KnobAction): number {
  switch (action) {
    case 'ccw':
      return 0;
    case 'press':
      return 1;
    case 'cw':
      return 2;
  }
}

export function toHex(bytes: Uint8Array, maxBytes = 16): string {
  const limit = Math.min(bytes.length, maxBytes);
  const parts: string[] = [];
  for (let i = 0; i < limit; i++) {
    parts.push(bytes[i].toString(16).toUpperCase().padStart(2, '0'));
  }
  return bytes.length > maxBytes ? `${parts.join(' ')} …` : parts.join(' ');
}

function pkt64(bytes: number[]): Uint8Array {
  const out = new Uint8Array(64);
  for (let i = 0; i < bytes.length && i < 64; i++) {
    out[i] = bytes[i] & 0xff;
  }
  return out;
}

function pkt12(bytes: number[]): Uint8Array {
  const out = new Uint8Array(12);
  for (let i = 0; i < bytes.length && i < 12; i++) {
    out[i] = bytes[i] & 0xff;
  }
  return out;
}

function encodeCh57x1Body(
  headerByte: number,
  slot: number,
  layer: number,
  action: MacroAction
): Uint8Array[] {
  const packets: Uint8Array[] = [];
  const main = (kind: number, body: number[]): Uint8Array =>
    pkt64([headerByte, slot, layer + 1, kind, 0, 0, 0, 0, 0, ...body]);

  switch (action.type) {
    case 'none':
      packets.push(main(0x01, [0]));
      break;
    case 'keyboard': {
      if (action.chords.length > 18) {
        throw new Error(`Keyboard macro exceeds maximum of 18 chords (got ${action.chords.length}).`);
      }
      const delay = action.delay ?? 0;
      if (delay < 0 || delay > 6000) {
        throw new Error(`Macro delay must be between 0 and 6000 ms (got ${delay}).`);
      }
      const count =
        action.chords.length === 1 && action.chords[0].code === 0 ? 0 : action.chords.length;
      const body: number[] = [count];
      for (const chord of action.chords) {
        body.push(chord.modifiers & 0xff, chord.code & 0xff);
      }
      packets.push(main(0x01, body));
      if (delay > 0) {
        packets.push(pkt64([headerByte, slot, layer + 1, 0x05, delay & 0xff, (delay >> 8) & 0xff]));
      }
      break;
    }
    case 'media':
      packets.push(main(0x02, [0, action.code & 0xff, (action.code >> 8) & 0xff, 0, 0, 0, 0]));
      break;
    case 'mouse': {
      const mod = (action.modifier ?? 0) & 0xff;
      const buttons = (action.buttons ?? 0) & 0xff;
      const dx = (action.dx ?? 0) & 0xff;
      const dy = (action.dy ?? 0) & 0xff;
      const wheel = (action.wheel ?? 0) & 0xff;
      switch (action.action) {
        case 'click':
          packets.push(main(0x03, [0x01, mod, buttons]));
          break;
        case 'wheel':
          packets.push(main(0x03, [0x03, mod, 0, 0, 0, wheel]));
          break;
        case 'move':
          packets.push(main(0x03, [0x05, mod, 0, dx, dy]));
          break;
        case 'drag':
          packets.push(main(0x03, [0x05, mod, buttons, dx, dy]));
          break;
      }
      break;
    }
  }

  return packets;
}

export function encodeBind(
  dialect: Dialect,
  layer: number,
  target: ControlTarget,
  action: MacroAction,
  opts?: { buttons?: number; knobs?: number }
): Uint8Array[] {
  if (layer < 0 || layer > 14) {
    throw new Error(`Invalid layer index: ${layer}`);
  }

  switch (dialect) {
    case 'ch57x-2': {
      let slot: number;
      if (target.kind === 'button') {
        if (target.index < 0 || target.index > 11) {
          throw new Error(`ch57x-2 button index out of range (0..11): ${target.index}`);
        }
        slot = target.index + 1;
      } else {
        if (target.index < 0 || target.index > 2) {
          throw new Error(`ch57x-2 knob index out of range (0..2): ${target.index}`);
        }
        slot = 13 + 3 * target.index + knobActionOffset(target.action);
      }

      const layerHi = (layer + 1) << 4;
      const packets: Uint8Array[] = [pkt64([0xfe, layer + 1, 0x01, 0x01])];

      switch (action.type) {
        case 'none':
          packets.push(pkt64([slot, layerHi | 1, 0, 0, 0, 0]));
          break;
        case 'keyboard': {
          if (action.delay && action.delay > 0) {
            throw new Error('ch57x-2 does not support macro delays.');
          }
          if (action.chords.length > 5) {
            throw new Error(`ch57x-2 supports at most 5 chords (got ${action.chords.length}).`);
          }
          const len = action.chords.length;
          packets.push(pkt64([slot, layerHi | 1, len, 0, 0, 0]));
          for (let i = 0; i < len; i++) {
            const chord = action.chords[i];
            packets.push(
              pkt64([slot, layerHi | 1, len, i + 1, chord.modifiers & 0xff, chord.code & 0xff])
            );
          }
          break;
        }
        case 'media':
          packets.push(pkt64([slot, layerHi | 2, action.code & 0xff, (action.code >> 8) & 0xff]));
          break;
        case 'mouse': {
          const buttons = (action.buttons ?? 0) & 0xff;
          const dx = (action.dx ?? 0) & 0xff;
          const dy = (action.dy ?? 0) & 0xff;
          const wheel = (action.wheel ?? 0) & 0xff;
          const mod = (action.modifier ?? 0) & 0xff;
          switch (action.action) {
            case 'click':
              packets.push(pkt64([slot, layerHi | 3, buttons, 0, 0, 0, mod]));
              break;
            case 'move':
              packets.push(pkt64([slot, layerHi | 3, 0, dx, dy, 0, mod]));
              break;
            case 'drag':
              packets.push(pkt64([slot, layerHi | 3, buttons, dx, dy, 0, mod]));
              break;
            case 'wheel':
              packets.push(pkt64([slot, layerHi | 3, 0, 0, 0, wheel, mod]));
              break;
          }
          break;
        }
      }

      packets.push(pkt64([0xaa, 0xaa]));
      return packets;
    }

    case 'ch57x-1': {
      const fourKnobs = opts?.knobs === 4;
      let slot: number;
      if (target.kind === 'button') {
        const maxBtn = fourKnobs ? 11 : 14;
        if (target.index < 0 || target.index > maxBtn) {
          throw new Error(`ch57x-1 button index out of range (0..${maxBtn}): ${target.index}`);
        }
        slot = target.index + 1;
      } else if (fourKnobs && target.index === 3) {
        slot = 13 + knobActionOffset(target.action);
      } else if (target.index >= 0 && target.index <= 2) {
        slot = 16 + 3 * target.index + knobActionOffset(target.action);
      } else {
        throw new Error(`ch57x-1 knob index out of range: ${target.index}`);
      }

      const bodyPackets = encodeCh57x1Body(0xfe, slot, layer, action);
      return [...bodyPackets, pkt64([0xaa, 0xaa]), pkt64([0xfd, 0xfe, 0xff]), pkt64([0xaa, 0xaa])];
    }

    case 'ch57x-3': {
      let slot: number;
      if (target.kind === 'button') {
        if (target.index < 0 || target.index > 15) {
          throw new Error(`ch57x-3 button index out of range (0..15): ${target.index}`);
        }
        slot = target.index + 1;
      } else {
        if (target.index < 0 || target.index > 2) {
          throw new Error(`ch57x-3 knob index out of range (0..2): ${target.index}`);
        }
        slot = 17 + 3 * target.index + knobActionOffset(target.action);
      }

      const bodyPackets = encodeCh57x1Body(0xfd, slot, layer, action);
      return [...bodyPackets, pkt64([0xfd, 0xfe, 0xff])];
    }

    case 'lctech': {
      let slot: number;
      if (target.kind === 'button') {
        if (target.index < 0 || target.index > 11) {
          throw new Error(`lctech button index out of range (0..11): ${target.index}`);
        }
        slot = target.index + 1;
      } else {
        if (target.index < 0 || target.index > 2) {
          throw new Error(`lctech knob index out of range (0..2): ${target.index}`);
        }
        slot = 101 + 3 * target.index + knobActionOffset(target.action);
      }

      switch (action.type) {
        case 'none':
          return [pkt12([0x01, layer + 1, slot, 0, 0, 0, 0, 0, 0, 0, 0, 0])];
        case 'keyboard': {
          if (action.chords.length > 1) {
            throw new Error('LCTECH devices only support a single chord per binding.');
          }
          const chord = action.chords[0];
          const mod = chord ? chord.modifiers & 0xff : 0;
          const code = chord ? chord.code & 0xff : 0;
          return [pkt12([0x01, layer + 1, slot, 0, mod, 0, code, 0, 0, 0, 0, 0])];
        }
        case 'media': {
          const def = mediaCodeToDef(action.code);
          if (!def || def.lctechBit === undefined) {
            throw new Error(
              `Media key 0x${action.code.toString(16).toUpperCase()} is not supported on LCTECH devices.`
            );
          }
          const mask = (1 << def.lctechBit) >>> 0;
          return [
            pkt12([
              0x02,
              layer + 1,
              slot,
              0,
              mask & 0xff,
              (mask >>> 8) & 0xff,
              (mask >>> 16) & 0xff,
              (mask >>> 24) & 0xff,
              0,
              0,
              0,
              0,
            ]),
          ];
        }
        case 'mouse': {
          if (action.action === 'move' || action.action === 'drag') {
            throw new Error('LCTECH devices only support mouse click and wheel actions.');
          }
          const buttons = (action.buttons ?? 0) & 0xff;
          const wheel = (action.wheel ?? 0) & 0xff;
          return [pkt12([0x03, layer + 1, slot, 0, buttons, 0, 0, wheel, 0, 0, 0, 0])];
        }
      }
    }
  }
}

const CH57X1_COLOR_NIBBLE: Record<Ch57x1LedColor, number> = {
  white: 0,
  red: 1,
  orange: 2,
  yellow: 3,
  green: 4,
  cyan: 5,
  blue: 6,
  purple: 7,
};

export function encodeLed(dialect: Dialect, layer: number, led: LedConfig): Uint8Array[] {
  if (dialect === 'ch57x-2') {
    const mode = led.ch57x2Mode & 0xff;
    if (led.ch57x2Variant === 'vmacropad') {
      return [pkt64([0xb0, 0x08, mode]), pkt64([0xaa, 0xaa])];
    }
    return [pkt64([0xa1, 0x01]), pkt64([0xb0, 0x18, mode]), pkt64([0xaa, 0xa1])];
  }

  if (dialect === 'ch57x-1') {
    const c = CH57X1_COLOR_NIBBLE[led.ch57x1Color];
    let code: number;
    switch (led.ch57x1Effect) {
      case 'off':
        code = 0x00;
        break;
      case 'backlight':
        code = c === 0 ? 0x05 : (c << 4) | 1;
        break;
      case 'shock':
        code = (c << 4) | 2;
        break;
      case 'shock2':
        code = (c << 4) | 3;
        break;
      case 'press':
        code = (c << 4) | 4;
        break;
    }
    return [
      pkt64([0xfe, 0xb0, layer + 1, 0x08, 0, 0, 0, 0, 0, 0x01, 0x00, code]),
      pkt64([0xfd, 0xfe, 0xff]),
    ];
  }

  return [];
}

export function encodeSelectLayer(dialect: Dialect, layer: number): Uint8Array[] {
  if (dialect === 'ch57x-2') {
    return [pkt64([0xa1, layer + 1])];
  }
  return [];
}

export function encodeProbe(): Uint8Array {
  return pkt64([0xfb, 0xfb, 0xfb]);
}

export function detectDialect(vendorId: number, productId: number, productName?: string): Dialect {
  if (vendorId === 0x1189 && productId === 0x8890) {
    if ((productName ?? '').toUpperCase().includes('LCKEY')) {
      return 'lctech';
    }
    return 'ch57x-2';
  }
  if (
    (vendorId === 0x1189 && (productId === 0x8840 || productId === 0x8842 || productId === 0x8850)) ||
    (vendorId === 0x514c && productId === 0x8851)
  ) {
    return 'ch57x-1';
  }
  if (vendorId === 0x514c && productId === 0x8850) {
    return 'ch57x-3';
  }
  return 'ch57x-2';
}

function reportByteLength(report: HIDReportInfo): number {
  let bits = 0;
  for (const item of report.items ?? []) {
    bits += (item.reportSize ?? 0) * (item.reportCount ?? 0);
  }
  return Math.ceil(bits / 8);
}

export function computeFraming(device: Pick<HIDDevice, 'collections'>): {
  framing: HidFraming;
  reportSummary: string[];
  hasVendorPage: boolean;
} {
  const reportSummary: string[] = [];
  let hasVendorPage = false;

  const outputs: Array<{ reportId: number; bytes: number; isVendor: boolean }> = [];

  for (const col of device.collections ?? []) {
    const page = col.usagePage ?? 0;
    const usage = col.usage ?? 0;
    const isVendor = page >= 0xff00;
    if (isVendor) hasVendorPage = true;

    const pageHex = `0x${page.toString(16).toUpperCase().padStart(4, '0')}`;
    const usageHex = `0x${usage.toString(16).toUpperCase().padStart(4, '0')}`;

    const inDesc = (col.inputReports ?? []).map(
      (r) => `in#${r.reportId ?? 0}:${reportByteLength(r)}B`
    );
    const outDesc = (col.outputReports ?? []).map((r) => {
      const id = r.reportId ?? 0;
      const bytes = reportByteLength(r);
      outputs.push({ reportId: id, bytes, isVendor });
      return `out#${id}:${bytes}B`;
    });
    const featDesc = (col.featureReports ?? []).map(
      (r) => `feat#${r.reportId ?? 0}:${reportByteLength(r)}B`
    );

    const all = [...inDesc, ...outDesc, ...featDesc].join(', ') || 'no reports';
    reportSummary.push(`page=${pageHex} usage=${usageHex} (${all})`);
  }

  const vendorOutputs = outputs.filter((o) => o.isVendor);
  const candidates = vendorOutputs.length > 0 ? vendorOutputs : outputs;

  if (candidates.length === 0) {
    return {
      framing: {
        reportId: 0x03,
        length: 64,
        prefix: null,
        reason: 'No output reports declared; defaulting to report ID 3 (64 bytes).',
        hasOutputReports: false,
      },
      reportSummary,
      hasVendorPage,
    };
  }

  const id3 = candidates.find((o) => o.reportId === 0x03);
  if (id3) {
    const length = id3.bytes || 64;
    return {
      framing: {
        reportId: 0x03,
        length,
        prefix: null,
        reason: `Descriptor declares output report ID 3 (${length} bytes).`,
        hasOutputReports: true,
      },
      reportSummary,
      hasVendorPage,
    };
  }

  const id0 = candidates.find((o) => o.reportId === 0);
  if (id0) {
    if (id0.bytes === 65) {
      return {
        framing: {
          reportId: 0,
          length: 65,
          prefix: 0x03,
          reason: 'Unnumbered 65-byte output report; prepending 0x03 report prefix.',
          hasOutputReports: true,
        },
        reportSummary,
        hasVendorPage,
      };
    }
    const length = id0.bytes || 64;
    return {
      framing: {
        reportId: 0,
        length,
        prefix: null,
        reason: `Unnumbered ${length}-byte output report.`,
        hasOutputReports: true,
      },
      reportSummary,
      hasVendorPage,
    };
  }

  const first = candidates[0];
  const length = first.bytes || 64;
  return {
    framing: {
      reportId: first.reportId,
      length,
      prefix: null,
      reason: `Using declared output report ID ${first.reportId} (${length} bytes).`,
      hasOutputReports: true,
    },
    reportSummary,
    hasVendorPage,
  };
}

export function framePacket(
  payload: Uint8Array,
  framing: HidFraming,
  allowPrefix: boolean
): { reportId: number; data: Uint8Array } {
  const data = new Uint8Array(framing.length);
  if (allowPrefix && framing.prefix !== null) {
    data[0] = framing.prefix & 0xff;
    if (framing.length > 1) {
      data.set(payload.subarray(0, framing.length - 1), 1);
    }
  } else {
    data.set(payload.subarray(0, framing.length), 0);
  }
  return { reportId: framing.reportId, data };
}
