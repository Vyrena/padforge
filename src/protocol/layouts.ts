import type { LayoutPreset, Orientation } from '../types/macropad';

export const LAYOUT_PRESETS: LayoutPreset[] = [
  {
    id: '3x1-1k',
    name: '3-Key + 1 Knob',
    shortName: '3+1',
    rows: 1,
    cols: 3,
    knobs: 1,
    knobPosition: 'right',
    description: 'Classic 3-key mini macropad with a single rotary encoder on the right.',
  },
  {
    id: '4x1-0k',
    name: '4-Key Strip',
    shortName: '4',
    rows: 1,
    cols: 4,
    knobs: 0,
    knobPosition: 'right',
    description: 'Compact single-row 4-key macropad without knobs.',
  },
  {
    id: '4x1-1k',
    name: '4-Key + 1 Knob',
    shortName: '4+1',
    rows: 1,
    cols: 4,
    knobs: 1,
    knobPosition: 'right',
    description: 'Single-row 4-key strip paired with one rotary encoder.',
  },
  {
    id: '2x3-1k-top',
    name: '6-Key + 1 Knob (Vertical, Top)',
    shortName: '2×3+1',
    rows: 3,
    cols: 2,
    knobs: 1,
    knobPosition: 'top',
    description: 'Vertical 2-column × 3-row 6-key pad with one rotary encoder on top.',
  },
  {
    id: '3x2-1k',
    name: '6-Key + 1 Knob',
    shortName: '6+1',
    rows: 2,
    cols: 3,
    knobs: 1,
    knobPosition: 'right',
    description: 'Two-row 6-key pad with one side rotary encoder.',
  },
  {
    id: '3x2-2k',
    name: '6-Key + 2 Knobs',
    shortName: '6+2',
    rows: 2,
    cols: 3,
    knobs: 2,
    knobPosition: 'right',
    description: 'Two-row 6-key pad with dual rotary encoders on the right.',
  },
  {
    id: '3x3-1k',
    name: '9-Key + 1 Knob',
    shortName: '9+1',
    rows: 3,
    cols: 3,
    knobs: 1,
    knobPosition: 'top',
    description: '3×3 square grid with one top rotary encoder.',
  },
  {
    id: '3x3-2k',
    name: '9-Key + 2 Knobs',
    shortName: '9+2',
    rows: 3,
    cols: 3,
    knobs: 2,
    knobPosition: 'top',
    description: '3×3 square grid with two top rotary encoders.',
  },
  {
    id: '3x4-2k',
    name: '12-Key + 2 Knobs',
    shortName: '12+2',
    rows: 3,
    cols: 4,
    knobs: 2,
    knobPosition: 'right',
    description: '3×4 12-key macropad with two right-side rotary encoders.',
  },
  {
    id: '4x3-3k',
    name: '12-Key + 3 Knobs',
    shortName: '12+3',
    rows: 4,
    cols: 3,
    knobs: 3,
    knobPosition: 'right',
    description: '4×3 vertical 12-key pad with three rotary encoders on the right.',
  },
  {
    id: '3x4-4k',
    name: '12-Key + 4 Knobs',
    shortName: '12+4',
    rows: 3,
    cols: 4,
    knobs: 4,
    knobPosition: 'right',
    description: '3×4 12-key pad with four rotary encoders (CH57x v1 extended slot map).',
  },
  {
    id: '5x3-3k',
    name: '15-Key + 3 Knobs',
    shortName: '15+3',
    rows: 5,
    cols: 3,
    knobs: 3,
    knobPosition: 'right',
    description: '5×3 15-key macropad with three rotary encoders.',
  },
  {
    id: '4x4-3k',
    name: '16-Key + 3 Knobs',
    shortName: '16+3',
    rows: 4,
    cols: 4,
    knobs: 3,
    knobPosition: 'top',
    description: '4×4 16-key macropad with three top rotary encoders (CH57x v3).',
  },
];

export const DEFAULT_LAYOUT_ID = '3x1-1k';

export function getLayoutPreset(id: string): LayoutPreset {
  return LAYOUT_PRESETS.find((p) => p.id === id) ?? LAYOUT_PRESETS[0];
}

export function getOrientedDimensions(
  preset: LayoutPreset,
  orientation: Orientation
): { rows: number; cols: number } {
  if (orientation === 'cw' || orientation === 'ccw') {
    return { rows: preset.cols, cols: preset.rows };
  }
  return { rows: preset.rows, cols: preset.cols };
}

/**
 * Maps a visual (row, col) position in the rotated UI grid back to the
 * 0-based physical button index, matching ch57x-keyboard-tool's reorient_grid.
 */
export function virtualToPhysicalButton(
  visualRow: number,
  visualCol: number,
  preset: LayoutPreset,
  orientation: Orientation
): number {
  const { rows: physRows, cols: physCols } = preset;
  let pr: number;
  let pc: number;

  switch (orientation) {
    case 'normal':
      pr = visualRow;
      pc = visualCol;
      break;
    case 'cw':
      pr = physRows - 1 - visualCol;
      pc = visualRow;
      break;
    case 'ccw':
      pr = visualCol;
      pc = physCols - 1 - visualRow;
      break;
    case '180':
      pr = physRows - 1 - visualRow;
      pc = physCols - 1 - visualCol;
      break;
  }

  return pr * physCols + pc;
}

export function visualToPhysicalKnob(
  visualIndex: number,
  count: number,
  orientation: Orientation
): number {
  if (count <= 1) return 0;
  if (orientation === '180' || orientation === 'cw') {
    return count - 1 - visualIndex;
  }
  return visualIndex;
}
