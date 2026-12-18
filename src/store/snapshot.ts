import type {
  ConnectedDeviceInfo,
  ControlTarget,
  FlashedSnapshot,
  MacroAction,
} from '../types/macropad';
import { hexId, targetKey } from '../types/macropad';

const SNAPSHOT_STORAGE_PREFIX = 'padforge_onpad_v1:';
export const DEFAULT_DEVICE_KEY = '1189:8890';

export function getDeviceKey(device: ConnectedDeviceInfo | null): string {
  if (!device) return DEFAULT_DEVICE_KEY;
  return `${hexId(device.vendorId)}:${hexId(device.productId)}`;
}

export function emptySnapshot(deviceKey = DEFAULT_DEVICE_KEY): FlashedSnapshot {
  return { deviceKey, updatedAt: 0, slots: {} };
}

export function loadSnapshot(deviceKey = DEFAULT_DEVICE_KEY): FlashedSnapshot {
  if (typeof window === 'undefined' || !window.localStorage) {
    return emptySnapshot(deviceKey);
  }
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_STORAGE_PREFIX + deviceKey);
    if (!raw) return emptySnapshot(deviceKey);
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return emptySnapshot(deviceKey);
    const rec = parsed as Record<string, unknown>;
    if (!rec.slots || typeof rec.slots !== 'object') return emptySnapshot(deviceKey);
    return {
      deviceKey: typeof rec.deviceKey === 'string' ? rec.deviceKey : deviceKey,
      updatedAt: typeof rec.updatedAt === 'number' ? rec.updatedAt : 0,
      slots: rec.slots as FlashedSnapshot['slots'],
    };
  } catch {
    return emptySnapshot(deviceKey);
  }
}

export function saveSnapshot(snapshot: FlashedSnapshot): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      SNAPSHOT_STORAGE_PREFIX + snapshot.deviceKey,
      JSON.stringify(snapshot),
    );
  } catch {
    // ignore storage errors
  }
}

export function recordFlashedItems(
  prev: FlashedSnapshot,
  items: Array<{ layer: number; target: ControlTarget; action: MacroAction }>,
  profileName?: string,
): FlashedSnapshot {
  const now = Date.now();
  const slots = { ...prev.slots };
  for (const item of items) {
    const key = targetKey(item.layer, item.target);
    slots[key] = {
      action: structuredCloneAction(item.action),
      flashedAt: now,
      profileName,
    };
  }
  const next: FlashedSnapshot = {
    deviceKey: prev.deviceKey,
    updatedAt: now,
    slots,
  };
  saveSnapshot(next);
  return next;
}

function structuredCloneAction(action: MacroAction): MacroAction {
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

export function formatRelativeTime(ts: number): string {
  if (!ts) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString();
}
