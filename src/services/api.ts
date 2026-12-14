import { invoke } from "@tauri-apps/api/core";
import pkg from "../../package.json";
import { isTauriRuntime } from "@/lib/utils";
import type {
  AppError,
  AppInfo,
  ConversionCategory,
  ConversionJob,
  ConversionOptions,
  EngineCapabilities,
  HistoryPage,
  HistorySort,
  HistoryStats,
  InstallProgress,
  Settings,
  UpdateInfo,
  UpdateMode,
} from "@/types/api";

let apiBasePromise: Promise<string> | null = null;
let resolvedApiBase = "";

export function getApiBase(): Promise<string> {
  if (!apiBasePromise) {
    apiBasePromise = (async () => {
      if (!isTauriRuntime()) return "";
      const url = await invoke<string | null>("app_backend_url");
      resolvedApiBase = url ? url.replace(/\/+$/, "") : "";
      return resolvedApiBase;
    })().catch((err: unknown) => {
      apiBasePromise = null;
      const message = typeof err === "string" ? err : err instanceof Error ? err.message : "Local conversion engine failed to start.";
      throw { message } satisfies AppError;
    });
  }
  return apiBasePromise;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const base = await getApiBase();
  const res = await fetch(`${base}${url}`, init);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code: string | undefined;
    try {
      const body = (await res.json()) as { error?: string; message?: string; code?: string };
      message = body.error ?? body.message ?? message;
      code = body.code;
    } catch {
      const text = await res.text().catch(() => "");
      if (text) message = text;
    }
    const err: AppError = { message, code };
    throw err;
  }
  return (await res.json()) as T;
}

export interface HistoryQueryParams {
  search?: string | null;
  category?: ConversionCategory | null;
  status?: string | null;
  sort?: HistorySort;
  limit?: number;
  offset?: number;
}

export const api = {
  appInfo(): Promise<AppInfo> {
    return request<AppInfo>("/api/info");
  },

  capabilities(): Promise<EngineCapabilities> {
    return request<EngineCapabilities>("/api/capabilities");
  },

  refreshCapabilities(): Promise<EngineCapabilities> {
    return request<EngineCapabilities>("/api/capabilities/refresh", { method: "POST" });
  },

  installStatus(): Promise<{ installing: boolean; progress: Record<string, InstallProgress> }> {
    return request<{ installing: boolean; progress: Record<string, InstallProgress> }>("/api/capabilities/install-status");
  },

  installTools(tools?: string[]): Promise<EngineCapabilities> {
    return request<EngineCapabilities>("/api/capabilities/install", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tools }),
    });
  },

  settingsGet(): Promise<Settings> {
    return request<Settings>("/api/settings");
  },

  settingsUpdate(patch: Partial<Settings>): Promise<Settings> {
    return request<Settings>("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  },

  settingsReset(): Promise<Settings> {
    return request<Settings>("/api/settings/reset", { method: "POST" });
  },

  jobsList(): Promise<ConversionJob[]> {
    return request<ConversionJob[]>("/api/jobs");
  },

  async convertFile(
    file: File,
    category: ConversionCategory,
    targetFormat: string,
    options: ConversionOptions,
  ): Promise<ConversionJob> {
    const form = new FormData();
    form.append("file", file, file.name);
    form.append("category", category);
    form.append("targetFormat", targetFormat);
    form.append("options", JSON.stringify(options));
    return request<ConversionJob>("/api/convert", { method: "POST", body: form });
  },

  jobCancel(id: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/jobs/${encodeURIComponent(id)}/cancel`, { method: "POST" });
  },

  jobRemove(id: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/jobs/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  jobsClearFinished(): Promise<{ removed: number }> {
    return request<{ removed: number }>("/api/jobs/clear-finished", { method: "POST" });
  },

  historyStats(): Promise<HistoryStats> {
    return request<HistoryStats>("/api/history/stats");
  },

  historyQuery(params: HistoryQueryParams): Promise<HistoryPage> {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.category) qs.set("category", params.category);
    if (params.status) qs.set("status", params.status);
    if (params.sort) qs.set("sort", params.sort);
    if (params.limit != null) qs.set("limit", String(params.limit));
    if (params.offset != null) qs.set("offset", String(params.offset));
    return request<HistoryPage>(`/api/history?${qs.toString()}`);
  },

  historyDelete(ids: string[], deleteFiles: boolean): Promise<{ entries: number; files: number }> {
    return request<{ entries: number; files: number }>("/api/history/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, deleteFiles }),
    });
  },

  historyClear(): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>("/api/history/clear", { method: "POST" });
  },

  clearTempFiles(): Promise<{ freedBytes: number }> {
    return request<{ freedBytes: number }>("/api/storage/clear-temp", { method: "POST" });
  },

  openOutputFolder(): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>("/api/storage/open-output-folder", { method: "POST" });
  },

  fileOpen(id: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/files/${encodeURIComponent(id)}/open`, { method: "POST" });
  },

  fileReveal(id: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/files/${encodeURIComponent(id)}/reveal`, { method: "POST" });
  },

  downloadUrl(id: string): string {
    return `${resolvedApiBase}/api/files/${encodeURIComponent(id)}/download`;
  },

  async checkAppUpdate(now: boolean): Promise<UpdateInfo> {
    if (!isTauriRuntime()) {
      return {
        available: false,
        currentVersion: pkg.version,
        version: null,
        notes: null,
        date: null,
        checked: false,
        ready: false,
        installable: false,
        configured: false,
      };
    }
    return invoke<UpdateInfo>("app_check_update", { now });
  },

  async installAppUpdate(): Promise<void> {
    if (!isTauriRuntime()) {
      throw { message: "Updates can only be installed from the desktop application." } satisfies AppError;
    }
    await invoke("app_install_update");
  },

  async setUpdateMode(mode: UpdateMode): Promise<void> {
    if (!isTauriRuntime()) return;
    await invoke("app_set_update_mode", { mode }).catch(() => undefined);
  },
};
