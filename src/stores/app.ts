import { create } from "zustand";
import { toast } from "sonner";
import { api } from "@/services/api";
import type { AppInfo, ConversionCategory, EngineCapabilities, EngineToolStatus, InstallProgress, Settings, UpdateInfo } from "@/types/api";

export type Page = "overview" | ConversionCategory | "history" | "settings" | "about";
export type SettingsSection = "general" | "conversion" | "appearance" | "engine" | "updates" | "privacy";

export const PAGE_ORDER: Page[] = [
  "overview",
  "images",
  "video",
  "audio",
  "documents",
  "data",
  "archives",
  "history",
  "settings",
  "about",
];

export type EngineHealth = "ok" | "warning" | "error" | "unknown";

export function engineHealth(tools: EngineToolStatus[]): EngineHealth {
  if (tools.length === 0) return "unknown";
  if (tools.some((t) => t.required && !t.available)) return "error";
  if (tools.some((t) => !t.available)) return "warning";
  return "ok";
}

interface AppStore {
  page: Page;
  settingsSection: SettingsSection;
  settings: Settings | null;
  info: AppInfo | null;
  update: UpdateInfo | null;
  capabilities: EngineCapabilities | null;
  capabilitiesLoaded: boolean;
  installingEngine: boolean;
  installProgress: Record<string, InstallProgress>;
  shortcutsOpen: boolean;
  historyVersion: number;
  stagedFiles: Partial<Record<ConversionCategory, File[]>>;

  bootstrap: () => Promise<void>;
  navigate: (page: Page, section?: SettingsSection) => void;
  setSettings: (settings: Settings) => void;
  setUpdate: (update: UpdateInfo | null) => void;
  updateSettings: (patch: Partial<Settings>) => Promise<boolean>;
  setCapabilities: (caps: EngineCapabilities) => void;
  refreshCapabilities: () => Promise<void>;
  installTools: (tools?: string[]) => Promise<void>;
  setInstallProgress: (progress: InstallProgress) => void;
  setShortcutsOpen: (open: boolean) => void;
  bumpHistory: () => void;
  stageFilesForCategory: (category: ConversionCategory, files: File[]) => void;
  consumeStagedFiles: (category: ConversionCategory) => File[];
}

export const useApp = create<AppStore>((set, get) => ({
  page: "overview",
  settingsSection: "general",
  settings: null,
  info: null,
  update: null,
  capabilities: null,
  capabilitiesLoaded: false,
  installingEngine: false,
  installProgress: {},
  shortcutsOpen: false,
  historyVersion: 0,
  stagedFiles: {},

  bootstrap: async () => {
    const [settings, info, capabilities] = await Promise.all([
      api.settingsGet(),
      api.appInfo(),
      api.capabilities(),
    ]);
    void api.setUpdateMode(settings.updateMode ?? "auto");
    set({ settings, info, capabilities, capabilitiesLoaded: true });
  },

  navigate: (page, section) =>
    set((s) => ({
      page,
      settingsSection: section ?? s.settingsSection,
    })),

  setSettings: (settings) => set({ settings }),
  setUpdate: (update) => set({ update }),

  updateSettings: async (patch) => {
    try {
      const next = await api.settingsUpdate(patch);
      if (patch.updateMode) void api.setUpdateMode(patch.updateMode);
      set({ settings: next });
      return true;
    } catch (e) {
      toast.error("Could not save setting", { description: (e as { message?: string }).message });
      return false;
    }
  },

  setCapabilities: (capabilities) => set({ capabilities, capabilitiesLoaded: true }),

  refreshCapabilities: async () => {
    try {
      const capabilities = await api.refreshCapabilities();
      set({ capabilities, capabilitiesLoaded: true });
    } catch (e) {
      toast.error("Could not refresh engine status", { description: (e as { message?: string }).message });
    }
  },

  installTools: async (tools?: string[]) => {
    const targetIds =
      tools && tools.length > 0
        ? tools
        : (get().capabilities?.tools ?? []).filter((t) => t.installable && !t.available).map((t) => t.id);
    const seed: Record<string, InstallProgress> = {};
    for (const id of targetIds) {
      const key = id === "ffprobe" ? "ffmpeg" : id;
      seed[key] = { toolId: key, stage: "resolving", downloaded: 0, total: null };
    }
    set({ installingEngine: true, installProgress: seed });

    const poller = window.setInterval(() => {
      api
        .installStatus()
        .then((st) => {
          if (Object.keys(st.progress).length > 0) {
            set((s) => ({ installProgress: { ...s.installProgress, ...st.progress } }));
          }
        })
        .catch(() => undefined);
    }, 250);

    try {
      const capabilities = await api.installTools(tools);
      set({ capabilities, capabilitiesLoaded: true });
      toast.success("Engine components installed");
    } catch (e) {
      toast.error("Could not install engine component", { description: (e as { message?: string }).message });
    } finally {
      window.clearInterval(poller);
      set({ installingEngine: false });
    }
  },

  setInstallProgress: (progress) =>
    set((s) => ({ installProgress: { ...s.installProgress, [progress.toolId]: progress } })),

  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),

  bumpHistory: () => set((s) => ({ historyVersion: s.historyVersion + 1 })),

  stageFilesForCategory: (category, files) =>
    set((s) => ({
      stagedFiles: {
        ...s.stagedFiles,
        [category]: [...(s.stagedFiles[category] ?? []), ...files],
      },
      page: category,
    })),

  consumeStagedFiles: (category) => {
    const files = get().stagedFiles[category] ?? [];
    if (files.length === 0) return [];
    set((s) => {
      const next = { ...s.stagedFiles };
      delete next[category];
      return { stagedFiles: next };
    });
    return files;
  },
}));
