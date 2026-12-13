import { useEffect, useRef } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { toast } from "sonner";
import { t } from "@/i18n";
import { api, getApiBase } from "@/services/api";
import { isTauriRuntime, lighten, oledPalette, readableTextOn } from "@/lib/utils";
import { PAGE_ORDER, useApp } from "@/stores/app";
import { useJobs } from "@/stores/jobs";
import type { ConversionJob, EngineCapabilities, InstallProgress, Settings, UpdateInfo } from "@/types/api";

/** Subscribes to live server-sent conversion events and loads the initial job list. */
export function useBackendEvents() {
  useEffect(() => {
    let closed = false;
    let source: EventSource | null = null;

    api
      .jobsList()
      .then((jobs) => useJobs.getState().setJobs(jobs))
      .catch(() => useJobs.getState().setJobs([]));

    void getApiBase()
      .then((base) => {
        if (closed) return;
        source = new EventSource(`${base}/api/events`);

        source.addEventListener("job", (ev) => {
          try {
            const job = JSON.parse((ev as MessageEvent<string>).data) as ConversionJob;
            useJobs.getState().upsertJob(job);
          } catch {
            // Ignore malformed event payloads
          }
        });

        source.addEventListener("jobs", (ev) => {
          try {
            const jobs = JSON.parse((ev as MessageEvent<string>).data) as ConversionJob[];
            useJobs.getState().setJobs(jobs);
          } catch {
            // Ignore malformed event payloads
          }
        });

        source.addEventListener("history", () => {
          useApp.getState().bumpHistory();
          api
            .jobsList()
            .then((jobs) => useJobs.getState().setJobs(jobs))
            .catch(() => undefined);
        });

        source.addEventListener("settings", (ev) => {
          try {
            const settings = JSON.parse((ev as MessageEvent<string>).data) as Settings;
            useApp.getState().setSettings(settings);
          } catch {
            // Ignore malformed event payloads
          }
        });

        source.addEventListener("installProgress", (ev) => {
          try {
            const progress = JSON.parse((ev as MessageEvent<string>).data) as InstallProgress;
            useApp.getState().setInstallProgress(progress);
          } catch {
            // Ignore malformed event payloads
          }
        });

        source.addEventListener("capabilities", (ev) => {
          try {
            const caps = JSON.parse((ev as MessageEvent<string>).data) as EngineCapabilities;
            useApp.getState().setCapabilities(caps);
          } catch {
            // Ignore malformed event payloads
          }
        });
      })
      .catch(() => undefined);

    return () => {
      closed = true;
      source?.close();
    };
  }, []);
}

/** Applies theme, accent, density and motion preferences to the document root. */
export function useAppearance(settings: Settings | null) {
  useEffect(() => {
    if (!settings) return;
    const root = document.documentElement;
    root.classList.toggle("theme-oled", settings.theme === "oled");
    root.classList.toggle("theme-dark", settings.theme === "dark");
    root.classList.toggle("density-compact", settings.density === "compact");
    root.classList.toggle("no-motion", !settings.animations);
    root.style.setProperty("--dl-accent", settings.accentColor);
    root.style.setProperty("--dl-accent-hover", lighten(settings.accentColor, 0.28));
    root.style.setProperty("--dl-accent-fg", readableTextOn(settings.accentColor));
    for (const [name, value] of Object.entries(oledPalette(settings.oledBackground))) {
      if (settings.theme === "oled") root.style.setProperty(name, value);
      else root.style.removeProperty(name);
    }
  }, [settings]);

  const native = settings?.nativeWindowFrame;
  useEffect(() => {
    if (native == null || !isTauriRuntime()) return;
    void getCurrentWindow().setDecorations(native).catch(() => undefined);
  }, [native]);
}

/** Global keyboard shortcuts for navigation and settings. */
export function useGlobalShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      const mod = e.ctrlKey || e.metaKey;
      const { navigate, setShortcutsOpen } = useApp.getState();
      if (mod && !e.shiftKey && !e.altKey && /^[1-9]$/.test(e.key)) {
        e.preventDefault();
        const page = PAGE_ORDER[Number(e.key) - 1];
        if (page) navigate(page);
      } else if (mod && e.key === ",") {
        e.preventDefault();
        navigate("settings");
      } else if (!typing && !mod && e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Follows the Tauri background updater and shows update toast notifications. */
export function useUpdateNotifications() {
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (!isTauriRuntime()) return;
    const show = (u: UpdateInfo) => {
      useApp.getState().setUpdate(u);
      if (!u.available || !u.version) return;
      const key = `${u.version}:${u.ready}`;
      if (announced.current === key) return;
      const view = () => useApp.getState().navigate("settings", "updates");
      if (u.ready) {
        announced.current = key;
        toast(t("DarkConverter {version} is ready", { version: u.version }), {
          description: t("It installs when you close DarkConverter, or restart now."),
          duration: 15_000,
          action: {
            label: t("Restart now"),
            onClick: () =>
              void api.installAppUpdate().catch((e: { message?: string }) => toast.error(t("Update failed"), { description: e.message })),
          },
        });
      } else if (useApp.getState().settings?.updateMode !== "auto" || !u.installable) {
        announced.current = key;
        toast(t("DarkConverter {version} is available", { version: u.version }), {
          action: { label: t("View"), onClick: view },
        });
      }
    };
    const unlisten = listen<UpdateInfo>("updater:status", (e) => show(e.payload));
    api
      .checkAppUpdate(false)
      .then(show)
      .catch(() => undefined);
    return () => void unlisten.then((fn) => fn()).catch(() => undefined);
  }, []);
}
