import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, FolderOpen, HardDrive, History as HistoryIcon, Layers, RefreshCw, XCircle, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/brand";
import { EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { DropZone } from "@/components/DropZone";
import { JobRow } from "@/components/JobRow";
import { Button } from "@/components/ui/button";
import { Badge, Card, Progress, SectionTitle, Skeleton } from "@/components/ui/controls";
import { useT } from "@/i18n";
import { formatBytes, formatCount, formatRelative } from "@/lib/format";
import { CATEGORIES, detectCategoryFromFilename } from "@/lib/formats";
import { cn } from "@/lib/utils";
import { api } from "@/services/api";
import { useApp } from "@/stores/app";
import { activeJobsList, summarizeJobs, useJobs } from "@/stores/jobs";
import type { ConversionCategory, HistoryStats, JobState } from "@/types/api";

function Stat({ label, value, icon: Icon, tone, hint }: { label: string; value: string; icon: LucideIcon; tone?: string; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between text-xs text-fg-2">
        {label}
        <Icon className={cn("size-4", tone ?? "text-fg-2")} strokeWidth={1.8} />
      </div>
      <div className="tabular mt-2 text-[22px] font-semibold tracking-tight text-fg">{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-muted">{hint}</div> : null}
    </Card>
  );
}

export function OverviewPage() {
  const t = useT();
  const navigate = useApp((s) => s.navigate);
  const stageFilesForCategory = useApp((s) => s.stageFilesForCategory);
  const capabilities = useApp((s) => s.capabilities);
  const capabilitiesLoaded = useApp((s) => s.capabilitiesLoaded);
  const installTools = useApp((s) => s.installTools);
  const installing = useApp((s) => s.installingEngine);
  const installProgress = useApp((s) => s.installProgress);
  const activeInstall = Object.values(installProgress).find((p) => p.stage !== "done");
  const historyVersion = useApp((s) => s.historyVersion);
  const jobs = useJobs((s) => s.jobs);
  const [stats, setStats] = useState<HistoryStats | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .historyStats()
      .then((s) => alive && setStats(s))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [historyVersion]);

  const summary = summarizeJobs(jobs);
  const activeJobs = activeJobsList(jobs);
  const ffmpegMissing = (capabilities?.tools ?? []).some((tool) => tool.installable && !tool.available);
  const countFor = (cat: ConversionCategory) => stats?.byCategory.find((b) => b.category === cat)?.count ?? 0;

  const handleQuickDrop = (files: File[]) => {
    const grouped = new Map<ConversionCategory, File[]>();
    const unsupported: string[] = [];

    for (const file of files) {
      const cat = detectCategoryFromFilename(file.name);
      if (cat) {
        const list = grouped.get(cat) ?? [];
        list.push(file);
        grouped.set(cat, list);
      } else {
        unsupported.push(file.name);
      }
    }

    if (unsupported.length > 0) {
      toast.error("Unsupported file format", {
        description: unsupported.slice(0, 3).join(", ") + (unsupported.length > 3 ? ` (+${unsupported.length - 3} more)` : ""),
      });
    }

    const first = grouped.entries().next();
    if (!first.done) {
      const [category, catFiles] = first.value;
      stageFilesForCategory(category, catFiles);
      if (grouped.size > 1) {
        toast.info(`Opened ${catFiles.length} file(s) in ${category}`, {
          description: "Drop files of a single category at a time to convert mixed batches.",
        });
      }
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-8 py-7">
      <PageHeader title={t("Overview")} description={t("Your local file conversions at a glance.")} />

      <DropZone
        compact
        title={t("Drop any file to start converting")}
        description={t("DarkConverter detects the file type automatically and opens the matching workspace. All processing stays local.")}
        onFiles={handleQuickDrop}
      />

      <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat
          label={t("Active conversions")}
          value={formatCount(summary.active)}
          icon={RefreshCw}
          tone={summary.active ? "text-accent-hover" : undefined}
          hint={summary.queued ? t("{count} queued", { count: summary.queued }) : undefined}
        />
        <Stat label={t("Completed")} value={stats ? formatCount(stats.completed) : "—"} icon={CheckCircle2} tone="text-success" />
        <Stat label={t("Failed")} value={stats ? formatCount(stats.failed) : "—"} icon={XCircle} tone={stats?.failed ? "text-danger" : undefined} />
        <Stat label={t("Total output")} value={stats ? formatBytes(stats.totalOutputBytes) : "—"} icon={HardDrive} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <section>
            <SectionTitle>{t("Active conversions")}</SectionTitle>
            {activeJobs.length > 0 ? (
              <div className="space-y-2">
                {activeJobs.slice(0, 4).map((job) => (
                  <JobRow key={job.id} job={job} compact />
                ))}
                {activeJobs.length > 4 ? <p className="text-xs text-fg-2">and {activeJobs.length - 4} more running</p> : null}
              </div>
            ) : (
              <Card>
                <EmptyState
                  icon={Layers}
                  title={t("Nothing converting")}
                  description={t("Conversions you start appear here with live progress and are saved directly to your output folder.")}
                />
              </Card>
            )}
          </section>

          <section>
            <SectionTitle
              action={
                stats && stats.recent.length > 0 ? (
                  <Button size="sm" variant="ghost" onClick={() => navigate("history")}>
                    {t("Open history")}
                  </Button>
                ) : null
              }
            >
              {t("Recent activity")}
            </SectionTitle>
            {!stats ? (
              <Card className="space-y-3 p-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </Card>
            ) : stats.recent.length === 0 ? (
              <Card>
                <EmptyState
                  icon={HistoryIcon}
                  title={t("No conversions yet")}
                  description={t("Completed, failed and cancelled conversions are recorded locally on this device.")}
                />
              </Card>
            ) : (
              <Card className="divide-y divide-line">
                {stats.recent.map((entry) => (
                  <div key={entry.id} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-elevated text-fg-2">
                      <CategoryIcon category={entry.category} className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] text-fg">{entry.outputName ?? entry.sourceName}</div>
                      <div className="flex items-center gap-1.5 text-xs text-fg-2">
                        <span className="font-mono text-[11px] uppercase">{entry.sourceFormat}</span>
                        <ArrowRight className="size-3 text-muted" />
                        <span className="font-mono text-[11px] uppercase">{entry.targetFormat}</span>
                        {entry.outputSize != null ? (
                          <>
                            <span className="text-muted">·</span>
                            <span className="tabular">{formatBytes(entry.outputSize)}</span>
                          </>
                        ) : null}
                      </div>
                    </div>
                    <StatusBadge state={entry.status as JobState} />
                    {entry.status === "completed" && entry.fileExists ? (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Show ${entry.outputName ?? entry.sourceName} in folder`}
                        onClick={() =>
                          api
                            .fileReveal(entry.id)
                            .catch((e: { message?: string }) => toast.error("Could not open folder", { description: e.message }))
                        }
                      >
                        <FolderOpen />
                      </Button>
                    ) : null}
                    <span className="w-24 shrink-0 text-right text-xs whitespace-nowrap text-fg-2">{formatRelative(entry.createdAt)}</span>
                  </div>
                ))}
              </Card>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section>
            <SectionTitle>{t("Format workspaces")}</SectionTitle>
            <div className="space-y-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(cat.id)}
                  className="flex w-full items-center gap-3 rounded-lg border border-line bg-card px-4 py-3 text-left transition-colors hover:border-line-strong hover:bg-elevated"
                >
                  <CategoryIcon category={cat.id} className="size-5 text-fg" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-fg">{t(cat.shortLabel)}</div>
                    <div className="truncate font-mono text-[11px] text-fg-2 uppercase">{cat.formats.join(" · ")}</div>
                  </div>
                  <span className="tabular text-xs text-fg-2">{stats ? `${formatCount(countFor(cat.id))}` : ""}</span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <SectionTitle
              action={
                <Button size="sm" variant="ghost" onClick={() => navigate("settings", "engine")}>
                  {t("Inspect")}
                </Button>
              }
            >
              {t("Conversion engines")}
            </SectionTitle>
            <Card className="divide-y divide-line">
              {!capabilitiesLoaded || !capabilities ? (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                </div>
              ) : (
                capabilities.tools.map((tool) => (
                  <div key={tool.id} className="flex items-center gap-3 px-4 py-2.5">
                    <span
                      className={cn("size-2 shrink-0 rounded-full", tool.available ? "bg-success" : tool.required ? "bg-danger" : "bg-warning")}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1 truncate text-[13px] text-fg">{tool.name}</span>
                    {tool.available ? (
                      <span className="max-w-[130px] truncate font-mono text-[11px] text-fg-2">{tool.version ?? t("Ready")}</span>
                    ) : (
                      <Badge tone={tool.required ? "danger" : "warning"}>{tool.required ? t("Missing") : t("Optional")}</Badge>
                    )}
                  </div>
                ))
              )}
              {ffmpegMissing ? (
                <div className="space-y-2 p-3">
                  {installing && activeInstall ? (
                    <div className="space-y-1">
                      <Progress
                        value={
                          activeInstall.stage === "downloading" && activeInstall.total
                            ? activeInstall.downloaded / activeInstall.total
                            : activeInstall.stage === "failed"
                              ? 0
                              : null
                        }
                        tone={activeInstall.stage === "failed" ? "danger" : "accent"}
                      />
                      <div className="tabular flex justify-between text-[11px] text-fg-2">
                        <span>{activeInstall.toolId} · {activeInstall.stage}</span>
                        <span>
                          {activeInstall.stage === "downloading" && activeInstall.total
                            ? `${Math.round((activeInstall.downloaded / activeInstall.total) * 100)}% · ${formatBytes(activeInstall.downloaded)} / ${formatBytes(activeInstall.total)}`
                            : formatBytes(activeInstall.downloaded)}
                        </span>
                      </div>
                    </div>
                  ) : null}
                  <Button variant="primary" className="w-full" disabled={installing} onClick={() => void installTools()}>
                    {installing ? t("Installing…") : t("Install missing")}
                  </Button>
                </div>
              ) : null}
            </Card>
          </section>
        </div>
      </div>
    </div>
  );
}
