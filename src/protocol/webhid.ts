import { hexId } from '../types/macropad';
import type {
  ConnectedDeviceInfo,
  ControlTarget,
  Dialect,
  HidLogEntry,
  LedConfig,
  MacroAction,
} from '../types/macropad';
import {
  DIALECT_CAPS,
  assertSafePayload,
  computeFraming,
  detectDialect,
  encodeBind,
  encodeLed,
  encodeProbe,
  encodeSelectLayer,
  framePacket,
  toHex,
} from './encoders';

export const SUPPORTED_FILTERS: HIDDeviceFilter[] = [
  { vendorId: 0x1189, usagePage: 0xff00, usage: 0x0001 },
  { vendorId: 0x514c, usagePage: 0xff00, usage: 0x0001 },
  { vendorId: 0x1189, usagePage: 0xff00 },
  { vendorId: 0x514c, usagePage: 0xff00 },
];

export const BLOCKED_DEVICES: Array<{ vendorId: number; productId: number; label: string }> = [
  { vendorId: 0x342d, productId: 0xe483, label: 'Royal Kludge R75 QMK (main keyboard)' },
];

export function isWebHidSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'hid' in navigator &&
    typeof navigator.hid?.requestDevice === 'function'
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isQmkRawHidOnly(device: HIDDevice): boolean {
  const cols = device.collections ?? [];
  return cols.length > 0 && cols.every((c) => (c.usagePage ?? 0) === 0xff60);
}

export interface MacropadClientCallbacks {
  onLog?: (entry: Omit<HidLogEntry, 'id' | 'ts'>) => void;
  onDisconnect?: () => void;
}

export class MacropadClient {
  private device: HIDDevice | null = null;
  private info: ConnectedDeviceInfo | null = null;
  private callbacks: MacropadClientCallbacks;
  private inputWaiters: Array<(data: Uint8Array) => void> = [];

  private readonly handleInputReport = (ev: HIDInputReportEvent): void => {
    const bytes = new Uint8Array(ev.data.buffer, ev.data.byteOffset, ev.data.byteLength);
    const copy = new Uint8Array(bytes);
    this.log('rx', `Report #${ev.reportId} (${copy.length}B)`, toHex(copy, 16));
    const waiters = this.inputWaiters.slice();
    this.inputWaiters = [];
    for (const resolve of waiters) {
      resolve(copy);
    }
  };

  private readonly handleDisconnect = (ev: HIDConnectionEvent): void => {
    if (this.device && ev.device === this.device) {
      const name = this.device.productName || 'Macropad';
      this.cleanupListeners();
      this.device = null;
      this.info = null;
      this.log('warn', `Device disconnected: ${name}`);
      this.callbacks.onDisconnect?.();
    }
  };

  constructor(callbacks: MacropadClientCallbacks = {}) {
    this.callbacks = callbacks;
  }

  private log(dir: HidLogEntry['dir'], text: string, hex?: string): void {
    this.callbacks.onLog?.({ dir, text, hex });
  }

  private cleanupListeners(): void {
    if (this.device) {
      this.device.removeEventListener('inputreport', this.handleInputReport);
    }
    if (isWebHidSupported()) {
      navigator.hid.removeEventListener('disconnect', this.handleDisconnect);
    }
    const waiters = this.inputWaiters;
    this.inputWaiters = [];
    for (const resolve of waiters) {
      resolve(new Uint8Array(0));
    }
  }

  getInfo(): ConnectedDeviceInfo | null {
    return this.info;
  }

  isConnected(): boolean {
    return this.device !== null && this.device.opened && this.info !== null;
  }

  async connect(options?: { broad?: boolean }): Promise<ConnectedDeviceInfo> {
    if (!isWebHidSupported()) {
      throw new Error('WebHID is not supported in this browser. Use Chrome or Edge.');
    }

    const devices = await navigator.hid.requestDevice({
      filters: options?.broad ? [] : SUPPORTED_FILTERS,
    });

    if (devices.length === 0) {
      throw new Error('No HID device selected.');
    }

    const device = devices[0];
    const vidPid = `${hexId(device.vendorId)}:${hexId(device.productId)}`;
    const productName = device.productName || 'Unknown HID Device';

    const blocked = BLOCKED_DEVICES.find(
      (b) => b.vendorId === device.vendorId && b.productId === device.productId
    );
    if (blocked) {
      this.log('err', `Blocked device ${vidPid}: ${blocked.label}`);
      throw new Error(`Refusing to open blocked device: ${blocked.label} (${vidPid}).`);
    }

    if (isQmkRawHidOnly(device)) {
      this.log('err', `Blocked QMK/VIA raw HID device ${vidPid} (${productName})`);
      throw new Error(
        `Refusing to open QMK/VIA raw HID interface (usage page 0xFF60): ${productName} (${vidPid}).`
      );
    }

    if (this.device) {
      await this.disconnect();
    }

    if (!device.opened) {
      await device.open();
    }

    const { framing, reportSummary, hasVendorPage } = computeFraming(device);
    let detectedDialect = detectDialect(device.vendorId, device.productId, productName);

    this.device = device;
    this.info = {
      vendorId: device.vendorId,
      productId: device.productId,
      productName,
      detectedDialect,
      framing,
      reportSummary,
      hasVendorPage,
    };

    device.addEventListener('inputreport', this.handleInputReport);
    navigator.hid.addEventListener('disconnect', this.handleDisconnect);

    this.log('info', `Connected: ${productName} (${vidPid}) → ${detectedDialect}`);
    this.log('info', `Framing: reportId=${framing.reportId}, len=${framing.length} (${framing.reason})`);
    for (const line of reportSummary) {
      this.log('info', `HID: ${line}`);
    }
    if (!hasVendorPage) {
      this.log('warn', 'No vendor usage page (>= 0xFF00) found; you may have selected the keyboard interface.');
    }

    // Harmless zero wake-up packet for CH57x devices
    if (detectedDialect === 'ch57x-1' || detectedDialect === 'ch57x-2' || detectedDialect === 'ch57x-3') {
      try {
        const wake = new Uint8Array(64);
        const { reportId, data } = framePacket(wake, framing, true);
        await device.sendReport(reportId, new Uint8Array(data));
      } catch (err) {
        this.log('warn', `Wake-up packet skipped: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    // Safely probe 514C:8850 to detect if it actually speaks ch57x-1
    if (device.vendorId === 0x514c && device.productId === 0x8850) {
      const reply = await this.sendProbeRaw(300);
      if (reply && reply.length > 0 && (reply[0] === 0xfb || reply[1] === 0xfb)) {
        detectedDialect = 'ch57x-1';
        this.info.detectedDialect = detectedDialect;
        const parsed = this.parseProbeLayout(reply);
        if (parsed) this.info.probedLayout = parsed;
        this.log('info', '0xFB probe succeeded on 514C:8850; switching detected dialect to ch57x-1.');
      }
    }

    return this.info;
  }

  private waitForInput(timeoutMs: number): Promise<Uint8Array | null> {
    return new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        this.inputWaiters = this.inputWaiters.filter((w) => w !== onData);
        resolve(null);
      }, timeoutMs);

      const onData = (data: Uint8Array) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(data.length > 0 ? data : null);
      };

      this.inputWaiters.push(onData);
    });
  }

  private async sendProbeRaw(timeoutMs: number): Promise<Uint8Array | null> {
    if (!this.isConnected() || !this.device || !this.info) return null;
    try {
      const probe = encodeProbe();
      const { reportId, data } = framePacket(probe, this.info.framing, true);
      const waitPromise = this.waitForInput(timeoutMs);
      this.log('tx', `Probe #${reportId}`, toHex(probe, 16));
      await this.device.sendReport(reportId, new Uint8Array(data));
      return await waitPromise;
    } catch {
      return null;
    }
  }

  private parseProbeLayout(reply: Uint8Array): { keys: number; knobs: number } | null {
    const offset = reply[0] === 0xfb ? 0 : reply.length > 1 && reply[1] === 0xfb ? 1 : -1;
    if (offset === -1 || reply.length < offset + 3) return null;
    const keys = reply[offset + 1];
    const knobs = reply[offset + 2];
    if (keys > 0 && keys <= 32 && knobs <= 8) {
      return { keys, knobs };
    }
    return null;
  }

  async probeLayout(): Promise<{ keys: number; knobs: number } | null> {
    const reply = await this.sendProbeRaw(400);
    if (!reply) return null;
    const parsed = this.parseProbeLayout(reply);
    if (parsed && this.info) {
      this.info.probedLayout = parsed;
    }
    return parsed;
  }

  async disconnect(): Promise<void> {
    const device = this.device;
    this.cleanupListeners();
    this.device = null;
    this.info = null;
    if (device && device.opened) {
      try {
        await device.close();
      } catch {
        // Ignore close errors if device was already unplugged
      }
      this.log('info', `Disconnected: ${device.productName || 'Macropad'}`);
    }
  }

  async sendPackets(packets: Uint8Array[], dialect: Dialect, delayMs = 12): Promise<void> {
    if (!this.isConnected() || !this.device || !this.info) {
      throw new Error('No macropad connected.');
    }
    const allowPrefix = DIALECT_CAPS[dialect].usesReportId3Prefix;
    const framing = this.info.framing;

    for (let i = 0; i < packets.length; i++) {
      const payload = packets[i];
      assertSafePayload(payload);
      const { reportId, data } = framePacket(payload, framing, allowPrefix);
      this.log('tx', `Report #${reportId} (${data.length}B)`, toHex(payload, 16));
      await this.device.sendReport(reportId, new Uint8Array(data));
      if (delayMs > 0 && i < packets.length - 1) {
        await sleep(delayMs);
      }
    }
  }

  async flashBindings(
    items: Array<{ layer: number; target: ControlTarget; action: MacroAction }>,
    dialect: Dialect,
    layout: { buttons: number; knobs: number },
    onProgress?: (done: number, total: number) => void
  ): Promise<void> {
    if (!this.isConnected()) {
      throw new Error('No macropad connected.');
    }
    const total = items.length;
    for (let i = 0; i < total; i++) {
      const item = items[i];
      const packets = encodeBind(dialect, item.layer, item.target, item.action, layout);
      await this.sendPackets(packets, dialect);
      onProgress?.(i + 1, total);
    }
  }

  async applyLed(dialect: Dialect, layer: number, led: LedConfig): Promise<void> {
    const packets = encodeLed(dialect, layer, led);
    if (packets.length === 0) return;
    await this.sendPackets(packets, dialect);
  }

  async selectLayer(dialect: Dialect, layer: number): Promise<void> {
    const packets = encodeSelectLayer(dialect, layer);
    if (packets.length === 0) return;
    await this.sendPackets(packets, dialect);
  }
}
