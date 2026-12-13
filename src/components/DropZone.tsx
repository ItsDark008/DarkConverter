import { useRef, useState, type DragEvent } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

interface DropZoneProps {
  accept?: string;
  multiple?: boolean;
  title: string;
  description: string;
  formats?: string[];
  compact?: boolean;
  onFiles: (files: File[]) => void;
  className?: string;
}

export function DropZone({
  accept,
  multiple = true,
  title,
  description,
  formats,
  compact = false,
  onFiles,
  className,
}: DropZoneProps) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragging) setDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    const list = Array.from(e.dataTransfer.files ?? []);
    if (list.length > 0) onFiles(multiple ? list : list.slice(0, 1));
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      className={cn(
        "group relative flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed text-center transition-colors outline-none",
        "focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30",
        dragging
          ? "border-accent bg-accent/[0.06]"
          : "border-line-strong bg-card hover:border-fg-2/40 hover:bg-elevated/50",
        compact ? "px-6 py-7" : "px-6 py-10",
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []);
          if (list.length > 0) onFiles(list);
          e.target.value = "";
        }}
      />
      <div
        className={cn(
          "mb-3 flex size-10 items-center justify-center rounded-lg border transition-colors",
          dragging ? "border-accent/50 bg-accent/15 text-accent-hover" : "border-line bg-elevated text-fg-2 group-hover:text-fg",
        )}
      >
        <Upload className="size-4" strokeWidth={1.8} />
      </div>
      <div className="text-[14px] font-medium text-fg">{dragging ? t("Drop files to add") : title}</div>
      <p className="mt-1 max-w-md text-xs text-fg-2">{description}</p>
      {formats && formats.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
          {formats.map((f) => (
            <span
              key={f}
              className="rounded border border-line bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-medium text-fg-2 uppercase"
            >
              {f}
            </span>
          ))}
        </div>
      ) : null}
      <div className="mt-4">
        <Button
          size="sm"
          variant="secondary"
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
        >
          {t("Browse files")}
        </Button>
      </div>
    </div>
  );
}
