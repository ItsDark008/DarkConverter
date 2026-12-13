import { ArrowRight, ExternalLink, FolderOpen, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/brand";
import { StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Badge, Progress } from "@/components/ui/controls";
import { useT } from "@/i18n";
import { formatBytes, formatDurationMs, formatPercent } from "@/lib/format";
import { isRunning } from "@/lib/formats";
import { api } from "@/services/api";
import { useJobs } from "@/stores/jobs";
import type { ConversionJob } from "@/types/api";

export function JobRow({ job, compact = false }: { job: ConversionJob; compact?: boolean }) {
  const t = useT();
  const removeJob = useJobs((s) => s.removeJob);
  const running = isRunning(job.state);

  const handleCancel = async () => {
    try {
      await api.jobCancel(job.id);
    } catch (e) {
      toast.error(t("Could not cancel conversion"), { description: (e as { message?: string }).message });
    }
  };

  const handleRemove = async () => {
    try {
      await api.jobRemove(job.id);
      removeJob(job.id);
    } catch (e) {
      toast.error(t("Could not remove job"), { description: (e as { message?: string }).message });
    }
  };

  const progressTone =
    job.state === "completed" ? "success" : job.state === "failed" ? "danger" : job.state === "cancelled" ? "warning" : "accent";

  return (
    <div className="rounded-xl border border-line bg-card px-4 py-3 transition-colors hover:border-line-strong">
      <div className="flex items-center gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-fg-2">
          <CategoryIcon category={job.category} className="size-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-[13px] font-medium text-fg" title={job.outputName ?? job.sourceName}>
              {job.outputName ?? job.sourceName}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-fg-2">
            <span className="font-mono text-[11px] uppercase">{job.sourceFormat}</span>
            <ArrowRight className="size-3 text-muted" />
            <span className="font-mono text-[11px] font-medium text-fg uppercase">{job.targetFormat}</span>
            <span className="text-muted">·</span>
            <span className="tabular">{formatBytes(job.sourceSize)}</span>
            {job.outputSize != null ? (
              <>
                <ArrowRight className="size-3 text-muted" />
                <span className="tabular text-fg">{formatBytes(job.outputSize)}</span>
                {job.sourceSize > 0 ? (() => {
                  const pct = Math.round(((job.outputSize - job.sourceSize) / job.sourceSize) * 100);
                  if (pct === 0) return null;
                  return (
                    <Badge tone={pct < 0 ? "success" : "neutral"} className="tabular ml-0.5">
                      {pct > 0 ? `+${pct}%` : `${pct}%`}
                    </Badge>
                  );
                })() : null}
              </>
            ) : null}
            {job.durationMs != null && !compact ? (
              <>
                <span className="text-muted">·</span>
                <span className="tabular">{formatDurationMs(job.durationMs)}</span>
              </>
            ) : null}
            {running && job.stage ? (
              <>
                <span className="text-muted">·</span>
                <span>{job.stage}</span>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {running && job.progress != null ? (
            <Badge tone="accent" className="tabular">
              {formatPercent(job.progress)}
            </Badge>
          ) : null}
          <StatusBadge state={job.state} />

          {running ? (
            <Button size="icon-sm" variant="ghost" aria-label={t("Cancel conversion")} onClick={() => void handleCancel()}>
              <X />
            </Button>
          ) : null}

          {job.state === "completed" && job.fileExists ? (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  api
                    .fileOpen(job.id)
                    .catch((e: { message?: string }) => toast.error(t("Could not open file"), { description: e.message }))
                }
              >
                <ExternalLink /> {t("Open")}
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={t("Show in folder")}
                onClick={() =>
                  api
                    .fileReveal(job.id)
                    .catch((e: { message?: string }) => toast.error(t("Could not open folder"), { description: e.message }))
                }
              >
                <FolderOpen />
              </Button>
            </>
          ) : null}

          {!running && !compact ? (
            <Button size="icon-sm" variant="ghost" aria-label={t("Remove job")} onClick={() => void handleRemove()}>
              <Trash2 />
            </Button>
          ) : null}
        </div>
      </div>

      {running ? (
        <div className="mt-2.5">
          <Progress value={job.state === "queued" ? 0 : job.progress} tone={progressTone} label={`${job.sourceName} progress`} />
        </div>
      ) : null}

      {job.state === "failed" && job.error ? (
        <p className="mt-2 rounded-md border border-danger/25 bg-danger/[0.06] px-2.5 py-1.5 text-xs text-danger" data-selectable>
          {job.error}
        </p>
      ) : null}
    </div>
  );
}
