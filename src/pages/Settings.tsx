import { useId, useState, type ReactNode } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import { toast } from "sonner";
import {
  Brush,
  CircleArrowUp,
  Cpu,
  Download,
  ExternalLink,
  FileCog,
  FolderOpen,
  Loader2,
  RefreshCw,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { Changelog } from "@/pages/About";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Badge, Card, Progress, Segmented, Switch, Tooltip } from "@/components/ui/controls";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/overlays";
import { Select } from "@/components/ui/select";
import { resolveLanguage, useT } from "@/i18n";
import { formatBytes } from "@/lib/format";
import { AUDIO_BITRATES } from "@/lib/formats";
import { cn, isTauriRuntime, isValidOledBackground } from "@/lib/utils";
import { api } from "@/services/api";
import { useApp, type SettingsSection } from "@/stores/app";
import type { EngineToolStatus, LanguagePreference, Settings } from "@/types/api";

const SECTION_META: { id: SettingsSection; label: string; icon: LucideIcon }[] = [
  { id: "general", label: "General", icon: SlidersHorizontal },
  { id: "conversion", label: "Conversion", icon: Wrench },
  { id: "appearance", label: "Appearance", icon: Brush },
  { id: "engine", label: "Engine", icon: Cpu },
  { id: "updates", label: "Updates", icon: CircleArrowUp },
  { id: "privacy", label: "Privacy", icon: Shield },
];

function Row({ label, description, children, htmlFor }: { label: string; description?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex items-center justify-between gap-6 px-5 py-4">
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-fg">
          {label}
        </label>
        {description ? <div className="mt-0.5 text-xs leading-relaxed text-fg-2">{description}</div> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      {title ? <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-fg-2 uppercase">{title}</h2> : null}
      <Card className="divide-y divide-line">{children}</Card>
    </section>
  );
}

function ToggleSetting({ label, description, value, onChange }: { label: string; description?: ReactNode; value: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <Row label={label} description={description} htmlFor={id}>
      <Switch id={id} checked={value} onCheckedChange={onChange} />
    </Row>
  );
}

function OutputFolderPicker({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const t = useT();
  const [draft, setDraft] = useState<string | null>(null);
  const current = draft ?? value;

  const commit = () => {
    const trimmed = current.trim();
    setDraft(null);
    if (trimmed && trimmed !== value) onChange(trimmed);
  };

  const browse = async () => {
    if (!isTauriRuntime()) return;
    try {
      const picked = await openDialog({ directory: true, multiple: false, defaultPath: value || undefined });
      if (typeof picked === "string" && picked.trim()) {
        setDraft(null);
        onChange(picked);
      }
    } catch (e) {
      toast.error("Could not open folder picker", { description: (e as { message?: string }).message });
    }
  };

  return (
    <div className="flex gap-2">
      <Input
        className="font-mono"
        value={current}
        aria-label={t("Default output folder")}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
      />
      {isTauriRuntime() ? (
        <Button variant="secondary" onClick={() => void browse()}>
          {t("Browse")}
        </Button>
      ) : null}
      <Button
        variant="ghost"
        aria-label={t("Open output folder")}
        onClick={() =>
          api
            .openOutputFolder()
            .catch((e: { message?: string }) => toast.error("Could not open folder", { description: e.message }))
        }
      >
        <FolderOpen />
      </Button>
    </div>
  );
}

function General({ s, set }: { s: Settings; set: (p: Partial<Settings>) => Promise<boolean> }) {
  const t = useT();
  const it = resolveLanguage(s.language) === "it";

  return (
    <>
      <Group title={t("Queue & Files")}>
        <div className="px-5 py-4">
          <div className="text-[13px] font-medium">{t("Default output folder")}</div>
          <div className="mt-0.5 mb-3 text-xs leading-relaxed text-fg-2">
            {t("Converted files are saved directly to this folder on your computer.")}
          </div>
          <OutputFolderPicker value={s.outputDir} onChange={(outputDir) => void set({ outputDir })} />
        </div>
        <Row
          label={t("Concurrent conversions")}
          description={t("How many files convert at the same time. 1–2 keeps the PC quiet and responsive; 4–6 is faster on multi-core CPUs for large batches.")}
        >
          <Select
            aria-label={t("Concurrent conversions")}
            className="w-40"
            value={String(s.maxConcurrentConversions)}
            onValueChange={(v) => void set({ maxConcurrentConversions: Number(v) })}
            options={[
              { value: "1", label: it ? "1 · Silenzioso" : "1 · Quiet", description: it ? "Un file alla volta · uso CPU minimo" : "One file at a time · lowest CPU load" },
              { value: "2", label: it ? "2 · Consigliato" : "2 · Recommended", description: it ? "Ottimo equilibrio tra velocità e reattività" : "Balanced speed and responsiveness" },
              { value: "3", label: "3", description: it ? "Più veloce su batch medi" : "Faster for medium batches" },
              { value: "4", label: it ? "4 · Veloce" : "4 · Fast", description: it ? "Sfrutta CPU multi-core · più carico" : "Uses multi-core CPUs · higher load" },
              { value: "6", label: it ? "6 · Massimo" : "6 · Maximum", description: it ? "Massima velocità su PC potenti" : "Peak throughput on high-core CPUs" },
            ]}
          />
        </Row>
        <Row
          label={t("When an output file exists")}
          description={t("Decide whether to keep previous conversions safely by adding (1), (2)… or replace the existing file.")}
        >
          <Select
            aria-label={t("When an output file exists")}
            className="w-52"
            value={s.duplicatePolicy}
            onValueChange={(duplicatePolicy) => void set({ duplicatePolicy })}
            options={[
              {
                value: "rename",
                label: it ? "Mantieni entrambi (rinomina)" : "Keep both (rename)",
                description: it ? "Aggiunge (1), (2)… e non sovrascrive mai file esistenti" : "Adds (1), (2)… and never overwrites existing files",
              },
              {
                value: "overwrite",
                label: it ? "Sovrascrivi" : "Overwrite",
                description: it ? "Sostituisce direttamente il file con lo stesso nome" : "Replaces any existing file with the same name",
              },
            ]}
          />
        </Row>
        <ToggleSetting
          label={t("Clean temporary files automatically")}
          description={t("Deletes intermediate upload and extraction buffers as soon as each conversion finishes (recommended to save disk space).")}
          value={s.autoClearTempOnComplete}
          onChange={(autoClearTempOnComplete) => void set({ autoClearTempOnComplete })}
        />
      </Group>

      <Group title={t("Application")}>
        <Row
          label={t("Language")}
          description={t("Interface language for menus, labels and hints. System default follows your operating system.")}
        >
          <Select<LanguagePreference>
            aria-label={t("Language")}
            className="w-48"
            value={s.language ?? "system"}
            onValueChange={(language) => void set({ language })}
            options={[
              { value: "system", label: t("System default"), description: it ? "Segue la lingua del sistema operativo" : "Matches your OS language" },
              { value: "en", label: "English", description: "English interface" },
              { value: "it", label: "Italiano", description: "Interfaccia in italiano" },
            ]}
          />
        </Row>
        {isTauriRuntime() ? (
          <ToggleSetting
            label={t("Use the system window frame")}
            description={t("Replaces DarkConverter's custom title bar with your OS window border. Useful on tiling Linux window managers.")}
            value={s.nativeWindowFrame}
            onChange={(nativeWindowFrame) => {
              void set({ nativeWindowFrame }).then(async (ok) => {
                if (ok) await getCurrentWindow().setDecorations(nativeWindowFrame);
              });
            }}
          />
        ) : null}
        <ToggleSetting
          label={t("Confirm before closing during conversions")}
          description={t("Prevents accidentally cancelling active conversions if you close the window.")}
          value={s.confirmExitWithActiveJobs}
          onChange={(confirmExitWithActiveJobs) => void set({ confirmExitWithActiveJobs })}
        />
      </Group>
    </>
  );
}

function Conversion({ s, set }: { s: Settings; set: (p: Partial<Settings>) => Promise<boolean> }) {
  const t = useT();
  const it = resolveLanguage(s.language) === "it";

  return (
    <Group title={t("Default conversion presets")}>
      <Row
        label={t("Default image quality")}
        description={t("Starting quality for JPG, WEBP and AVIF. 85% is the sweet spot (~50% smaller than 100% with virtually identical look).")}
      >
        <Select
          aria-label={t("Default image quality")}
          className="w-48"
          value={String(s.defaultImageQuality)}
          onValueChange={(v) => void set({ defaultImageQuality: Number(v) })}
          options={[
            { value: "100", label: it ? "100% · Massima" : "100% · Maximum", description: it ? "File molto grandi · quasi nessuna compressione" : "Largest files · minimal compression" },
            { value: "90", label: it ? "90% · Alta" : "90% · High", description: it ? "Dettagli nitidi · ~30% più leggero del 100%" : "Crisp detail · ~30% smaller than 100%" },
            { value: "85", label: it ? "85% · Bilanciata" : "85% · Balanced", description: it ? "Consigliata · ~50% più leggero con resa identica" : "Recommended · ~50% smaller, nearly identical" },
            { value: "75", label: "75% · Web", description: it ? "Ottimo per siti e invio rapido · ~65% più leggero" : "Great for web & sharing · ~65% smaller" },
            { value: "60", label: it ? "60% · Compatta" : "60% · Compact", description: it ? "Peso minimo · leggera perdita di dettaglio" : "Smallest size · softer fine detail" },
          ]}
        />
      </Row>
      <Row
        label={t("Default video quality (CRF)")}
        description={t("Starting CRF for video transcoding. 18 = near-lossless (large), 23 = balanced default, 28 = compact (~50% smaller).")}
      >
        <Select
          aria-label={t("Default video quality (CRF)")}
          className="w-48"
          value={String(s.defaultVideoCrf)}
          onValueChange={(v) => void set({ defaultVideoCrf: Number(v) })}
          options={[
            { value: "18", label: it ? "CRF 18 · Alta" : "CRF 18 · High", description: it ? "Quasi indistinguibile dall'originale · ~2× più pesante" : "Visually lossless · ~2× larger than CRF 23" },
            { value: "23", label: it ? "CRF 23 · Bilanciata" : "CRF 23 · Balanced", description: it ? "Standard FFmpeg · miglior equilibrio qualità/peso" : "FFmpeg standard · best quality-to-size ratio" },
            { value: "28", label: it ? "CRF 28 · Compatta" : "CRF 28 · Compact", description: it ? "Circa metà peso · ideale per chat ed email" : "Roughly half the size · ideal for sharing" },
          ]}
        />
      </Row>
      <Row
        label={t("Default audio bitrate")}
        description={t("Starting bitrate for MP3, AAC, OGG and M4A. 192 kbps is transparent for most music; 320 kbps is maximum MP3; 128 kbps is compact.")}
      >
        <Select
          aria-label={t("Default audio bitrate")}
          className="w-48"
          value={String(s.defaultAudioBitrate)}
          onValueChange={(v) => void set({ defaultAudioBitrate: Number(v) })}
          options={AUDIO_BITRATES.map((b) => ({
            value: String(b),
            label: `${b} kbps`,
            description:
              b === 320
                ? it ? "Massimo MP3 (~2,4 MB/min)" : "Max MP3 fidelity (~2.4 MB/min)"
                : b === 192
                  ? it ? "Consigliato per musica (~1,4 MB/min)" : "Recommended for music (~1.4 MB/min)"
                  : b === 128
                    ? it ? "Compatto (~1 MB/min)" : "Compact (~1 MB/min)"
                    : b <= 96
                      ? it ? "Voce / podcast (~0,5–0,7 MB/min)" : "Voice / podcasts (~0.5–0.7 MB/min)"
                      : it ? "Alta qualità (~1,9 MB/min)" : "High fidelity (~1.9 MB/min)",
          }))}
        />
      </Row>
      <Row
        label={t("Default archive compression")}
        description={t("Starting level for ZIP, GZ and 7Z. Normal balances speed and size; Store is instant with no compression; Maximum is slowest and smallest.")}
      >
        <Select
          aria-label={t("Default archive compression")}
          className="w-48"
          value={s.defaultArchiveLevel}
          onValueChange={(defaultArchiveLevel) => void set({ defaultArchiveLevel })}
          options={[
            { value: "store", label: it ? "Store (istantaneo)" : "Store (instant)", description: it ? "Nessuna compressione · 0% riduzione" : "No compression · 0% size reduction" },
            { value: "fast", label: it ? "Veloce" : "Fast", description: it ? "Basso uso CPU · risparmio moderato" : "Low CPU · moderate savings" },
            { value: "normal", label: it ? "Normale" : "Normal", description: it ? "Consigliato · equilibrio velocità/peso" : "Recommended · balanced speed & size" },
            { value: "maximum", label: it ? "Massima" : "Maximum", description: it ? "Più lento · file più piccolo possibile" : "Slowest · smallest output file" },
          ]}
        />
      </Row>
    </Group>
  );
}

const OLED_BACKGROUNDS = [
  { value: "#000000", name: "Pure black" },
  { value: "#04060E", name: "Midnight" },
  { value: "#0A0510", name: "Plum" },
  { value: "#030A06", name: "Forest" },
  { value: "#0E0505", name: "Ember" },
  { value: "#0C0C0E", name: "Graphite" },
];

const ACCENTS = ["#8B5CF6", "#6366F1", "#3B82F6", "#06B6D4", "#10B981", "#EAB308", "#F97316", "#EC4899"];

function OledBackgroundPicker({ s, set }: { s: Settings; set: (p: Partial<Settings>) => Promise<boolean> }) {
  const t = useT();
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? s.oledBackground;
  const current = s.oledBackground.toUpperCase();
  const invalid = draft != null && draft.length === 7 && !isValidOledBackground(draft);

  const commit = () => {
    if (draft == null) return;
    setDraft(null);
    const next = draft.toUpperCase();
    if (next === current) return;
    if (isValidOledBackground(next)) void set({ oledBackground: next });
    else toast.error("Choose a darker color", { description: "The background must stay very dark so text remains readable." });
  };

  return (
    <div className="px-5 py-4">
      <div className="text-[13px] font-medium">{t("Background")}</div>
      <div className="mt-0.5 text-xs text-fg-2">
        {t("The base color of the OLED theme. Cards, borders and menus are derived from it. Pure black turns pixels off on OLED displays.")}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {OLED_BACKGROUNDS.map((option) => {
          const selected = current === option.value;
          return (
            <Tooltip key={option.value} content={`${t(option.name)} · ${option.value}`}>
              <button
                type="button"
                aria-label={`${t(option.name)} background`}
                aria-pressed={selected}
                onClick={() => void set({ oledBackground: option.value })}
                className={cn(
                  "size-8 rounded-lg border-2 transition-transform hover:scale-110",
                  selected ? "border-accent-hover" : "border-line-strong",
                )}
                style={{ background: option.value }}
              />
            </Tooltip>
          );
        })}
        <Input
          aria-label="Custom background color"
          aria-invalid={invalid}
          className="ml-2 w-28 font-mono uppercase"
          value={value}
          maxLength={7}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && commit()}
        />
        {current !== "#000000" ? (
          <Button size="sm" variant="ghost" onClick={() => void set({ oledBackground: "#000000" })}>
            {t("Reset")}
          </Button>
        ) : null}
      </div>
      {invalid ? <p className="mt-2 text-xs text-danger">{t("This color is too bright for the OLED theme.")}</p> : null}
    </div>
  );
}

function Appearance({ s, set }: { s: Settings; set: (p: Partial<Settings>) => Promise<boolean> }) {
  const t = useT();
  const it = resolveLanguage(s.language) === "it";
  const [hexDraft, setHex] = useState<string | null>(null);
  const hex = hexDraft ?? s.accentColor;

  return (
    <>
      <Group title={t("Theme")}>
        <Row
          label={t("Theme")}
          description={t("OLED black uses pure #000000 surfaces (turns pixels off on OLED screens); Dark uses softer charcoal gray (#0B0B0D) for lower contrast.")}
        >
          <Segmented
            aria-label={t("Theme")}
            size="sm"
            value={s.theme}
            onValueChange={(theme) => void set({ theme })}
            options={[
              { value: "oled", label: t("OLED black") },
              { value: "dark", label: t("Dark") },
            ]}
          />
        </Row>
        {s.theme === "oled" ? <OledBackgroundPicker s={s} set={set} /> : null}
        <div className="px-5 py-4">
          <div className="text-[13px] font-medium">{t("Accent color")}</div>
          <div className="mt-0.5 text-xs text-fg-2">
            {t("Highlights active buttons, progress bars and the selected navigation item.")}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {ACCENTS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Accent ${c}`}
                aria-pressed={s.accentColor.toUpperCase() === c}
                onClick={() => void set({ accentColor: c })}
                className={cn(
                  "size-7 rounded-full border-2 transition-transform hover:scale-110",
                  s.accentColor.toUpperCase() === c ? "border-white" : "border-transparent",
                )}
                style={{ background: c }}
              />
            ))}
            <Input
              aria-label="Custom accent color"
              className="ml-2 w-28 font-mono uppercase"
              value={hex}
              maxLength={7}
              onChange={(e) => setHex(e.target.value)}
              onBlur={() => {
                setHex(null);
                if (/^#[0-9a-f]{6}$/i.test(hex) && hex.toUpperCase() !== s.accentColor.toUpperCase()) {
                  void set({ accentColor: hex.toUpperCase() });
                }
              }}
            />
            {s.accentColor.toUpperCase() !== "#8B5CF6" ? (
              <Button size="sm" variant="ghost" onClick={() => void set({ accentColor: "#8B5CF6" })}>
                {t("Reset")}
              </Button>
            ) : null}
          </div>
        </div>
      </Group>

      <Group title={t("Layout")}>
        <Row
          label={t("Sidebar")}
          description={t("Remember state keeps your manual toggle; Collapse automatically shrinks to icons on narrow windows (< 1100 px).")}
        >
          <Select
            aria-label={t("Sidebar")}
            className="w-52"
            value={s.sidebarBehavior}
            onValueChange={(sidebarBehavior) => void set({ sidebarBehavior })}
            options={[
              { value: "remember", label: it ? "Ricorda stato" : "Remember state", description: it ? "Resta aperta o chiusa come decidi tu" : "Stays expanded or collapsed as you set it" },
              { value: "auto", label: it ? "Comprimi automaticamente" : "Collapse automatically", description: it ? "Si riduce a icone sotto i 1100 px" : "Shrinks to icons below 1100 px width" },
            ]}
          />
        </Row>
        {s.sidebarBehavior === "remember" ? (
          <ToggleSetting
            label={t("Collapse sidebar")}
            description={t("Shows only icons (60 px wide) instead of full labels (228 px wide) to maximize workspace room.")}
            value={s.sidebarCollapsed}
            onChange={(sidebarCollapsed) => void set({ sidebarCollapsed })}
          />
        ) : null}
        <Row
          label={t("Interface density")}
          description={t("Comfortable (14 px) has generous spacing; Compact (13 px) fits more files and settings on screen at once.")}
        >
          <Segmented
            aria-label={t("Interface density")}
            size="sm"
            value={s.density}
            onValueChange={(density) => void set({ density })}
            options={[
              { value: "comfortable", label: t("Comfortable") },
              { value: "compact", label: t("Compact") },
            ]}
          />
        </Row>
        <ToggleSetting
          label={t("Animations")}
          description={t("Smooth hover, sidebar and dialog transitions. Turning off makes UI switches instantaneous (OS reduced-motion is always honored).")}
          value={s.animations}
          onChange={(animations) => void set({ animations })}
        />
      </Group>
    </>
  );
}

function stageLabel(stage: string, it: boolean): string {
  const map: Record<string, [string, string]> = {
    resolving: ["Finding latest release", "Ricerca ultima versione"],
    downloading: ["Downloading", "Download in corso"],
    extracting: ["Extracting binaries", "Estrazione binari"],
    validating: ["Validating", "Verifica"],
    done: ["Installed", "Installato"],
    failed: ["Failed", "Fallito"],
  };
  const pair = map[stage];
  return pair ? (it ? pair[1] : pair[0]) : stage;
}

function ToolCard({ tool, it }: { tool: EngineToolStatus; it: boolean }) {
  const t = useT();
  const installing = useApp((s) => s.installingEngine);
  const installTools = useApp((s) => s.installTools);
  const progress = useApp((s) => s.installProgress[tool.id === "ffprobe" ? "ffmpeg" : tool.id]);
  const fraction = progress?.total ? progress.downloaded / progress.total : null;

  return (
    <div className="px-5 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-medium text-fg">{tool.name}</span>
            {tool.available ? (
              <Badge tone="success">{t("Available")}</Badge>
            ) : (
              <Badge tone={tool.required ? "danger" : "warning"}>{tool.required ? t("Missing") : t("Optional")}</Badge>
            )}
            <Badge>
              {tool.source === "bundled"
                ? t("Bundled")
                : tool.source === "managed"
                  ? t("Managed")
                  : tool.source === "system"
                    ? t("System")
                    : t("Not installed")}
            </Badge>
          </div>
          <div className="mt-1 text-xs text-fg-2">{t(tool.description)}</div>
          {tool.note ? <div className="mt-1 text-xs text-muted">{t(tool.note)}</div> : null}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
          <div className="max-w-[240px] truncate font-mono text-[12px] text-fg" data-selectable title={tool.version ?? undefined}>
            {tool.version ?? "—"}
          </div>
          {!tool.available && tool.installable ? (
            <Button size="sm" variant="secondary" disabled={installing} onClick={() => void installTools([tool.id])}>
              {installing ? <Loader2 className="animate-spin" /> : <Download />} {it ? "Installa" : "Install"}
            </Button>
          ) : null}
        </div>
      </div>
      {tool.path ? (
        <div className="mt-2 truncate font-mono text-[11px] text-muted" data-selectable title={tool.path}>
          {tool.path}
        </div>
      ) : null}
      {installing && progress && progress.stage !== "done" && tool.id !== "ffprobe" ? (
        <div className="mt-3 space-y-1.5">
          <Progress
            value={progress.stage === "downloading" ? fraction : progress.stage === "failed" ? 0 : null}
            tone={progress.stage === "failed" ? "danger" : "accent"}
          />
          <div className="tabular text-[11px] text-fg-2">
            {stageLabel(progress.stage, it)}
            {progress.stage === "downloading"
              ? ` · ${progress.total ? `${Math.round((progress.downloaded / progress.total) * 100)}% · ${formatBytes(progress.downloaded)} / ${formatBytes(progress.total)}` : formatBytes(progress.downloaded)}`
              : ""}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Engine({ s, set }: { s: Settings; set: (p: Partial<Settings>) => Promise<boolean> }) {
  const t = useT();
  const it = resolveLanguage(s.language) === "it";
  const capabilities = useApp((st) => st.capabilities);
  const refreshCapabilities = useApp((st) => st.refreshCapabilities);
  const installTools = useApp((st) => st.installTools);
  const installing = useApp((st) => st.installingEngine);
  const [refreshing, setRefreshing] = useState(false);
  const [repairOpen, setRepairOpen] = useState(false);

  const missingInstallable = (capabilities?.tools ?? []).filter((tool) => tool.installable && !tool.available);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshCapabilities();
    setRefreshing(false);
    toast.success(it ? "Stato motori aggiornato" : "Engine capabilities refreshed");
  };

  return (
    <>
      <Group title={t("Conversion backends & system tools")}>
        <div className="flex flex-wrap items-center gap-2 px-5 py-4">
          {missingInstallable.length > 0 ? (
            <Button variant="primary" disabled={installing} onClick={() => void installTools(missingInstallable.map((m) => m.id))}>
              {installing ? <Loader2 className="animate-spin" /> : <Download />} {installing ? t("Installing…") : t("Install missing")}
            </Button>
          ) : null}
          <Button disabled={refreshing || installing} onClick={() => void handleRefresh()}>
            {refreshing ? <Loader2 className="animate-spin" /> : <RefreshCw />} {t("Refresh")}
          </Button>
          <Button variant="ghost" disabled={installing} onClick={() => setRepairOpen(true)}>
            <Wrench /> {t("Repair FFmpeg")}
          </Button>
        </div>
        {(capabilities?.tools ?? []).map((tool) => (
          <ToolCard key={tool.id} tool={tool} it={it} />
        ))}
      </Group>

      <Group title={t("Sources")}>
        <div className="px-5 py-4 text-xs leading-relaxed text-fg-2">
          {it
            ? "FFmpeg, FFprobe, 7-Zip, tar e LibreOffice vengono scaricati/installati automaticamente dentro la cartella dati di DarkConverter su tua richiesta. Sharp, Document Engine e Data Engine sono già integrati nell'app."
            : "FFmpeg, FFprobe, 7-Zip, tar and LibreOffice are downloaded/installed automatically into DarkConverter's own data folder on request. Sharp, Document Engine and Data Engine are already bundled inside the app."}
        </div>
        <ToggleSetting
          label={t("Use tools installed on this system")}
          description={t("When on, DarkConverter uses FFmpeg, 7-Zip or tar found on your system PATH if no managed copy is installed. Turn off to use only DarkConverter's managed downloads.")}
          value={s.allowSystemBinaries}
          onChange={(allowSystemBinaries) => {
            void set({ allowSystemBinaries }).then((ok) => {
              if (ok) void refreshCapabilities();
            });
          }}
        />
      </Group>

      <ConfirmDialog
        open={repairOpen}
        onOpenChange={setRepairOpen}
        title={t("Repair FFmpeg & FFprobe?")}
        description={t("DarkConverter will re-download FFmpeg and FFprobe from official builds into its own data folder, replacing any existing managed copy.")}
        confirmLabel={t("Repair FFmpeg")}
        onConfirm={() => void installTools(["ffmpeg"])}
      />
    </>
  );
}

function Updates({ s, set }: { s: Settings; set: (p: Partial<Settings>) => Promise<boolean> }) {
  const t = useT();
  const it = resolveLanguage(s.language) === "it";
  const info = useApp((st) => st.info);
  const update = useApp((st) => st.update);
  const setUpdate = useApp((st) => st.setUpdate);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const check = async () => {
    setChecking(true);
    setMessage(null);
    try {
      const result = await api.checkAppUpdate(true);
      setUpdate(result);
      setMessage(result.available ? null : t("DarkConverter {version} is the latest version.", { version: result.currentVersion }));
    } catch (e) {
      setMessage(typeof e === "string" ? e : ((e as { message?: string }).message ?? t("Could not check for updates.")));
    } finally {
      setChecking(false);
    }
  };

  const openRelease = () => {
    const repo = info?.repository ?? "ItsDark008/DarkConverter";
    const url = `https://github.com/${repo}/releases/latest`;
    if (isTauriRuntime()) void openUrl(url);
    else window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <>
      <Group title={t("Application")}>
        <Row label={t("Current version")}>
          <span className="tabular font-mono text-[13px]">{update?.currentVersion ?? info?.version}</span>
        </Row>
        <Row
          label={t("Automatic updates")}
          description={t("DarkConverter checks at startup and every 6 hours. Only version metadata is requested; every package is verified against the signing key before installing.")}
        >
          <Select
            aria-label={t("Automatic updates")}
            className="w-56"
            value={s.updateMode ?? "auto"}
            onValueChange={(updateMode) => void set({ updateMode })}
            options={[
              {
                value: "auto",
                label: it ? "Scarica e installa" : "Download and install",
                description: it ? "Installa alla chiusura di DarkConverter o al riavvio" : "Installs when you close DarkConverter, or restart now",
              },
              {
                value: "notify",
                label: it ? "Avvisami soltanto" : "Only notify me",
                description: it ? "Segnala le nuove versioni; decidi tu quando installare" : "Tells you about new versions; you choose when to install",
              },
              {
                value: "off",
                label: it ? "Disattivati" : "Off",
                description: it ? "Non controlla mai in background" : "Never checks in the background",
              },
            ]}
          />
        </Row>
        <div className="px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={checking} onClick={() => void check()}>
              {checking ? <Loader2 className="animate-spin" /> : <RefreshCw />} {t("Check now")}
            </Button>
            {update?.available && update.installable ? (
              <Button
                variant="primary"
                disabled={installing}
                onClick={() => {
                  setInstalling(true);
                  api
                    .installAppUpdate()
                    .catch((e: unknown) =>
                      toast.error(t("Update failed"), { description: typeof e === "string" ? e : (e as { message?: string }).message }),
                    )
                    .finally(() => setInstalling(false));
                }}
              >
                {installing ? <Loader2 className="animate-spin" /> : <CircleArrowUp />}{" "}
                {update.ready ? t("Restart and install") : t("Install")} {update.version}
              </Button>
            ) : null}
            {update?.available && !update.installable ? (
              <Button variant="primary" onClick={openRelease}>
                <ExternalLink /> {t("Download")} {update.version}
              </Button>
            ) : null}
          </div>
          {update?.available && update.ready ? (
            <p className="mt-3 text-xs text-fg-2">{t("DarkConverter {version} is downloaded and verified. It installs when you close DarkConverter.", { version: update.version ?? "" })}</p>
          ) : null}
          {update?.available && !update.installable ? (
            <p className="mt-3 text-xs text-fg-2">{t("This portable or development copy cannot update itself. Download the new version from the releases page.")}</p>
          ) : null}
          {message ? <p className="mt-3 text-xs text-fg-2">{message}</p> : null}
          {update && !update.configured ? (
            <p className="mt-3 text-xs text-fg-2">
              {t("This build was compiled without an update signing key. New versions are available from the GitHub releases page.")}
            </p>
          ) : null}
          {update?.available && update.notes ? (
            <pre className="mt-4 max-h-56 overflow-auto rounded-lg border border-line bg-bg p-3 font-sans text-xs leading-relaxed whitespace-pre-wrap text-fg-2" data-selectable>
              {update.notes}
            </pre>
          ) : null}
        </div>
      </Group>
      <Group title={t("Release changelog")}>
        <div className="max-h-[420px] overflow-y-auto px-5 py-4">{info ? <Changelog markdown={info.changelog} /> : null}</div>
      </Group>
    </>
  );
}

function Privacy() {
  const t = useT();
  const setSettings = useApp((s) => s.setSettings);
  const capabilities = useApp((s) => s.capabilities);
  const refreshCapabilities = useApp((s) => s.refreshCapabilities);
  const bump = useApp((s) => s.bumpHistory);
  const [confirm, setConfirm] = useState<null | "history" | "reset">(null);

  return (
    <>
      <Group title={t("Privacy")}>
        <div className="flex items-start gap-3 px-5 py-4 text-xs leading-relaxed text-fg-2">
          <Shield className="mt-0.5 size-4 shrink-0 text-success" />
          {t("DarkConverter processes every file locally on this device. There is no telemetry, no analytics, no accounts, and no cloud upload.")}
        </div>
      </Group>

      <Group title={t("Storage & Data")}>
        <Row
          label={t("Clear temporary files")}
          description={t("Deletes leftover intermediate buffers ({size} currently used).", { size: formatBytes(capabilities?.tempBytes ?? 0) })}
        >
          <Button
            onClick={() =>
              api
                .clearTempFiles()
                .then((r) => {
                  void refreshCapabilities();
                  toast.success(t("Temporary files cleared"), { description: t("{size} freed", { size: formatBytes(r.freedBytes) }) });
                })
                .catch((e: { message?: string }) => toast.error(t("Could not clear temporary files"), { description: e.message }))
            }
          >
            <FileCog /> {t("Clear")}
          </Button>
        </Row>
        <Row label={t("Clear conversion history")} description={t("Removes all history entries. Converted output files are not deleted.")}>
          <Button variant="danger" onClick={() => setConfirm("history")}>
            {t("Clear")}
          </Button>
        </Row>
        <Row label={t("Reset all settings")} description={t("Restores every setting to its default. History and output files are kept.")}>
          <Button variant="danger" onClick={() => setConfirm("reset")}>
            <RotateCcw /> {t("Reset")}
          </Button>
        </Row>
      </Group>

      <ConfirmDialog
        open={confirm != null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === "history" ? t("Clear conversion history?") : t("Reset all settings?")}
        description={
          confirm === "history"
            ? t("Every history entry is removed. Converted files stay on disk. This cannot be undone.")
            : t("All settings return to their defaults. This cannot be undone.")
        }
        confirmLabel={confirm === "history" ? t("Clear history") : t("Reset settings")}
        destructive
        onConfirm={() => {
          if (confirm === "history") {
            api
              .historyClear()
              .then(() => {
                bump();
                toast.success(t("History cleared"));
              })
              .catch((e: { message?: string }) => toast.error(t("Could not clear history"), { description: e.message }));
          } else {
            api
              .settingsReset()
              .then((next) => {
                setSettings(next);
                toast.success(t("Settings reset"));
              })
              .catch((e: { message?: string }) => toast.error(t("Could not reset settings"), { description: e.message }));
          }
          setConfirm(null);
        }}
      />
    </>
  );
}

export function SettingsPage() {
  const t = useT();
  const settings = useApp((s) => s.settings);
  const section = useApp((s) => s.settingsSection);
  const navigate = useApp((s) => s.navigate);
  const set = useApp((s) => s.updateSettings);
  if (!settings) return null;
  const props = { s: settings, set };

  return (
    <div className="mx-auto flex h-full max-w-[1180px] gap-8 px-8 pt-7">
      <nav className="w-48 shrink-0" aria-label="Settings sections">
        <PageHeader title={t("Settings")} />
        <ul className="-mt-2 space-y-0.5">
          {SECTION_META.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={section === item.id ? "page" : undefined}
                  onClick={() => navigate("settings", item.id)}
                  className={cn(
                    "flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors",
                    section === item.id ? "bg-elevated text-fg" : "text-fg-2 hover:bg-card hover:text-fg",
                  )}
                >
                  <Icon className={cn("size-4", section === item.id && "text-accent-hover")} />
                  {t(item.label)}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="min-w-0 flex-1 overflow-y-auto pt-[62px] pb-10">
        {section === "general" ? <General {...props} /> : null}
        {section === "conversion" ? <Conversion {...props} /> : null}
        {section === "appearance" ? <Appearance {...props} /> : null}
        {section === "engine" ? <Engine {...props} /> : null}
        {section === "updates" ? <Updates {...props} /> : null}
        {section === "privacy" ? <Privacy /> : null}
      </div>
    </div>
  );
}
