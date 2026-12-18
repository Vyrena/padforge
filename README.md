# PadForge

A modern, zero-install **WebHID** configurator for programmable CH57x / CH55x mini macropads (`1189:8890`, `1189:8840`, `1189:8842`, `514C:8850`, and related variants) — built as a clean replacement for the legacy `MINI_KB` vendor utility.

**[Open PadForge](https://vyrena.github.io/padforge/)** *(requires a WebHID-capable browser such as Chrome, Edge, or Brave)*

## Features

- **No install, no Zadig/USBDK** — talks directly to the vendor-defined HID configuration interface (`0xFF00:0x0001`) via WebHID.
- **Safe device isolation** — strictly filters to `0x1189` / `0x514C` vendor-page devices and blocks QMK/VIA keyboards (`0xFF60`) and dangerous commands like bootloader entry (`0xEF`).
- **Tactile visual editor** — interactive hardware layout for 12 common macropad sizes (3+1, 4+0, 4+1, 6+1, 6+2, 9+1, 9+2, 12+2, 12+3, 12+4, 15+3, 16+3) with 90° orientation rotation and 3 layers.
- **One-click shortcut recording** — press any shortcut to map it to a USB HID modifier + usage code. Supports keyboard chords/macros, media & consumer controls, and mouse click/wheel/move/drag.
- **Live Key Tester & Backup Helper** — since `1189:8890` (`ch57x-2`) firmware is **write-only**, press your existing keys in the tester to inspect and record them into a profile before flashing.
- **Single-key & diff flashing** — flash a single key, only modified keys, a single layer, or all 3 layers.
- **Profiles & portability** — auto-saved to `localStorage`, with JSON import/export and [`ch57x-keyboard-tool`](https://github.com/kriomant/ch57x-keyboard-tool)-compatible YAML export.
- **Built-in Protocol Console** — inspect live TX/RX hex packets, report descriptor framing, and `0xFB` probe replies.
- **Works in Demo Mode** — test layouts and build profiles even without a macropad plugged in.

## Supported Devices & Dialects

| Dialect | Known VID:PID | Max Keys / Knobs | Max Steps | Delay | Read Probe |
| --- | --- | --- | --- | --- | --- |
| `ch57x-2` | `1189:8890` | 12 keys, 3 knobs | 5 | No | Write-only |
| `ch57x-1` | `1189:8840`, `1189:8842`, `1189:8850`, `514C:8851`, some `514C:8850` | 15 keys, 3 knobs (or 12+4) | 18 | Up to 6000 ms | `0xFB` layout probe |
| `ch57x-3` | `514C:8850` | 16 keys, 3 knobs | 18 entries | No | Write-only |
| `lctech` | `1189:8890` (`"LCKEY"`) | 9 keys, 3 knobs | 1 | No | Write-only |

> **Note on Bluetooth pads:** Wireless variants must be connected with a **USB data cable** while configuring. Once flashed, bindings are stored in the pad's onboard memory.

## Development

```bash
npm install
npm run dev      # Start local dev server
npm test         # Run protocol unit tests (Vitest)
npm run build    # Type-check and build production bundle
```

### Linux Permissions

On Linux, install the included udev rule so your browser can access the HID configuration interface without root:

```bash
sudo cp linux/60-padforge-ch57x.rules /etc/udev/rules.d/
sudo udevadm control --reload-rules && sudo udevadm trigger
```

## Protocol Credits

Wire protocol details were derived from the open-source reverse-engineering work of:

- [`kriomant/ch57x-keyboard-tool`](https://github.com/kriomant/ch57x-keyboard-tool) (MIT)
- [`jvspier/macropad-rebind`](https://github.com/jvspier/macropad-rebind) (MIT)

## License

[MIT](LICENSE)
