import { useEffect, useMemo, useState } from "react";
import { ArrowRight, FolderOpen, Play, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/brand";
import { CATEGORY_ICONS } from "@/lib/categoryIcons";
import { CategoryOptionsForm } from "@/components/CategoryOptionsForm";
import { EmptyState, InlineAlert, PageHeader } from "@/components/common";
import { DropZone } from "@/components/DropZone";
import { JobRow } from "@/components/JobRow";
import { Button } from "@/components/ui/button";
import { Badge, Card, SectionTitle } from "@/components/ui/controls";
import { Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { resolveLanguage, useT } from "@/i18n";
import { formatBytes } from "@/lib/format";
import { CATEGORY_MAP, defaultTargetFor, formatDescription, normalizeExtension } from "@/lib/formats";
import { randomId } from "@/lib/utils";
import { api } from "@/services/api";
import { useApp } from "@/stores/app";
import { useJobs } from "@/stores/jobs";
import type { ConversionCategory, ConversionOptions, Settings } from "@/types/api";

interface StagedFile {
  id: string;
  file: File;
  sourceFormat: string;
  targetFormat: string;
}

function defaultOptionsFor(category: ConversionCategory, settings: Settings | null): ConversionOptions {
  switch (category) {
    case "images":
      return {
        quality: settings?.defaultImageQuality ?? 85,
        width: null,
        height: null,
        maintainAspect: true,
        lossless: false,
        stripMetadata: true,
      };
    case "video":
      return {
        crf: settings?.defaultVideoCrf ?? 23,
        resolution: "original",
        fps: "original",
        audioCodec: "aac",
      };
    case "audio":
      return {
        bitrateKbps: settings?.defaultAudioBitrate ?? 192,
        sampleRate: "original",
        channels: "original",
      };
    case "documents":
      return {
        pageSize: "A4",
        fontSize: 11,
      };
    case "data":
      return {
        pretty: true,
        indent: 2,
        csvDelimiter: ",",
      };
    case "archives":
      return {
        compressionLevel: settings?.defaultArchiveLevel ?? "normal",
      };
  }
}

export function ConverterWorkspace({ category }: { category: ConversionCategory }) {
  const t = useT();
  const meta = CATEGORY_MAP[category];
  const settings = useApp((s) => s.settings);
  const lang = resolveLanguage(settings?.language);
  const capabilities = useApp((s) => s.capabilities);
  const consumeStagedFiles = useApp((s) => s.consumeStagedFiles);
  const jobs = useJobs((s) => s.jobs);

  const [globalTarget, setGlobalTarget] = useState<string>(() => defaultTargetFor(category, meta.formats[0] ?? ""));
  const [staged, setStaged] = useState<StagedFile[]>(() => {
    const initial = useApp.getState().stagedFiles[category] ?? [];
    return initial
      .filter((file) => meta.formats.includes(normalizeExtension(file.name)))
      .map((file) => {
        const ext = normalizeExtension(file.name);
        return {
          id: randomId(),
          file,
          sourceFormat: ext,
          targetFormat: defaultTargetFor(category, ext),
        };
      });
  });
  const [options, setOptions] = useState<ConversionOptions>(() => defaultOptionsFor(category, settings));
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    consumeStagedFiles(category);
  }, [category, consumeStagedFiles]);

  // Format availability from live backend capabilities
  const formatSupportMap = useMemo(() => {
    const map = new Map<string, { canRead: boolean; canWrite: boolean; requiresDependency: string | null }>();
    for (const f of capabilities?.formats ?? []) {
      if (f.category === category) map.set(f.format, f);
    }
    return map;
  }, [capabilities, category]);

  const missingDepFormats = useMemo(
    () => (capabilities?.formats ?? []).filter((f) => f.category === category && f.requiresDependency != null),
    [capabilities, category],
  );

  const targetFormatList = meta.targetFormats ?? meta.formats;
  const writableFormats = useMemo(
    () =>
      targetFormatList.map((fmt) => {
        const support = formatSupportMap.get(fmt);
        const disabled = support ? !support.canWrite : false;
        const hint = formatDescription(fmt, lang);
        return {
          value: fmt,
          label: fmt.toUpperCase(),
          description: support?.requiresDependency ? `Requires ${support.requiresDependency}` : hint || undefined,
          disabled,
        };
      }),
    [targetFormatList, formatSupportMap, lang],
  );

  const addFiles = (files: File[]) => {
    const accepted: StagedFile[] = [];
    const rejected: string[] = [];

    for (const file of files) {
      const ext = normalizeExtension(file.name);
      if (!meta.formats.includes(ext)) {
        rejected.push(file.name);
        continue;
      }
      const support = formatSupportMap.get(ext);
      if (support && !support.canRead) {
        toast.error(`Cannot read .${ext.toUpperCase()} yet`, {
          description: support.requiresDependency ? `Install ${support.requiresDependency} to convert .${ext} files.` : undefined,
        });
        continue;
      }
      const target =
        globalTarget !== ext && !(globalTarget === "jpg" && ext === "jpeg") && !(globalTarget === "jpeg" && ext === "jpg")
          ? globalTarget
          : defaultTargetFor(category, ext);

      accepted.push({
        id: randomId(),
        file,
        sourceFormat: ext,
        targetFormat: target,
      });
    }

    if (rejected.length > 0) {
      toast.error(`Unsupported in ${meta.label}`, {
        description: `${rejected.slice(0, 3).join(", ")} — supported: ${meta.formats.map((f) => f.toUpperCase()).join(", ")}`,
      });
    }

    if (accepted.length > 0) {
      setStaged((prev) => [...prev, ...accepted]);
    }
  };

  const applyGlobalTarget = (next: string) => {
    setGlobalTarget(next);
    setStaged((prev) =>
      prev.map((item) => ({
        ...item,
        targetFormat: next,
      })),
    );
  };

  const startConversions = async () => {
    if (staged.length === 0 || submitting) return;
    setSubmitting(true);
    const batch = staged.slice();
    let started = 0;
    const failedToStart: StagedFile[] = [];

    for (const item of batch) {
      try {
        const job = await api.convertFile(item.file, category, item.targetFormat, options);
        useJobs.getState().upsertJob(job);
        started++;
      } catch (e) {
        failedToStart.push(item);
        toast.error(`Could not start ${item.file.name}`, {
          description: (e as { message?: string }).message,
        });
      }
    }

    setStaged(failedToStart);
    setSubmitting(false);

    if (started > 0) {
      toast.success(started === 1 ? t("Conversion started") : t("{count} conversions started", { count: started }));
    }
  };

  const categoryJobs = useMemo(() => jobs.filter((j) => j.category === category), [jobs, category]);
  const hasFinished = categoryJobs.some((j) => j.state === "completed" || j.state === "failed" || j.state === "cancelled");

  const clearFinished = async () => {
    try {
      await api.jobsClearFinished();
      const fresh = await api.jobsList();
      useJobs.getState().setJobs(fresh);
    } catch (e) {
      toast.error("Could not clear finished jobs", { description: (e as { message?: string }).message });
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-8 py-7">
      <PageHeader
        title={t(meta.label)}
        description={t(meta.description)}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                api
                  .openOutputFolder()
                  .catch((e: { message?: string }) => toast.error("Could not open output folder", { description: e.message }))
              }
            >
              <FolderOpen /> {t("Open output folder")}
            </Button>
            {hasFinished ? (
              <Button variant="ghost" onClick={() => void clearFinished()}>
                <Trash2 /> {t("Clear finished")}
              </Button>
            ) : null}
          </>
        }
      />

      {missingDepFormats.length > 0 ? (
        <InlineAlert
          tone="warning"
          title={t("Optional runtime dependency not detected")}
          className="mb-5"
        >
          {missingDepFormats.map((f) => `.${f.format.toUpperCase()} (${t("Requires {dep}", { dep: f.requiresDependency ?? "" })})`).join(" · ")}. {t("All other formats in this workspace are ready locally.")}
        </InlineAlert>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <DropZone
            accept={meta.accept}
            title={t("Drop {category} here or browse", { category: t(meta.shortLabel).toLowerCase() })}
            description={t("Batch conversion is supported — add one or multiple files.")}
            formats={meta.formats}
            compact={staged.length > 0 || categoryJobs.length > 0}
            onFiles={addFiles}
          />

          {staged.length > 0 ? (
            <section>
              <SectionTitle
                action={
                  <Button size="sm" variant="ghost" onClick={() => setStaged([])}>
                    {t("Clear list")}
                  </Button>
                }
              >
                {t("Ready to convert ({count})", { count: staged.length })}
              </SectionTitle>
              <Card className="divide-y divide-line">
                {staged.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-elevated text-fg-2">
                      <CategoryIcon category={category} className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-medium text-fg" title={item.file.name}>
                        {item.file.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-fg-2">
                        <span className="font-mono text-[11px] uppercase">{item.sourceFormat}</span>
                        <span className="text-muted">·</span>
                        <span className="tabular">{formatBytes(item.file.size)}</span>
                      </div>
                    </div>
                    <ArrowRight className="size-3.5 shrink-0 text-muted" />
                    <Select
                      aria-label={`Target format for ${item.file.name}`}
                      className="w-28"
                      value={item.targetFormat}
                      onValueChange={(targetFormat) =>
                        setStaged((prev) => prev.map((s) => (s.id === item.id ? { ...s, targetFormat } : s)))
                      }
                      options={writableFormats}
                    />
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Remove ${item.file.name}`}
                      onClick={() => setStaged((prev) => prev.filter((s) => s.id !== item.id))}
                    >
                      <X />
                    </Button>
                  </div>
                ))}
              </Card>
            </section>
          ) : null}

          <section>
            <SectionTitle>
              {t("Conversions")} {categoryJobs.length > 0 ? <Badge className="ml-2">{categoryJobs.length}</Badge> : null}
            </SectionTitle>
            {categoryJobs.length > 0 ? (
              <div className="space-y-2">
                {categoryJobs.map((job) => (
                  <JobRow key={job.id} job={job} />
                ))}
              </div>
            ) : (
              <Card>
                <EmptyState
                  icon={CATEGORY_ICONS[category]}
                  title={t("No conversions in this session")}
                  description={t("Add files above, choose a target format, and click Start conversion.")}
                />
              </Card>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <SectionTitle>{t("Conversion settings")}</SectionTitle>
            <div className="space-y-4">
              <div>
                <Label className="mb-1.5 block">{t("Target format")}</Label>
                <Select
                  aria-label={t("Target format")}
                  value={globalTarget}
                  onValueChange={applyGlobalTarget}
                  options={writableFormats}
                />
                <p className="mt-1.5 text-[11px] leading-relaxed text-fg-2">
                  {formatDescription(globalTarget, lang) || t("Choose the output format. Hover or open the list to compare file size, quality and compatibility.")}
                </p>
              </div>

              <div className="border-t border-line pt-4">
                <CategoryOptionsForm
                  category={category}
                  targetFormat={globalTarget}
                  options={options}
                  onChange={(patch) => setOptions((prev) => ({ ...prev, ...patch }))}
                />
              </div>

              <Button
                variant="primary"
                size="lg"
                className="w-full"
                disabled={staged.length === 0 || submitting}
                onClick={() => void startConversions()}
              >
                <Play className="size-4" />
                {submitting
                  ? t("Starting…")
                  : staged.length <= 1
                    ? t("Start conversion")
                    : t("Convert {count} files", { count: staged.length })}
              </Button>
            </div>
          </Card>

          <Card className="p-4">
            <div className="text-xs font-semibold tracking-wide text-fg-2 uppercase">{t("Supported formats")}</div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {meta.formats.map((fmt) => {
                const support = formatSupportMap.get(fmt);
                const missingDep = support?.requiresDependency;
                return (
                  <Badge key={fmt} tone={missingDep ? "warning" : "neutral"} className="font-mono uppercase">
                    {fmt}
                    {missingDep ? ` (${missingDep})` : ""}
                  </Badge>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
