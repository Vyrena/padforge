import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Sparkles,
  Layers,
  Send,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import type {
  ConnectedDeviceInfo,
  ControlTarget,
  Dialect,
  FlashedSnapshot,
  HidLogEntry,
  LedConfig,
  MacroAction,
  Orientation,
  Profile,
} from './types/macropad';
import { actionsEqual, hexId, parseTargetKey, targetKey } from './types/macropad';
import { formatTargetLabel } from './protocol/keycodes';
import { getLayoutPreset } from './protocol/layouts';
import { DIALECT_CAPS } from './protocol/encoders';
import { MacropadClient, isWebHidSupported } from './protocol/webhid';
import {
  loadProfiles,
  saveProfiles,
  createNewProfile,
  duplicateProfile,
  resizeProfileToLayout,
  exportProfileJson,
  importProfileJson,
  exportProfileYaml,
  emptyAction,
  fillNonConflictingMacroKeys,
} from './store/profiles';
import {
  emptySnapshot,
  getDeviceKey,
  loadSnapshot,
  recordFlashedItems,
  saveSnapshot,
} from './store/snapshot';
import { Header } from './components/Header';
import { MacropadCanvas } from './components/MacropadCanvas';
import { ProfileSidebar } from './components/ProfileSidebar';
import { ProtocolConsole } from './components/ProtocolConsole';
import BindingEditor from './components/BindingEditor';
import LedPanel from './components/LedPanel';
import KeyTesterModal from './components/KeyTesterModal';
import FlashModal from './components/FlashModal';
import { BackupWizardModal } from './components/BackupWizardModal';
import type { BackupWizardResultItem } from './components/BackupWizardModal';

const MAX_LOGS = 300;
const ORIENTATION_CYCLE: Orientation[] = ['normal', 'cw', '180', 'ccw'];

interface ToastState {
  id: number;
  kind: 'ok' | 'err' | 'info';
  text: string;
}

function nowTimestamp(): string {
  return new Date().toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function isActionAssigned(action: MacroAction): boolean {
  if (action.type === 'none') return false;
  if (action.type === 'keyboard') return action.chords.length > 0;
  return true;
}

function getActionAt(
  profile: Profile,
  layerIdx: number,
  target: ControlTarget | null,
): MacroAction {
  if (!target) return emptyAction();
  const layer = profile.layers[layerIdx];
  if (!layer) return emptyAction();
  if (target.kind === 'button') {
    return layer.buttons[target.index] ?? emptyAction();
  }
  const knob = layer.knobs[target.index];
  if (!knob) return emptyAction();
  return knob[target.action] ?? emptyAction();
}

function setActionAt(
  profile: Profile,
  layerIdx: number,
  target: ControlTarget,
  action: MacroAction,
): Profile {
  const layers = profile.layers.map((layer, idx) => {
    if (idx !== layerIdx) return layer;
    if (target.kind === 'button') {
      const buttons = layer.buttons.slice();
      buttons[target.index] = action;
      return { ...layer, buttons };
    }
    const knobs = layer.knobs.map((k, kIdx) =>
      kIdx === target.index ? { ...k, [target.action]: action } : k,
    );
    return { ...layer, knobs };
  });
  return { ...profile, layers, updatedAt: Date.now() };
}

function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function slugify(name: string): string {
  const s = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'padforge-profile';
}

export default function App() {
  const initialStore = useMemo(() => loadProfiles(), []);
  const [profiles, setProfiles] = useState<Profile[]>(initialStore.profiles);
  const [activeProfileId, setActiveProfileId] = useState<string>(
    initialStore.activeId,
  );
  const [activeLayer, setActiveLayer] = useState<number>(0);
  const [selectedTarget, setSelectedTarget] = useState<ControlTarget | null>({
    kind: 'button',
    index: 0,
  });
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(() => new Set());
  const [rightTab, setRightTab] = useState<'binding' | 'lighting'>('binding');

  const [device, setDevice] = useState<ConnectedDeviceInfo | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isFlashing, setIsFlashing] = useState(false);
  const [flashProgress, setFlashProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);

  const [logs, setLogs] = useState<HidLogEntry[]>([]);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [testerOpen, setTesterOpen] = useState(false);
  const [backupWizardOpen, setBackupWizardOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<FlashedSnapshot>(() => loadSnapshot());
  const [flashModalOpen, setFlashModalOpen] = useState(false);
  const [flashMode, setFlashMode] = useState<'dirty' | 'all' | 'layer'>('dirty');
  const [demoBannerDismissed, setDemoBannerDismissed] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const logIdRef = useRef(1);
  const toastIdRef = useRef(1);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const webHidSupported = useMemo(() => isWebHidSupported(), []);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0],
    [profiles, activeProfileId],
  );

  const activeProfileRef = useRef(activeProfile);
  activeProfileRef.current = activeProfile;

  const activePreset = useMemo(
    () => getLayoutPreset(activeProfile.layoutId),
    [activeProfile.layoutId],
  );

  const layoutDims = useMemo(
    () => ({
      buttons: activePreset.rows * activePreset.cols,
      knobs: activePreset.knobs,
    }),
    [activePreset],
  );

  const caps = DIALECT_CAPS[activeProfile.dialect];

  const showToast = useCallback(
    (kind: ToastState['kind'], text: string) => {
      const id = toastIdRef.current++;
      setToast({ id, kind, text });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setToast((curr) => (curr?.id === id ? null : curr));
      }, 3500);
    },
    [],
  );

  const appendLog = useCallback((entry: Omit<HidLogEntry, 'id' | 'ts'>) => {
    setLogs((prev) => {
      const next: HidLogEntry = {
        ...entry,
        id: logIdRef.current++,
        ts: nowTimestamp(),
      };
      if (prev.length >= MAX_LOGS) {
        return [...prev.slice(prev.length - MAX_LOGS + 1), next];
      }
      return [...prev, next];
    });
  }, []);

  const clientRef = useRef<MacropadClient | null>(null);
  if (clientRef.current === null) {
    clientRef.current = new MacropadClient({
      onLog: (entry) => appendLog(entry),
      onDisconnect: () => {
        setDevice(null);
        setIsFlashing(false);
        setFlashProgress(null);
        showToast('info', 'Macropad disconnected.');
      },
    });
  }

  // Cleanup HID connection and toast timer on unmount
  useEffect(() => {
    const client = clientRef.current;
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      void client?.disconnect();
    };
  }, []);

  // Persist profiles on change
  useEffect(() => {
    saveProfiles(profiles, activeProfileId);
  }, [profiles, activeProfileId]);

  const updateActiveProfile = useCallback(
    (updater: (profile: Profile) => Profile) => {
      setProfiles((prev) =>
        prev.map((p) => (p.id === activeProfileRef.current.id ? updater(p) : p)),
      );
    },
    [],
  );

  // Device actions
  const handleConnect = useCallback(
    async (broad?: boolean) => {
      const client = clientRef.current;
      if (!client || isConnecting) return;
      setIsConnecting(true);
      try {
        const info = await client.connect({ broad });
        setDevice({ ...info });
        setSnapshot(loadSnapshot(getDeviceKey(info)));

        const current = activeProfileRef.current;
        const vidPid = `${hexId(info.vendorId)}:${hexId(info.productId)}`;
        if (current.dialect !== info.detectedDialect) {
          setProfiles((prev) =>
            prev.map((p) =>
              p.id === current.id
                ? { ...p, dialect: info.detectedDialect, updatedAt: Date.now() }
                : p,
            ),
          );
          showToast(
            'ok',
            `Connected ${info.productName || vidPid} (${vidPid}) · switched dialect to ${info.detectedDialect}.`,
          );
        } else {
          showToast(
            'ok',
            `Connected ${info.productName || vidPid} (${vidPid}) · ${info.detectedDialect}.`,
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes('no hid device selected')) {
          showToast('info', 'Connection cancelled.');
        } else {
          showToast('err', msg);
        }
      } finally {
        setIsConnecting(false);
      }
    },
    [isConnecting, showToast],
  );

  const handleDisconnect = useCallback(async () => {
    const client = clientRef.current;
    if (!client) return;
    await client.disconnect();
    setDevice(null);
    showToast('info', 'Disconnected from macropad.');
  }, [showToast]);

  const handleProbe = useCallback(async () => {
    const client = clientRef.current;
    if (!client || !client.isConnected()) {
      showToast('info', 'Connect a macropad first to probe its layout.');
      return;
    }
    try {
      const res = await client.probeLayout();
      if (res) {
        const updatedInfo = client.getInfo();
        if (updatedInfo) setDevice({ ...updatedInfo });
        showToast(
          'ok',
          `Probe replied: ${res.keys} ${res.keys === 1 ? 'key' : 'keys'}, ${res.knobs} ${res.knobs === 1 ? 'knob' : 'knobs'}.`,
        );
      } else {
        showToast(
          'info',
          'No probe reply (expected on write-only ch57x-2 firmware).',
        );
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : String(err));
    }
  }, [showToast]);

  // Binding editing
  const selectedAction = useMemo(
    () => getActionAt(activeProfile, activeLayer, selectedTarget),
    [activeProfile, activeLayer, selectedTarget],
  );

  const selectedKey = selectedTarget
    ? targetKey(activeLayer, selectedTarget)
    : null;
  const isSelectedDirty = selectedKey ? dirtyKeys.has(selectedKey) : false;
  const selectedOnPadRecord = selectedKey ? snapshot.slots[selectedKey] ?? null : null;

  const onPadSyncedKeys = useMemo(() => {
    const synced = new Set<string>();
    for (const [k, rec] of Object.entries(snapshot.slots)) {
      const parsed = parseTargetKey(k);
      const current = getActionAt(activeProfile, parsed.layer, parsed.target);
      if (actionsEqual(current, rec.action)) {
        synced.add(k);
      }
    }
    return synced;
  }, [snapshot, activeProfile]);

  const handleRevertToOnPad = useCallback(() => {
    if (!selectedTarget || !selectedOnPadRecord) return;
    updateActiveProfile((p) =>
      setActionAt(p, activeLayer, selectedTarget, selectedOnPadRecord.action),
    );
    const key = targetKey(activeLayer, selectedTarget);
    setDirtyKeys((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
    showToast('info', `Reverted ${formatTargetLabel(selectedTarget)} to last flashed binding.`);
  }, [selectedTarget, selectedOnPadRecord, activeLayer, updateActiveProfile, showToast]);

  const handleChangeAction = useCallback(
    (action: MacroAction) => {
      if (!selectedTarget) return;
      updateActiveProfile((p) =>
        setActionAt(p, activeLayer, selectedTarget, action),
      );
      const key = targetKey(activeLayer, selectedTarget);
      setDirtyKeys((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });
    },
    [selectedTarget, activeLayer, updateActiveProfile],
  );

  const handleAssignFromTester = useCallback(
    (action: MacroAction) => {
      if (!selectedTarget) return;
      handleChangeAction(action);
      showToast(
        'ok',
        `Saved to ${formatTargetLabel(selectedTarget)} (Layer ${activeLayer + 1}).`,
      );
    },
    [selectedTarget, activeLayer, handleChangeAction, showToast],
  );

  // Flash helpers
  const collectItems = useCallback(
    (mode: 'dirty' | 'layer' | 'all') => {
      const profile = activeProfileRef.current;
      const items: Array<{
        layer: number;
        target: ControlTarget;
        action: MacroAction;
      }> = [];

      if (mode === 'dirty') {
        for (const k of dirtyKeys) {
          const { layer, target } = parseTargetKey(k);
          items.push({
            layer,
            target,
            action: getActionAt(profile, layer, target),
          });
        }
        return items;
      }

      const layerIndices =
        mode === 'layer'
          ? [activeLayer]
          : profile.layers.map((_, idx) => idx);

      for (const lIdx of layerIndices) {
        const layer = profile.layers[lIdx];
        if (!layer) continue;
        for (let b = 0; b < layer.buttons.length; b++) {
          const action = layer.buttons[b];
          if (action && isActionAssigned(action)) {
            items.push({
              layer: lIdx,
              target: { kind: 'button', index: b },
              action,
            });
          }
        }
        for (let k = 0; k < layer.knobs.length; k++) {
          const knob = layer.knobs[k];
          if (!knob) continue;
          for (const dir of ['ccw', 'press', 'cw'] as const) {
            const action = knob[dir];
            if (action && isActionAssigned(action)) {
              items.push({
                layer: lIdx,
                target: { kind: 'knob', index: k, action: dir },
                action,
              });
            }
          }
        }
      }
      return items;
    },
    [dirtyKeys, activeLayer],
  );

  const totalLayerCount = useMemo(() => {
    const layer = activeProfile.layers[activeLayer];
    if (!layer) return 0;
    let count = 0;
    for (const a of layer.buttons) if (isActionAssigned(a)) count++;
    for (const k of layer.knobs) {
      if (isActionAssigned(k.ccw)) count++;
      if (isActionAssigned(k.press)) count++;
      if (isActionAssigned(k.cw)) count++;
    }
    return count;
  }, [activeProfile, activeLayer]);

  const totalAllCount = useMemo(() => {
    let count = 0;
    for (const layer of activeProfile.layers) {
      for (const a of layer.buttons) if (isActionAssigned(a)) count++;
      for (const k of layer.knobs) {
        if (isActionAssigned(k.ccw)) count++;
        if (isActionAssigned(k.press)) count++;
        if (isActionAssigned(k.cw)) count++;
      }
    }
    return count;
  }, [activeProfile]);

  const handleFlashSingle = useCallback(async () => {
    const client = clientRef.current;
    if (!client || !device || !selectedTarget || isFlashing) return;
    setIsFlashing(true);
    try {
      const action = getActionAt(activeProfile, activeLayer, selectedTarget);
      await client.flashBindings(
        [{ layer: activeLayer, target: selectedTarget, action }],
        activeProfile.dialect,
        layoutDims,
      );
      const key = targetKey(activeLayer, selectedTarget);
      setSnapshot((prev) =>
        recordFlashedItems(
          prev,
          [{ layer: activeLayer, target: selectedTarget, action }],
          activeProfile.name,
        ),
      );
      setDirtyKeys((prev) => {
        if (!prev.has(key)) return prev;
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      showToast(
        'ok',
        `Flashed ${formatTargetLabel(selectedTarget)} on Layer ${activeLayer + 1}.`,
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : String(err));
    } finally {
      setIsFlashing(false);
    }
  }, [device, selectedTarget, isFlashing, activeProfile, activeLayer, layoutDims, showToast]);

  const handleOpenFlashModal = useCallback(() => {
    setFlashMode(dirtyKeys.size > 0 ? 'dirty' : 'layer');
    setFlashModalOpen(true);
  }, [dirtyKeys.size]);

  const handleConfirmFlash = useCallback(async () => {
    const client = clientRef.current;
    if (!client || !device || isFlashing) return;
    const items = collectItems(flashMode);
    if (items.length === 0) {
      showToast('info', 'No bindings to flash for this selection.');
      return;
    }

    setIsFlashing(true);
    setFlashProgress({ done: 0, total: items.length });
    try {
      await client.flashBindings(
        items,
        activeProfile.dialect,
        layoutDims,
        (done, total) => setFlashProgress({ done, total }),
      );
      setSnapshot((prev) =>
        recordFlashedItems(prev, items, activeProfileRef.current.name),
      );
      setDirtyKeys((prev) => {
        const next = new Set(prev);
        for (const item of items) {
          next.delete(targetKey(item.layer, item.target));
        }
        return next;
      });
      setFlashModalOpen(false);
      showToast(
        'ok',
        `Wrote ${items.length} ${items.length === 1 ? 'binding' : 'bindings'} to macropad.`,
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : String(err));
    } finally {
      setIsFlashing(false);
      setFlashProgress(null);
    }
  }, [device, isFlashing, collectItems, flashMode, activeProfile.dialect, layoutDims, showToast]);

  // LED actions
  const handleChangeLed = useCallback(
    (led: LedConfig) => {
      updateActiveProfile((p) => ({ ...p, led, updatedAt: Date.now() }));
    },
    [updateActiveProfile],
  );

  const handleApplyLed = useCallback(async () => {
    const client = clientRef.current;
    if (!client || !device || isFlashing) return;
    setIsFlashing(true);
    try {
      await client.applyLed(activeProfile.dialect, activeLayer, activeProfile.led);
      showToast('ok', 'Lighting settings applied to macropad.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : String(err));
    } finally {
      setIsFlashing(false);
    }
  }, [device, isFlashing, activeProfile.dialect, activeProfile.led, activeLayer, showToast]);

  const handleSelectLiveLayer = useCallback(async () => {
    const client = clientRef.current;
    if (!client || !device || isFlashing) return;
    try {
      await client.selectLayer(activeProfile.dialect, activeLayer);
      showToast('ok', `Switched device to Layer ${activeLayer + 1}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : String(err));
    }
  }, [device, isFlashing, activeProfile.dialect, activeLayer, showToast]);

  // Profile actions
  const handleSelectProfile = useCallback((id: string) => {
    setActiveProfileId(id);
    setDirtyKeys(new Set());
    setActiveLayer(0);
    setSelectedTarget({ kind: 'button', index: 0 });
  }, []);

  const handleCreateProfile = useCallback(() => {
    const current = activeProfileRef.current;
    const next = createNewProfile(
      `Profile ${profiles.length + 1}`,
      current.layoutId,
      current.dialect,
    );
    setProfiles((prev) => [...prev, next]);
    setActiveProfileId(next.id);
    setDirtyKeys(new Set());
    setActiveLayer(0);
    setSelectedTarget({ kind: 'button', index: 0 });
    showToast('ok', `Created "${next.name}".`);
  }, [profiles.length, showToast]);

  const handleDuplicateProfile = useCallback(() => {
    const copy = duplicateProfile(activeProfileRef.current);
    setProfiles((prev) => [...prev, copy]);
    setActiveProfileId(copy.id);
    setDirtyKeys(new Set());
    showToast('ok', `Duplicated as "${copy.name}".`);
  }, [showToast]);

  const handleDeleteProfile = useCallback(
    (id: string) => {
      if (profiles.length <= 1) {
        showToast('info', 'At least one profile must remain.');
        return;
      }
      const target = profiles.find((p) => p.id === id);
      const remaining = profiles.filter((p) => p.id !== id);
      setProfiles(remaining);
      if (activeProfileId === id) {
        setActiveProfileId(remaining[0].id);
        setDirtyKeys(new Set());
        setActiveLayer(0);
        setSelectedTarget({ kind: 'button', index: 0 });
      }
      if (target) showToast('info', `Deleted "${target.name}".`);
    },
    [profiles, activeProfileId, showToast],
  );

  const handleRenameProfile = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      updateActiveProfile((p) => ({ ...p, name: trimmed, updatedAt: Date.now() }));
    },
    [updateActiveProfile],
  );

  const handleChangeLayout = useCallback(
    (layoutId: string) => {
      const preset = getLayoutPreset(layoutId);
      const totalButtons = preset.rows * preset.cols;
      updateActiveProfile((p) => resizeProfileToLayout(p, layoutId));
      setSelectedTarget((curr) => {
        if (!curr) return { kind: 'button', index: 0 };
        if (curr.kind === 'button' && curr.index >= totalButtons) {
          return { kind: 'button', index: 0 };
        }
        if (curr.kind === 'knob' && curr.index >= preset.knobs) {
          return { kind: 'button', index: 0 };
        }
        return curr;
      });
      setDirtyKeys((prev) => {
        const next = new Set<string>();
        for (const k of prev) {
          const parsed = parseTargetKey(k);
          if (
            parsed.target.kind === 'button' &&
            parsed.target.index < totalButtons
          ) {
            next.add(k);
          } else if (
            parsed.target.kind === 'knob' &&
            parsed.target.index < preset.knobs
          ) {
            next.add(k);
          }
        }
        return next;
      });
    },
    [updateActiveProfile],
  );

  const handleChangeDialect = useCallback(
    (dialect: Dialect) => {
      updateActiveProfile((p) => ({ ...p, dialect, updatedAt: Date.now() }));
    },
    [updateActiveProfile],
  );

  const handleRotate = useCallback(() => {
    updateActiveProfile((p) => {
      const idx = ORIENTATION_CYCLE.indexOf(p.orientation);
      const next = ORIENTATION_CYCLE[(idx + 1) % ORIENTATION_CYCLE.length];
      return { ...p, orientation: next, updatedAt: Date.now() };
    });
  }, [updateActiveProfile]);

  const handleExportJson = useCallback(() => {
    const p = activeProfileRef.current;
    downloadText(
      `${slugify(p.name)}.json`,
      exportProfileJson(p, snapshot),
      'application/json',
    );
    showToast('ok', `Exported "${p.name}" as JSON (with On Pad snapshot).`);
  }, [showToast, snapshot]);

  const handleExportYaml = useCallback(() => {
    const p = activeProfileRef.current;
    downloadText(`${slugify(p.name)}.yaml`, exportProfileYaml(p), 'text/yaml');
    showToast('ok', `Exported "${p.name}" as YAML.`);
  }, [showToast]);

  const handleImportJson = useCallback(
    (raw: string) => {
      try {
        const imported = importProfileJson(raw);
        setProfiles((prev) => [...prev, imported]);
        setActiveProfileId(imported.id);
        setDirtyKeys(new Set());
        setActiveLayer(0);
        setSelectedTarget({ kind: 'button', index: 0 });
        let restoredSnap = false;
        try {
          const parsed = JSON.parse(raw) as { lastFlashed?: FlashedSnapshot };
          if (parsed?.lastFlashed?.slots && typeof parsed.lastFlashed.slots === 'object') {
            const devKey = getDeviceKey(device);
            const nextSnap: FlashedSnapshot = {
              deviceKey: devKey,
              updatedAt: parsed.lastFlashed.updatedAt || Date.now(),
              slots: parsed.lastFlashed.slots,
            };
            saveSnapshot(nextSnap);
            setSnapshot(nextSnap);
            restoredSnap = true;
          }
        } catch {
          // ignore optional snapshot
        }
        showToast(
          'ok',
          restoredSnap
            ? `Imported "${imported.name}" + On Pad snapshot.`
            : `Imported profile "${imported.name}".`,
        );
      } catch (err) {
        showToast('err', err instanceof Error ? err.message : String(err));
      }
    },
    [showToast, device],
  );

  const handleCompleteBackupWizard = useCallback(
    (items: BackupWizardResultItem[], markAsOnPad: boolean) => {
      if (items.length === 0) {
        setBackupWizardOpen(false);
        return;
      }
      updateActiveProfile((p) => {
        let next = p;
        for (const item of items) {
          next = setActionAt(next, item.layer, item.target, item.action);
        }
        return next;
      });
      if (markAsOnPad) {
        setSnapshot((prev) =>
          recordFlashedItems(prev, items, activeProfileRef.current.name),
        );
        setDirtyKeys((prev) => {
          const next = new Set(prev);
          for (const item of items) {
            next.delete(targetKey(item.layer, item.target));
          }
          return next;
        });
      }
      setBackupWizardOpen(false);
      showToast(
        'ok',
        `Saved ${items.length} scanned ${items.length === 1 ? 'binding' : 'bindings'}${markAsOnPad ? ' to On Pad baseline' : ''}.`,
      );
    },
    [updateActiveProfile, showToast],
  );

  const handleFillMacroKeys = useCallback(
    (knobMode: 'media' | 'macro') => {
      const filled = fillNonConflictingMacroKeys(activeProfileRef.current, knobMode);
      updateActiveProfile(() => filled);
      const nextDirty = new Set<string>();
      filled.layers.forEach((layer, lIdx) => {
        layer.buttons.forEach((act, bIdx) => {
          const k = targetKey(lIdx, { kind: 'button', index: bIdx });
          const rec = snapshot.slots[k];
          if (!rec || !actionsEqual(act, rec.action)) nextDirty.add(k);
        });
        layer.knobs.forEach((knob, kIdx) => {
          (['ccw', 'press', 'cw'] as const).forEach((dir) => {
            const k = targetKey(lIdx, { kind: 'knob', index: kIdx, action: dir });
            const rec = snapshot.slots[k];
            if (!rec || !actionsEqual(knob[dir], rec.action)) nextDirty.add(k);
          });
        });
      });
      setDirtyKeys(nextDirty);
      showToast(
        'ok',
        'Filled all 3 layers with non-conflicting F13–F24 macro keys. Click Flash when ready.',
      );
    },
    [updateActiveProfile, snapshot, showToast],
  );

  const handleClearSnapshot = useCallback(() => {
    const fresh = emptySnapshot(getDeviceKey(device));
    saveSnapshot(fresh);
    setSnapshot(fresh);
    showToast('info', 'Cleared locally tracked On Pad snapshot.');
  }, [device, showToast]);

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <Header
        device={device}
        webHidSupported={webHidSupported}
        isConnecting={isConnecting}
        isFlashing={isFlashing}
        dirtyCount={dirtyKeys.size}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        onOpenTester={() => setTesterOpen(true)}
        onOpenFlash={handleOpenFlashModal}
      />

      {/* Main row */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <ProfileSidebar
          profiles={profiles}
          activeProfile={activeProfile}
          onSelectProfile={handleSelectProfile}
          onCreateProfile={handleCreateProfile}
          onDuplicateProfile={handleDuplicateProfile}
          onDeleteProfile={handleDeleteProfile}
          onRenameProfile={handleRenameProfile}
          onChangeLayout={handleChangeLayout}
          onChangeDialect={handleChangeDialect}
          onExportJson={handleExportJson}
          onExportYaml={handleExportYaml}
          onImportJson={handleImportJson}
          snapshot={snapshot}
          onOpenBackupWizard={() => setBackupWizardOpen(true)}
          onFillMacroKeys={handleFillMacroKeys}
          onClearSnapshot={handleClearSnapshot}
        />

        {/* Center stage */}
        <main className="flex-1 flex flex-col min-w-0 relative stage-grid overflow-hidden">
          {/* Top floating layer bar & demo pill */}
          <div className="absolute top-4 inset-x-4 z-10 flex flex-col items-center gap-2 pointer-events-none">
            <div className="flex items-center gap-2 pointer-events-auto">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-900/90 backdrop-blur-md border border-zinc-800 shadow-lg">
                <Layers className="w-3.5 h-3.5 text-zinc-500 ml-2 mr-1" />
                {[0, 1, 2].map((idx) => {
                  const layerObj = activeProfile.layers[idx];
                  const active = activeLayer === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveLayer(idx)}
                      title={layerObj?.name || `Layer ${idx + 1}`}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-zinc-950 font-semibold shadow-sm shadow-amber-500/20'
                          : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
                      }`}
                    >
                      Layer {idx + 1}
                    </button>
                  );
                })}
              </div>

              {device && caps.supportsLiveLayerSelect && (
                <button
                  type="button"
                  onClick={handleSelectLiveLayer}
                  disabled={isFlashing}
                  title="Switch the active layer directly on your connected macropad"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-medium bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 hover:text-amber-200 border border-zinc-800 backdrop-blur-md shadow-lg transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3 h-3 text-amber-400" />
                  Switch live
                </button>
              )}
            </div>

            {!device && !demoBannerDismissed && (
              <div className="inline-flex items-center gap-2 pl-3 pr-2 py-1 rounded-full bg-zinc-900/85 backdrop-blur-md border border-zinc-800/90 text-[11px] text-zinc-400 shadow-md pointer-events-auto">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400/80" />
                <span>
                  Demo Mode · Plug in your{' '}
                  <span className="font-mono text-zinc-300">1189:8890</span> pad
                  via USB to flash
                </span>
                <button
                  type="button"
                  onClick={() => setDemoBannerDismissed(true)}
                  className="p-0.5 rounded-full text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
                  aria-label="Dismiss demo mode notice"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {/* Hardware canvas */}
          <div className="flex-1 flex items-center justify-center min-h-0">
            <MacropadCanvas
              profile={activeProfile}
              activeLayer={activeLayer}
              selectedTarget={selectedTarget}
              dirtyKeys={dirtyKeys}
              onPadSyncedKeys={onPadSyncedKeys}
              onSelectTarget={setSelectedTarget}
              onRotate={handleRotate}
            />
          </div>
        </main>

        {/* Right inspector column */}
        <aside className="w-[360px] shrink-0 border-l border-zinc-800/80 bg-zinc-900/50 flex flex-col min-h-0">
          {/* 2-tab bar */}
          <div className="shrink-0 grid grid-cols-2 border-b border-zinc-800/80 bg-zinc-900/80">
            <button
              type="button"
              onClick={() => setRightTab('binding')}
              className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                rightTab === 'binding'
                  ? 'border-amber-500 text-amber-300 bg-zinc-900'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Key Binding
            </button>
            <button
              type="button"
              onClick={() => setRightTab('lighting')}
              className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                rightTab === 'lighting'
                  ? 'border-amber-500 text-amber-300 bg-zinc-900'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Lighting
            </button>
          </div>

          <div className="flex-1 min-h-0">
            {rightTab === 'binding' ? (
              <BindingEditor
                target={selectedTarget}
                action={selectedAction}
                layer={activeLayer}
                dialect={activeProfile.dialect}
                isDirty={isSelectedDirty}
                onPadRecord={selectedOnPadRecord}
                isConnected={Boolean(device)}
                isFlashing={isFlashing}
                onChange={handleChangeAction}
                onRevertToOnPad={handleRevertToOnPad}
                onFlashSingle={handleFlashSingle}
              />
            ) : (
              <LedPanel
                led={activeProfile.led}
                dialect={activeProfile.dialect}
                activeLayer={activeLayer}
                isConnected={Boolean(device)}
                isFlashing={isFlashing}
                onChange={handleChangeLed}
                onApply={handleApplyLed}
              />
            )}
          </div>
        </aside>
      </div>

      {/* Protocol console */}
      <ProtocolConsole
        logs={logs}
        device={device}
        open={consoleOpen}
        onToggle={() => setConsoleOpen((o) => !o)}
        onClear={() => setLogs([])}
        onProbe={handleProbe}
      />

      {/* Modals */}
      <KeyTesterModal
        open={testerOpen}
        selectedTarget={selectedTarget}
        onClose={() => setTesterOpen(false)}
        onAssignToSelected={handleAssignFromTester}
      />

      <BackupWizardModal
        open={backupWizardOpen}
        preset={activePreset}
        initialLayer={activeLayer}
        onClose={() => setBackupWizardOpen(false)}
        onComplete={handleCompleteBackupWizard}
      />

      <FlashModal
        open={flashModalOpen}
        mode={flashMode}
        activeLayer={activeLayer}
        dirtyCount={dirtyKeys.size}
        totalLayerCount={totalLayerCount}
        totalAllCount={totalAllCount}
        device={device}
        dialect={activeProfile.dialect}
        isFlashing={isFlashing}
        progress={flashProgress}
        onModeChange={setFlashMode}
        onConfirm={handleConfirmFlash}
        onClose={() => {
          if (!isFlashing) setFlashModalOpen(false);
        }}
      />

      {/* Floating toast */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className={`fixed left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium shadow-2xl backdrop-blur-md transition-all ${
            consoleOpen ? 'bottom-52' : 'bottom-12'
          } ${
            toast.kind === 'ok'
              ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
              : toast.kind === 'err'
                ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
                : 'bg-zinc-900/95 border-zinc-700/80 text-zinc-200'
          }`}
        >
          {toast.kind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : toast.kind === 'err' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span className="max-w-md truncate">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-1 p-0.5 rounded hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5 opacity-70" />
          </button>
        </div>
      )}
    </div>
  );
}
