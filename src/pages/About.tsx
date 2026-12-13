import { Fragment, type ReactNode } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ExternalLink, Keyboard, Layers, Scale, Shield } from "lucide-react";
import { LogoMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Badge, Card, Kbd, SectionTitle } from "@/components/ui/controls";
import { useT } from "@/i18n";
import { CATEGORIES } from "@/lib/formats";
import { isTauriRuntime, modKey } from "@/lib/utils";
import { useApp } from "@/stores/app";

/** Renders the subset of Markdown used by the release changelog (headings, bullets, links as text). */
export function Changelog({ markdown }: { markdown: string }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = (key: number) => {
    if (list.length) {
      blocks.push(
        <ul key={`l${key}`} className="mb-3 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-fg-2">
          {list.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  const clean = (text: string) => text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*`]/g, "");
  markdown.split(/\r?\n/).forEach((line, i) => {
    if (line.startsWith("- ")) {
      list.push(clean(line.slice(2)));
      return;
    }
    flush(i);
    if (line.startsWith("# ")) return;
    if (line.startsWith("## ")) blocks.push(<h3 key={i} className="mt-4 mb-2 text-[14px] font-semibold text-fg first:mt-0">{clean(line.slice(3))}</h3>);
    else if (line.startsWith("### ")) blocks.push(<h4 key={i} className="mt-2 mb-1.5 text-xs font-semibold tracking-wide text-fg-2 uppercase">{clean(line.slice(4))}</h4>);
    else if (line.trim()) blocks.push(<p key={i} className="mb-2 text-[13px] text-fg-2">{clean(line)}</p>);
  });
  flush(-1);
  return <div data-selectable>{blocks.map((b, i) => <Fragment key={i}>{b}</Fragment>)}</div>;
}

const SHORTCUTS: [string[], string][] = [
  [[modKey, "1…9"], "Switch between pages"],
  [[modKey, "B"], "Collapse or expand the sidebar"],
  [[modKey, ","], "Open settings"],
  [["?"], "Show keyboard shortcuts"],
];

export function ShortcutList() {
  const t = useT();
  return (
    <ul className="divide-y divide-line">
      {SHORTCUTS.map(([keys, label]) => (
        <li key={`${keys.join("+")}-${label}`} className="flex items-center justify-between gap-4 py-2 text-[13px]">
          <span className="text-fg-2">{t(label)}</span>
          <span className="flex shrink-0 gap-1">
            {keys.map((k) => (
              <Kbd key={k}>{k}</Kbd>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

const NOTICES: [string, string, string][] = [
  ["Tauri", "MIT / Apache-2.0", "Desktop application framework"],
  ["React", "MIT", "User interface library"],
  ["Radix UI & shadcn/ui patterns", "MIT", "Accessible interface primitives"],
  ["Lucide", "ISC", "Icons"],
  ["Inter", "SIL Open Font License 1.1", "Typeface"],
  ["Sharp / libvips", "Apache-2.0 / LGPL-3.0", "Local image processing"],
  ["FFmpeg", "GPL-3.0 / LGPL", "Local video and audio transcoding"],
  ["pdf-lib, pdf-parse, docx, mammoth, jszip", "MIT / BSD", "Local document and archive processing"],
  ["js-yaml, smol-toml, fast-xml-parser, csv", "MIT", "Structured data parsing and serialization"],
];

export function AboutPage() {
  const t = useT();
  const info = useApp((s) => s.info);
  const capabilities = useApp((s) => s.capabilities);

  return (
    <div className="mx-auto max-w-[880px] overflow-y-auto px-8 py-10" style={{ maxHeight: "100%" }}>
      <div className="flex items-center gap-5">
        <div className="flex size-20 items-center justify-center rounded-[22px] border border-line bg-card">
          <LogoMark className="size-11 text-fg" />
        </div>
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight">DarkConverter</h1>
          <p className="text-[14px] text-fg-2">{t("Any file. Local speed.")}</p>
          <p className="tabular mt-1 text-xs text-muted">
            {t("Version")} {info?.version} · Tauri {info?.tauriVersion} · {info?.os} {info?.arch}
          </p>
          <p className="mt-0.5 text-xs text-fg-2">
            {t("Created by")} <span className="font-medium text-fg">ItsDark008</span>
          </p>
        </div>
      </div>

      <p className="mt-6 max-w-2xl text-[13px] leading-relaxed text-fg-2">
        {t("DarkConverter is a free, open-source desktop file converter for images, video, audio, documents, structured data and archives. Every conversion runs directly on this device with local libraries and system tools, saving output straight to your chosen folder without cloud uploads or file-size limits.")}
      </p>
      {info?.repository ? (
        <Button
          className="mt-4"
          variant="secondary"
          onClick={() => {
            const url = `https://github.com/${info.repository}`;
            if (isTauriRuntime()) void openUrl(url);
            else window.open(url, "_blank", "noopener,noreferrer");
          }}
        >
          <ExternalLink /> {t("Source code")}
        </Button>
      ) : null}

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <SectionTitle>
            <span className="flex items-center gap-2">
              <Shield className="size-4 text-success" /> {t("Local-first privacy")}
            </span>
          </SectionTitle>
          <p className="text-[13px] leading-relaxed text-fg-2">
            {t("Your files never leave your computer. DarkConverter has no telemetry, analytics, tracking, advertisements, accounts or cloud storage. Temporary buffers are cleaned automatically after each conversion.")}
          </p>
        </Card>
        <Card className="p-5">
          <SectionTitle>
            <span className="flex items-center gap-2">
              <Keyboard className="size-4" /> {t("Keyboard shortcuts")}
            </span>
          </SectionTitle>
          <ShortcutList />
        </Card>
      </div>

      <Card className="mt-4 p-5">
        <SectionTitle>
          <span className="flex items-center gap-2">
            <Layers className="size-4" /> {t("Supported formats")}
          </span>
        </SectionTitle>
        <div className="divide-y divide-line">
          {CATEGORIES.map((cat) => (
            <div key={cat.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <span className="text-[13px] font-medium text-fg">{t(cat.shortLabel)}</span>
              <div className="flex flex-wrap gap-1.5">
                {cat.formats.map((fmt) => {
                  const sup = capabilities?.formats.find((f) => f.category === cat.id && f.format === fmt);
                  return (
                    <Badge key={fmt} tone={sup?.requiresDependency ? "warning" : "neutral"} className="font-mono uppercase">
                      {fmt}
                    </Badge>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-4 p-5">
        <SectionTitle>
          <span className="flex items-center gap-2">
            <Scale className="size-4" /> {t("Licenses")}
          </span>
        </SectionTitle>
        <p className="mb-3 text-[13px] text-fg-2">{t("DarkConverter is released under the MIT License. It builds on the following projects:")}</p>
        <table className="w-full text-left text-[12px]">
          <tbody className="divide-y divide-line">
            {NOTICES.map(([name, license, role]) => (
              <tr key={name}>
                <td className="py-1.5 pr-3 text-fg">{name}</td>
                <td className="py-1.5 pr-3 text-fg-2">{license}</td>
                <td className="py-1.5 text-muted">{t(role)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="mt-4 p-5">
        <SectionTitle>{t("Changelog")}</SectionTitle>
        {info ? <Changelog markdown={info.changelog} /> : null}
      </Card>
    </div>
  );
}
