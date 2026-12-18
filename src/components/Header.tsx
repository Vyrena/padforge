import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Keyboard,
  Loader2,
  Radar,
  Unplug,
  Usb,
  Zap,
} from 'lucide-react';
import type { ConnectedDeviceInfo } from '../types/macropad';
import { hexId } from '../types/macropad';

export interface HeaderProps {
  device: ConnectedDeviceInfo | null;
  webHidSupported: boolean;
  isConnecting: boolean;
  isFlashing: boolean;
  dirtyCount: number;
  onConnect: (broad?: boolean) => void;
  onDisconnect: () => void;
  onOpenTester: () => void;
  onOpenFlash: () => void;
}

function PadForgeLogo() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1"
        y="4"
        width="26"
        height="20"
        rx="5"
        className="fill-zinc-900 stroke-zinc-700"
        strokeWidth="1.5"
      />
      {/* 3 minimalist keycaps */}
      <rect
        x="4"
        y="11.5"
        width="3.6"
        height="5"
        rx="1"
        className="fill-zinc-300"
      />
      <rect
        x="8.7"
        y="11.5"
        width="3.6"
        height="5"
        rx="1"
        className="fill-amber-400"
      />
      <rect
        x="13.4"
        y="11.5"
        width="3.6"
        height="5"
        rx="1"
        className="fill-zinc-500"
      />
      {/* Rotary knob */}
      <circle
        cx="21.4"
        cy="14"
        r="3.2"
        className="fill-zinc-800 stroke-amber-400/90"
        strokeWidth="1.4"
      />
      <circle cx="21.4" cy="14" r="1" className="fill-amber-400" />
    </svg>
  );
}

export function Header({
  device,
  webHidSupported,
  isConnecting,
  isFlashing,
  dirtyCount,
  onConnect,
  onDisconnect,
  onOpenTester,
  onOpenFlash,
}: HeaderProps) {
  const [scanMenuOpen, setScanMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!scanMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setScanMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [scanMenuOpen]);

  return (
    <header className="h-14 shrink-0 border-b border-zinc-800/80 bg-zinc-950/95 px-4 flex items-center justify-between gap-3 backdrop-blur-sm z-20">
      {/* Left: Brand & Status */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <PadForgeLogo />
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-semibold tracking-tight text-zinc-100">
              PadForge
            </span>
            <span className="font-mono text-[10px] font-medium px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-amber-400/90">
              CH57x
            </span>
          </div>
        </div>

        <div className="hidden sm:block h-5 w-px bg-zinc-800/80 shrink-0" />

        {/* Connection status pill */}
        {device ? (
          <div
            className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs min-w-0"
            title={`${device.productName || 'Macropad'} (${hexId(device.vendorId)}:${hexId(device.productId)})`}
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-50" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
            </span>
            <span className="font-medium text-emerald-200 truncate max-w-[140px]">
              {device.productName || 'Macropad'}
            </span>
            <span className="font-mono text-[11px] text-emerald-300/80">
              {hexId(device.vendorId)}:{hexId(device.productId)}
            </span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/20">
              {device.detectedDialect}
            </span>
          </div>
        ) : (
          <div
            className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-400"
            title={
              webHidSupported
                ? 'No macropad connected. Edit profiles freely and connect to flash.'
                : 'This browser does not support WebHID. Use Chrome or Edge.'
            }
          >
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                webHidSupported ? 'bg-amber-400/70' : 'bg-zinc-600'
              }`}
            />
            <span>{webHidSupported ? 'Demo Mode' : 'WebHID Unavailable'}</span>
          </div>
        )}
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenTester}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium text-zinc-300 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hover:text-zinc-100 hover:border-zinc-700 transition-colors cursor-pointer"
          title="Open live key tester & recorder"
        >
          <Keyboard className="w-3.5 h-3.5 text-zinc-400" />
          <span className="hidden md:inline">Key Tester</span>
        </button>

        {device ? (
          <button
            type="button"
            onClick={onDisconnect}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-medium text-zinc-200 bg-zinc-900 border border-zinc-700/80 hover:bg-zinc-800 hover:border-zinc-600 transition-colors cursor-pointer"
          >
            <Unplug className="w-3.5 h-3.5 text-zinc-400" />
            <span>Disconnect</span>
          </button>
        ) : (
          <div className="relative inline-flex" ref={menuRef}>
            <button
              type="button"
              disabled={!webHidSupported || isConnecting}
              onClick={() => onConnect(false)}
              title="Connect to CH57x macropad (VID 1189 / 514C). Main R75 QMK keyboard is isolated."
              className="inline-flex items-center gap-1.5 h-8 pl-3 pr-2.5 rounded-l-md text-xs font-medium text-zinc-100 bg-zinc-800 border border-zinc-700 hover:bg-zinc-700/90 hover:border-zinc-600 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isConnecting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              ) : (
                <Usb className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>{isConnecting ? 'Connecting…' : 'Connect'}</span>
            </button>
            <button
              type="button"
              disabled={!webHidSupported || isConnecting}
              onClick={() => setScanMenuOpen((prev) => !prev)}
              aria-label="More connect options"
              title="Connection scan options (main R75 QMK keyboard stays isolated)"
              className="inline-flex items-center justify-center h-8 px-1.5 rounded-r-md text-zinc-400 bg-zinc-800 border-y border-r border-zinc-700 hover:bg-zinc-700/90 hover:text-zinc-100 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {scanMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-64 rounded-lg bg-zinc-900 border border-zinc-800 shadow-2xl p-1.5 z-30">
                <button
                  type="button"
                  onClick={() => {
                    setScanMenuOpen(false);
                    onConnect(true);
                  }}
                  className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-md text-left hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <Radar className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-medium text-zinc-100">
                      Broad scan (all HID)
                    </div>
                    <div className="text-[11px] leading-snug text-zinc-400 mt-0.5">
                      Use for clones with custom VID/PID. Main R75 QMK keyboard is
                      still isolated &amp; blocked.
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          disabled={!device || isFlashing}
          onClick={onOpenFlash}
          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md text-xs font-semibold text-zinc-950 bg-gradient-to-b from-amber-400 to-amber-500 border border-amber-300/60 shadow-[0_0_14px_rgba(245,158,11,0.28)] hover:from-amber-300 hover:to-amber-400 active:translate-y-px disabled:opacity-40 disabled:shadow-none disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          {isFlashing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Zap className="w-3.5 h-3.5 fill-zinc-950" />
          )}
          <span>
            {isFlashing
              ? 'Flashing…'
              : dirtyCount > 0
                ? `Flash Changes (${dirtyCount})`
                : 'Flash Pad'}
          </span>
        </button>
      </div>
    </header>
  );
}
