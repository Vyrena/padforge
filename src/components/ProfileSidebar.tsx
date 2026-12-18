import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  ScanLine,
  Wand2,
  CheckCircle2,
} from 'lucide-react';
import type { Dialect, FlashedSnapshot, Profile } from '../types/macropad';
import { formatRelativeTime } from '../store/snapshot';
import { DIALECT_CAPS, DIALECT_LIST } from '../protocol/encoders';
import { LAYOUT_PRESETS, getLayoutPreset } from '../protocol/layouts';

export interface ProfileSidebarProps {
  profiles: Profile[];
  activeProfile: Profile;
  onSelectProfile: (id: string) => void;
  onCreateProfile: () => void;
  onDuplicateProfile: () => void;
  onDeleteProfile: (id: string) => void;
  onRenameProfile: (name: string) => void;
  onChangeLayout: (layoutId: string) => void;
  onChangeDialect: (dialect: Dialect) => void;
  onExportJson: () => void;
  onExportYaml: () => void;
  onImportJson: (raw: string) => void;
  snapshot: FlashedSnapshot;
  onOpenBackupWizard: () => void;
  onFillMacroKeys: (knobMode: 'media' | 'macro') => void;
  onClearSnapshot: () => void;
}

export function ProfileSidebar({
  profiles,
  activeProfile,
  onSelectProfile,
  onCreateProfile,
  onDuplicateProfile,
  onDeleteProfile,
  onRenameProfile,
  onChangeLayout,
  onChangeDialect,
  onExportJson,
  onExportYaml,
  onImportJson,
  snapshot,
  onOpenBackupWizard,
  onFillMacroKeys,
  onClearSnapshot,
}: ProfileSidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [editingId]);

  const startRename = (profile: Profile) => {
    setEditingId(profile.id);
    setDraftName(profile.name);
  };

  const commitRename = () => {
    const trimmed = draftName.trim();
    if (editingId === activeProfile.id && trimmed && trimmed !== activeProfile.name) {
      onRenameProfile(trimmed);
    }
    setEditingId(null);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJson(reader.result);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const activePreset = getLayoutPreset(activeProfile.layoutId);
  const activeCaps = DIALECT_CAPS[activeProfile.dialect];

  return (
    <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-800/80 bg-zinc-950/90 flex flex-col">
      {/* Mobile collapse toggle */}
      <button
        type="button"
        onClick={() => setMobileOpen((prev) => !prev)}
        className="lg:hidden w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-zinc-300 hover:bg-zinc-900/70 transition-colors cursor-pointer"
      >
        <span className="truncate">
          Profile: <strong className="text-zinc-100">{activeProfile.name}</strong>
        </span>
        {mobileOpen ? (
          <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
        )}
      </button>

      <div
        className={`${
          mobileOpen ? 'flex' : 'hidden'
        } lg:flex flex-col flex-1 min-h-0 overflow-y-auto`}
      >
        {/* Profiles section */}
        <section className="p-3.5 border-b border-zinc-800/80">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Profiles
            </h2>
            <button
              type="button"
              onClick={onCreateProfile}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-amber-400 hover:bg-amber-500/10 border border-transparent hover:border-amber-500/25 transition-colors cursor-pointer"
              title="Create new blank profile"
            >
              <Plus className="w-3 h-3" />
              <span>New</span>
            </button>
          </div>

          <div className="space-y-1">
            {profiles.map((profile) => {
              const isActive = profile.id === activeProfile.id;
              const isEditing = editingId === profile.id;

              return (
                <div
                  key={profile.id}
                  onClick={() => {
                    if (!isActive) {
                      setEditingId(null);
                      onSelectProfile(profile.id);
                    }
                  }}
                  className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs transition-colors ${
                    isActive
                      ? 'bg-amber-500/10 border-amber-500/35 text-zinc-100'
                      : 'bg-transparent border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 cursor-pointer'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1 flex-1 min-w-0">
                      <input
                        ref={renameInputRef}
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        onBlur={commitRename}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename();
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full min-w-0 px-1.5 py-0.5 rounded bg-zinc-950 border border-amber-400/70 text-xs text-zinc-100 focus:outline-none"
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          e.stopPropagation();
                          commitRename();
                        }}
                        aria-label="Save name"
                        className="p-0.5 rounded text-amber-400 hover:bg-amber-500/15 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span
                        className={`truncate flex-1 ${isActive ? 'font-medium' : ''}`}
                        onDoubleClick={(e) => {
                          if (isActive) {
                            e.stopPropagation();
                            startRename(profile);
                          }
                        }}
                        title={profile.name}
                      >
                        {profile.name}
                      </span>

                      {isActive && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              startRename(profile);
                            }}
                            title="Rename profile"
                            aria-label="Rename profile"
                            className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDuplicateProfile();
                            }}
                            title="Duplicate profile"
                            aria-label="Duplicate profile"
                            className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={profiles.length <= 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteProfile(profile.id);
                            }}
                            title={
                              profiles.length <= 1
                                ? 'Cannot delete the only profile'
                                : 'Delete profile'
                            }
                            aria-label="Delete profile"
                            className="p-1 rounded text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-30 disabled:hover:text-zinc-400 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Hardware Layout section */}
        <section className="p-3.5 border-b border-zinc-800/80 space-y-2">
          <label
            htmlFor="layout-select"
            className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
          >
            Hardware Layout
          </label>
          <select
            id="layout-select"
            value={activeProfile.layoutId}
            onChange={(e) => onChangeLayout(e.target.value)}
            className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500/60 transition-colors cursor-pointer"
          >
            {LAYOUT_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name} ({preset.rows}×{preset.cols}
                {preset.knobs > 0 ? ` + ${preset.knobs}K` : ''})
              </option>
            ))}
          </select>
          <p className="text-[11px] leading-snug text-zinc-500">
            {activePreset.description}
          </p>
        </section>

        {/* Protocol Dialect section */}
        <section className="p-3.5 border-b border-zinc-800/80 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="dialect-select"
              className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
            >
              Protocol Dialect
            </label>
            {!activeCaps.supportsReadProbe && (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-[10px] font-medium text-amber-300"
                title="This firmware cannot read existing keymaps back from hardware."
              >
                <AlertTriangle className="w-2.5 h-2.5" />
                Write-only
              </span>
            )}
          </div>
          <select
            id="dialect-select"
            value={activeProfile.dialect}
            onChange={(e) => onChangeDialect(e.target.value as Dialect)}
            className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono focus:outline-none focus:border-amber-500/60 transition-colors cursor-pointer"
          >
            {DIALECT_LIST.map((caps) => (
              <option key={caps.id} value={caps.id}>
                {caps.label}
              </option>
            ))}
          </select>
          <p className="text-[11px] leading-snug text-zinc-500">
            {activeCaps.subtitle}
          </p>
        </section>

        {/* On Pad Snapshot & Quick Tools */}
        <section className="p-3.5 border-b border-zinc-800/80 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Pad Memory
            </h2>
            {Object.keys(snapshot.slots).length > 0 && (
              <button
                type="button"
                onClick={onClearSnapshot}
                className="text-[10px] text-zinc-500 hover:text-rose-400 cursor-pointer"
                title="Clear locally tracked On Pad snapshot (does not erase your hardware)"
              >
                <span>Clear</span>
              </button>
            )}
          </div>
          <div className="rounded-lg bg-zinc-900/70 border border-zinc-800/80 px-2.5 py-2 text-[11px] space-y-0.5">
            <div className="flex items-center justify-between text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2
                  className={`w-3 h-3 ${
                    Object.keys(snapshot.slots).length > 0
                      ? 'text-emerald-400'
                      : 'text-zinc-600'
                  }`}
                />
                <span>{Object.keys(snapshot.slots).length} slots tracked</span>
              </span>
              <span className="font-mono text-[10px] text-zinc-500">
                {snapshot.deviceKey}
              </span>
            </div>
            <div className="text-[10px] text-zinc-500">
              Updated: {formatRelativeTime(snapshot.updatedAt)}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenBackupWizard}
            className="w-full inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-md text-[11px] font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 hover:bg-emerald-500/20 transition-colors cursor-pointer"
            title="Step through your keys to record what is currently on the pad (no flashing)"
          >
            <ScanLine className="w-3.5 h-3.5" />
            <span>Guided Pad Backup</span>
          </button>
          <button
            type="button"
            onClick={() => onFillMacroKeys('media')}
            className="w-full inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-md text-[11px] font-medium text-amber-200 bg-amber-500/10 border border-amber-500/25 hover:bg-amber-500/20 transition-colors cursor-pointer"
            title="Fill all 3 layers with non-conflicting F13–F24 / Ctrl+Alt+F13–F24 macro host keys (knobs = media)"
          >
            <Wand2 className="w-3.5 h-3.5 text-amber-400" />
            <span>Fill F13–F24 Macro Keys</span>
          </button>
        </section>

        {/* Import / Export section */}
        <section className="p-3.5 space-y-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Import / Export
          </h2>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center justify-center gap-1.5 h-8 px-2 rounded-md text-[11px] font-medium text-zinc-300 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hover:text-zinc-100 transition-colors cursor-pointer"
              title="Export profile as PadForge JSON"
            >
              <Download className="w-3 h-3 text-zinc-400" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={onExportYaml}
              className="inline-flex items-center justify-center gap-1.5 h-8 px-2 rounded-md text-[11px] font-medium text-zinc-300 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hover:text-zinc-100 transition-colors cursor-pointer"
              title="Export as ch57x-keyboard-tool YAML"
            >
              <FileCode2 className="w-3 h-3 text-zinc-400" />
              <span>YAML</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-md text-[11px] font-medium text-zinc-300 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hover:text-zinc-100 transition-colors cursor-pointer"
          >
            <Upload className="w-3 h-3 text-zinc-400" />
            <span>Import JSON…</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </section>

        {/* Safety footer */}
        <footer className="mt-auto p-3.5 border-t border-zinc-800/80 bg-zinc-950/70">
          <div className="flex items-start gap-2 text-[10px] leading-relaxed text-zinc-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500/80 shrink-0 mt-0.5" />
            <span>
              Isolated to <span className="font-mono text-zinc-400">1189 / 514C</span>{' '}
              (<span className="font-mono text-zinc-400">0xFF00</span>). Bootloader{' '}
              <span className="font-mono text-zinc-400">0xEF</span> blocked.
            </span>
          </div>
        </footer>
      </div>
    </aside>
  );
}
