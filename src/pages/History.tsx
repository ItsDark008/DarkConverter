import { useCallback, useEffect, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { toast } from "sonner";
import { ArrowRight, ExternalLink, FolderOpen, History as HistoryIcon, MoreHorizontal, Search, Trash2 } from "lucide-react";
import { CategoryIcon } from "@/components/brand";
import { EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Badge, Checkbox, Skeleton } from "@/components/ui/controls";
import { Input } from "@/components/ui/input";
import { ConfirmDialog, ContextMenu, DropdownMenu, type MenuItem } from "@/components/ui/overlays";
import { Select } from "@/components/ui/select";
import { useT } from "@/i18n";
import { formatBytes, formatDate, formatRelative } from "@/lib/format";
import { CATEGORIES } from "@/lib/formats";
import { cn } from "@/lib/utils";
import { api } from "@/services/api";
import { useApp } from "@/stores/app";
import type { ConversionCategory, HistoryEntry, HistorySort, JobState } from "@/types/api";

const PAGE_SIZE = 100;

export function HistoryPage() {
  const t = useT();
  const version = useApp((s) => s.historyVersion);
  const bump = useApp((s) => s.bumpHistory);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [sort, setSort] = useState<HistorySort>("newest");
  const [items, setItems] = useState<HistoryEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<null | { kind: "selected" | "clear"; ids?: string[] }>(null);
  const [deleteFiles, setDeleteFiles] = useState(false);
  const parentRef = useRef<HTMLDivElement>(null);
  const loadingMore = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search), 200);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query = useCallback(
    (offset: number) =>
      api.historyQuery({
        search: debounced || null,
        category: category === "all" ? null : (category as ConversionCategory),
        status: status === "all" ? null : status,
        sort,
        limit: PAGE_SIZE,
        offset,
      }),
    [debounced, category, status, sort],
  );

  useEffect(() => {
    let alive = true;
    setLoading(true);
    query(0)
      .then((page) => {
        if (!alive) return;
        setItems(page.items);
        setTotal(page.total);
        setSelected((prev) => new Set([...prev].filter((id) => page.items.some((i) => i.id === id))));
      })
      .catch((e: { message?: string }) => toast.error("Could not load history", { description: e.message }))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [query, version]);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 64,
    overscan: 10,
  });
  const virtualItems = virtualizer.getVirtualItems();
  const lastIndex = virtualItems[virtualItems.length - 1]?.index ?? 0;

  useEffect(() => {
    if (loadingMore.current || items.length >= total || lastIndex < items.length - 20) return;
    loadingMore.current = true;
    query(items.length)
      .then((page) => setItems((prev) => [...prev, ...page.items.filter((i) => !prev.some((p) => p.id === i.id))]))
      .catch(() => undefined)
      .finally(() => (loadingMore.current = false));
  }, [lastIndex, items.length, total, query]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const menu = (entry: HistoryEntry): MenuItem[] => [
    {
      label: t("Open file"),
      icon: <ExternalLink />,
      disabled: !entry.fileExists || entry.status !== "completed",
      onSelect: () =>
        api.fileOpen(entry.id).catch((e: { message?: string }) => toast.error(t("Could not open file"), { description: e.message })),
    },
    {
      label: t("Show in folder"),
      icon: <FolderOpen />,
      disabled: !entry.fileExists || entry.status !== "completed",
      onSelect: () =>
        api.fileReveal(entry.id).catch((e: { message?: string }) => toast.error(t("Could not open folder"), { description: e.message })),
    },
    {
      label: t("Remove from history"),
      icon: <Trash2 />,
      danger: true,
      separatorBefore: true,
      onSelect: () => setConfirm({ kind: "selected", ids: [entry.id] }),
    },
  ];

  const runDelete = () => {
    if (!confirm) return;
    const files = deleteFiles;
    if (confirm.kind === "clear") {
      api
        .historyClear()
        .then(() => {
          setSelected(new Set());
          bump();
          toast.success("History cleared");
        })
        .catch((e: { message?: string }) => toast.error("Could not clear history", { description: e.message }));
    } else {
      const ids = confirm.ids ?? [...selected];
      api
        .historyDelete(ids, files)
        .then((r) => {
          setSelected(new Set());
          bump();
          toast.success(r.entries === 1 ? "1 entry removed" : `${r.entries} entries removed`, {
            description: files ? `${r.files} converted file(s) deleted.` : "Converted files were kept.",
          });
        })
        .catch((e: { message?: string }) => toast.error("Could not remove entries", { description: e.message }));
    }
    setConfirm(null);
    setDeleteFiles(false);
  };

  const filtersActive = Boolean(debounced || category !== "all" || status !== "all");

  return (
    <div className="mx-auto flex h-full max-w-[1180px] flex-col px-8 pt-7">
      <PageHeader
        title={t("Conversion History")}
        description={t("Every conversion is recorded locally on this device. Removing an entry keeps output files unless you choose to delete them.")}
        actions={
          <Button variant="ghost" disabled={total === 0 && !filtersActive} onClick={() => setConfirm({ kind: "clear" })}>
            <Trash2 /> {t("Clear history")}
          </Button>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search file names and formats")}
            className="pl-9"
            aria-label="Search history"
          />
        </div>
        <Select
          aria-label="Category"
          className="w-[150px]"
          value={category}
          onValueChange={setCategory}
          options={[{ value: "all", label: t("All categories") }, ...CATEGORIES.map((c) => ({ value: c.id, label: t(c.shortLabel) }))]}
        />
        <Select
          aria-label="Status"
          className="w-[140px]"
          value={status}
          onValueChange={setStatus}
          options={[
            { value: "all", label: t("Any status") },
            { value: "completed", label: t("Completed") },
            { value: "failed", label: t("Failed") },
            { value: "cancelled", label: t("Cancelled") },
          ]}
        />
        <Select<HistorySort>
          aria-label="Sort"
          className="w-[140px]"
          value={sort}
          onValueChange={setSort}
          options={[
            { value: "newest", label: t("Newest first") },
            { value: "oldest", label: t("Oldest first") },
            { value: "name", label: t("File name") },
            { value: "size", label: t("Largest first") },
          ]}
        />
      </div>

      <div className="mb-2 flex h-8 items-center justify-between text-xs text-fg-2">
        <label className="flex items-center gap-2.5">
          <Checkbox
            checked={items.length > 0 && selected.size === items.length ? true : selected.size > 0 ? "indeterminate" : false}
            onCheckedChange={(v) => setSelected(v === true ? new Set(items.map((i) => i.id)) : new Set())}
            aria-label="Select all loaded entries"
            disabled={items.length === 0}
          />
          {selected.size > 0 ? t("{count} selected", { count: selected.size }) : total === 1 ? t("1 entry") : t("{count} entries", { count: total })}
        </label>
        {selected.size > 0 ? (
          <Button size="sm" variant="danger" onClick={() => setConfirm({ kind: "selected" })}>
            <Trash2 /> {t("Remove selected")}
          </Button>
        ) : null}
      </div>

      <div ref={parentRef} className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-line bg-card" role="list" aria-label={t("Conversion History")}>
        {loading && items.length === 0 ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={HistoryIcon}
            title={filtersActive ? t("No matching conversions") : t("No history yet")}
            description={filtersActive ? t("Try a different search or filter.") : t("Completed, failed and cancelled conversions will be listed here.")}
            className="h-full"
          />
        ) : (
          <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
            {virtualItems.map((row) => {
              const entry = items[row.index];
              if (!entry) return null;
              return (
                <ContextMenu key={entry.id} items={menu(entry)}>
                  <div
                    role="listitem"
                    style={{ position: "absolute", top: 0, left: 0, width: "100%", height: row.size, transform: `translateY(${row.start}px)` }}
                    className={cn("flex items-center gap-3 border-b border-line px-3 hover:bg-elevated/60", selected.has(entry.id) && "bg-accent/[0.05]")}
                    onDoubleClick={() =>
                      entry.fileExists &&
                      entry.status === "completed" &&
                      api.fileOpen(entry.id).catch((e: { message?: string }) => toast.error("Could not open file", { description: e.message }))
                    }
                  >
                    <Checkbox
                      checked={selected.has(entry.id)}
                      onCheckedChange={() => toggle(entry.id)}
                      aria-label={`Select ${entry.outputName ?? entry.sourceName}`}
                    />
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-elevated text-fg-2">
                      <CategoryIcon category={entry.category} className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] text-fg" title={entry.outputName ?? entry.sourceName}>
                        {entry.outputName ?? entry.sourceName}
                      </div>
                      <div className="flex min-w-0 items-center gap-1.5 text-xs text-fg-2">
                        <span className="font-mono text-[11px] uppercase">{entry.sourceFormat}</span>
                        <ArrowRight className="size-3 text-muted" />
                        <span className="font-mono text-[11px] uppercase">{entry.targetFormat}</span>
                        {entry.error ? <span className="truncate text-danger">· {entry.error}</span> : null}
                      </div>
                    </div>
                    <Badge className="font-mono uppercase">{entry.targetFormat}</Badge>
                    {entry.status === "completed" && !entry.fileExists ? <Badge tone="warning">{t("File cleaned")}</Badge> : null}
                    <StatusBadge state={entry.status as JobState} />
                    <span className="tabular w-20 shrink-0 text-right text-xs text-fg-2">{formatBytes(entry.outputSize ?? entry.sourceSize)}</span>
                    <span className="w-24 shrink-0 text-right text-xs text-fg-2" title={formatDate(entry.createdAt)}>
                      {formatRelative(entry.createdAt)}
                    </span>
                    <DropdownMenu
                      items={menu(entry)}
                      trigger={
                        <Button size="icon-sm" variant="ghost" aria-label="Entry actions">
                          <MoreHorizontal />
                        </Button>
                      }
                    />
                  </div>
                </ContextMenu>
              );
            })}
          </div>
        )}
      </div>
      <div className="pb-6" />

      <ConfirmDialog
        open={confirm != null}
        onOpenChange={(o) => {
          if (!o) {
            setConfirm(null);
            setDeleteFiles(false);
          }
        }}
        title={
          confirm?.kind === "clear"
            ? t("Clear all history?")
            : (confirm?.ids?.length ?? selected.size) === 1
              ? t("Remove 1 entry?")
              : t("Remove {count} entries?", { count: confirm?.ids?.length ?? selected.size })
        }
        description={
          confirm?.kind === "clear"
            ? t("This removes every history entry. Converted files on disk are kept. This cannot be undone.")
            : t("The selected entries are removed from history. Converted files stay on disk unless you choose to delete them below.")
        }
        confirmLabel={confirm?.kind === "clear" ? t("Clear history") : deleteFiles ? t("Remove and delete files") : t("Remove")}
        destructive
        onConfirm={runDelete}
      >
        {confirm?.kind === "selected" ? (
          <label className="mt-4 flex items-center gap-2.5 text-[13px] text-fg">
            <Checkbox checked={deleteFiles} onCheckedChange={(v) => setDeleteFiles(v === true)} />
            {t("Also permanently delete the converted output files")}
          </label>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
