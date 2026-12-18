import { describe, expect, it } from 'vitest';
import { MOD, MOUSE_BTN } from '../types/macropad';
import type { LedConfig } from '../types/macropad';
import {
  assertSafePayload,
  detectDialect,
  encodeBind,
  encodeLed,
  encodeSelectLayer,
} from './encoders';

const head = (pkt: Uint8Array, n: number): number[] => Array.from(pkt.slice(0, n));

const baseLed: LedConfig = {
  ch57x2Mode: 2,
  ch57x2Variant: 'k8890',
  ch57x1Effect: 'backlight',
  ch57x1Color: 'cyan',
};

describe('ch57x-2 (1189:8890) encoder', () => {
  it('encodes Ctrl+A on button 0 layer 0', () => {
    const pkts = encodeBind('ch57x-2', 0, { kind: 'button', index: 0 }, {
      type: 'keyboard',
      chords: [{ modifiers: MOD.CTRL, code: 0x04 }],
    });
    expect(pkts).toHaveLength(4);
    expect(pkts[0]).toHaveLength(64);
    expect(head(pkts[0], 4)).toEqual([0xfe, 0x01, 0x01, 0x01]);
    expect(head(pkts[1], 6)).toEqual([0x01, 0x11, 0x01, 0x00, 0x00, 0x00]);
    expect(head(pkts[2], 6)).toEqual([0x01, 0x11, 0x01, 0x01, MOD.CTRL, 0x04]);
    expect(head(pkts[3], 2)).toEqual([0xaa, 0xaa]);
  });

  it('encodes VolumeUp media key', () => {
    const pkts = encodeBind('ch57x-2', 0, { kind: 'button', index: 1 }, {
      type: 'media',
      code: 0x00e9,
    });
    expect(pkts).toHaveLength(3);
    expect(head(pkts[1], 4)).toEqual([0x02, 0x12, 0xe9, 0x00]);
  });

  it('encodes LeftClick mouse action', () => {
    const pkts = encodeBind('ch57x-2', 0, { kind: 'button', index: 0 }, {
      type: 'mouse',
      action: 'click',
      buttons: MOUSE_BTN.LEFT,
      modifier: MOD.SHIFT,
    });
    expect(head(pkts[1], 7)).toEqual([0x01, 0x13, MOUSE_BTN.LEFT, 0, 0, 0, MOD.SHIFT]);
  });

  it('encodes MouseMove(10, -5)', () => {
    const pkts = encodeBind('ch57x-2', 0, { kind: 'button', index: 0 }, {
      type: 'mouse',
      action: 'move',
      dx: 10,
      dy: -5,
    });
    expect(head(pkts[1], 7)).toEqual([0x01, 0x13, 0, 10, 0xfb, 0, 0]);
  });

  it('encodes MouseWheel(3)', () => {
    const pkts = encodeBind('ch57x-2', 0, { kind: 'button', index: 0 }, {
      type: 'mouse',
      action: 'wheel',
      wheel: 3,
      modifier: MOD.CTRL,
    });
    expect(head(pkts[1], 7)).toEqual([0x01, 0x13, 0, 0, 0, 3, MOD.CTRL]);
  });

  it('encodes MouseDrag(Left, 5, 10)', () => {
    const pkts = encodeBind('ch57x-2', 0, { kind: 'button', index: 0 }, {
      type: 'mouse',
      action: 'drag',
      buttons: MOUSE_BTN.LEFT,
      dx: 5,
      dy: 10,
    });
    expect(head(pkts[1], 7)).toEqual([0x01, 0x13, MOUSE_BTN.LEFT, 5, 10, 0, 0]);
  });

  it('maps Knob 0 CCW/Press/CW to slots 13, 14, 15', () => {
    const ccw = encodeBind('ch57x-2', 0, { kind: 'knob', index: 0, action: 'ccw' }, { type: 'none' });
    const press = encodeBind('ch57x-2', 0, { kind: 'knob', index: 0, action: 'press' }, { type: 'none' });
    const cw = encodeBind('ch57x-2', 0, { kind: 'knob', index: 0, action: 'cw' }, { type: 'none' });
    expect(ccw[1][0]).toBe(13);
    expect(press[1][0]).toBe(14);
    expect(cw[1][0]).toBe(15);
  });

  it('sets high nibble 0x20 for layer 1 (Layer 2)', () => {
    const pkts = encodeBind('ch57x-2', 1, { kind: 'button', index: 0 }, {
      type: 'media',
      code: 0xcd,
    });
    expect(head(pkts[0], 4)).toEqual([0xfe, 0x02, 0x01, 0x01]);
    expect(pkts[1][1]).toBe(0x22);
    expect(head(encodeSelectLayer('ch57x-2', 1)[0], 2)).toEqual([0xa1, 0x02]);
  });

  it('rejects more than 5 chords and rejects non-zero delay', () => {
    const sixChords = Array.from({ length: 6 }, () => ({ modifiers: 0, code: 0x04 }));
    expect(() =>
      encodeBind('ch57x-2', 0, { kind: 'button', index: 0 }, { type: 'keyboard', chords: sixChords })
    ).toThrow();
    expect(() =>
      encodeBind('ch57x-2', 0, { kind: 'button', index: 0 }, {
        type: 'keyboard',
        chords: [{ modifiers: 0, code: 0x04 }],
        delay: 50,
      })
    ).toThrow();
  });

  it('encodes k8890 and vmacropad LED variants', () => {
    const k8890 = encodeLed('ch57x-2', 0, { ...baseLed, ch57x2Variant: 'k8890', ch57x2Mode: 3 });
    expect(k8890.map((p) => head(p, 3))).toEqual([
      [0xa1, 0x01, 0x00],
      [0xb0, 0x18, 0x03],
      [0xaa, 0xa1, 0x00],
    ]);

    const vmp = encodeLed('ch57x-2', 0, { ...baseLed, ch57x2Variant: 'vmacropad', ch57x2Mode: 4 });
    expect(vmp.map((p) => head(p, 3))).toEqual([
      [0xb0, 0x08, 0x04],
      [0xaa, 0xaa, 0x00],
    ]);
  });
});

describe('ch57x-1 (k884x) encoder', () => {
  it('encodes Ctrl+A with finish packets', () => {
    const pkts = encodeBind('ch57x-1', 0, { kind: 'button', index: 0 }, {
      type: 'keyboard',
      chords: [{ modifiers: MOD.CTRL, code: 0x04 }],
    });
    expect(pkts).toHaveLength(4);
    expect(head(pkts[0], 12)).toEqual([0xfe, 1, 1, 1, 0, 0, 0, 0, 0, 1, MOD.CTRL, 0x04]);
    expect(head(pkts[1], 2)).toEqual([0xaa, 0xaa]);
    expect(head(pkts[2], 3)).toEqual([0xfd, 0xfe, 0xff]);
    expect(head(pkts[3], 2)).toEqual([0xaa, 0xaa]);
  });

  it('encodes VolumeUp media key', () => {
    const pkts = encodeBind('ch57x-1', 0, { kind: 'button', index: 0 }, {
      type: 'media',
      code: 0x00e9,
    });
    expect(head(pkts[0], 12)).toEqual([0xfe, 1, 1, 2, 0, 0, 0, 0, 0, 0, 0xe9, 0x00]);
  });

  it('encodes LeftClick, MouseMove(10, -5), MouseWheel(3), MouseDrag(Left, 5, 10)', () => {
    const click = encodeBind('ch57x-1', 0, { kind: 'button', index: 0 }, {
      type: 'mouse',
      action: 'click',
      buttons: MOUSE_BTN.LEFT,
      modifier: MOD.ALT,
    });
    expect(head(click[0], 12)).toEqual([0xfe, 1, 1, 3, 0, 0, 0, 0, 0, 0x01, MOD.ALT, MOUSE_BTN.LEFT]);

    const move = encodeBind('ch57x-1', 0, { kind: 'button', index: 0 }, {
      type: 'mouse',
      action: 'move',
      dx: 10,
      dy: -5,
    });
    expect(head(move[0], 14)).toEqual([0xfe, 1, 1, 3, 0, 0, 0, 0, 0, 0x05, 0, 0, 10, 0xfb]);

    const wheel = encodeBind('ch57x-1', 0, { kind: 'button', index: 0 }, {
      type: 'mouse',
      action: 'wheel',
      wheel: 3,
      modifier: MOD.CTRL,
    });
    expect(head(wheel[0], 15)).toEqual([0xfe, 1, 1, 3, 0, 0, 0, 0, 0, 0x03, MOD.CTRL, 0, 0, 0, 3]);

    const drag = encodeBind('ch57x-1', 0, { kind: 'button', index: 0 }, {
      type: 'mouse',
      action: 'drag',
      buttons: MOUSE_BTN.LEFT,
      dx: 5,
      dy: 10,
    });
    expect(head(drag[0], 14)).toEqual([0xfe, 1, 1, 3, 0, 0, 0, 0, 0, 0x05, 0, MOUSE_BTN.LEFT, 5, 10]);
  });

  it('encodes 1000ms macro delay packet', () => {
    const pkts = encodeBind('ch57x-1', 0, { kind: 'button', index: 0 }, {
      type: 'keyboard',
      chords: [{ modifiers: 0, code: 0x04 }],
      delay: 1000,
    });
    expect(pkts).toHaveLength(5);
    expect(head(pkts[1], 6)).toEqual([0xfe, 1, 1, 0x05, 0xe8, 0x03]);
  });

  it('maps 4th knob press to slot 14 on 12-button 4-knob layouts', () => {
    const pkts = encodeBind(
      'ch57x-1',
      0,
      { kind: 'knob', index: 3, action: 'press' },
      { type: 'none' },
      { buttons: 12, knobs: 4 }
    );
    expect(pkts[0][1]).toBe(14);
  });

  it('encodes LED backlight cyan (0x51), off (0x00), and white (0x05)', () => {
    const cyan = encodeLed('ch57x-1', 0, { ...baseLed, ch57x1Effect: 'backlight', ch57x1Color: 'cyan' });
    expect(head(cyan[0], 12)).toEqual([0xfe, 0xb0, 1, 0x08, 0, 0, 0, 0, 0, 0x01, 0x00, 0x51]);
    expect(head(cyan[1], 3)).toEqual([0xfd, 0xfe, 0xff]);

    const off = encodeLed('ch57x-1', 0, { ...baseLed, ch57x1Effect: 'off', ch57x1Color: 'red' });
    expect(off[0][11]).toBe(0x00);

    const white = encodeLed('ch57x-1', 0, { ...baseLed, ch57x1Effect: 'backlight', ch57x1Color: 'white' });
    expect(white[0][11]).toBe(0x05);
  });
});

describe('lctech encoder', () => {
  it('encodes Ctrl+C as 12-byte payload', () => {
    const pkts = encodeBind('lctech', 0, { kind: 'button', index: 0 }, {
      type: 'keyboard',
      chords: [{ modifiers: MOD.CTRL, code: 0x06 }],
    });
    expect(pkts).toHaveLength(1);
    expect(Array.from(pkts[0])).toEqual([0x01, 1, 1, 0, MOD.CTRL, 0, 0x06, 0, 0, 0, 0, 0]);
  });

  it('maps Knob 0 CCW to slot 101', () => {
    const pkts = encodeBind('lctech', 0, { kind: 'knob', index: 0, action: 'ccw' }, {
      type: 'none',
    });
    expect(pkts[0][2]).toBe(101);
  });
});

describe('safety & dialect detection', () => {
  it('rejects 0xEF bootloader and LCTECH factory reset packets', () => {
    expect(() => assertSafePayload(new Uint8Array([0xef, 0x00]))).toThrow();
    const reset = new Uint8Array(12);
    reset[0] = 0x06;
    expect(() => assertSafePayload(reset)).toThrow();

    const nonReset = new Uint8Array(12);
    nonReset[0] = 0x06;
    nonReset[1] = 0x01;
    expect(() => assertSafePayload(nonReset)).not.toThrow();
  });

  it('detects dialect from VID/PID and product name', () => {
    expect(detectDialect(0x1189, 0x8890)).toBe('ch57x-2');
    expect(detectDialect(0x1189, 0x8890, 'LCKEY Mini Pad')).toBe('lctech');
    expect(detectDialect(0x1189, 0x8842)).toBe('ch57x-1');
  });
});
