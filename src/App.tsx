import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import { Loader2 } from "lucide-react";
import { LogoMark } from "@/components/brand";
import { ErrorBoundary } from "@/components/common";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/controls";
import { Dialog, DialogContent } from "@/components/ui/overlays";
import { useT } from "@/i18n";
import { useAppearance, useBackendEvents, useGlobalShortcuts, useUpdateNotifications } from "@/hooks/useAppEffects";
import { AppLayout } from "@/layouts/AppLayout";
import { AboutPage, ShortcutList } from "@/pages/About";
import { ConverterWorkspace } from "@/pages/ConverterWorkspace";
import { HistoryPage } from "@/pages/History";
import { OverviewPage } from "@/pages/Overview";
import { SettingsPage } from "@/pages/Settings";
import { useApp } from "@/stores/app";
import type { AppError, ConversionCategory } from "@/types/api";

const CONVERTER_PAGES: ConversionCategory[] = ["images", "video", "audio", "documents", "data", "archives"];

function Splash({ error, onRetry }: { error: AppError | null; onRetry: () => void }) {
  const t = useT();
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-bg">
      <LogoMark className="size-12 text-fg" />
      {error ? (
        <div className="max-w-sm text-center">
          <p className="text-[14px] font-medium">{t("DarkConverter could not start")}</p>
          <p className="mt-1 text-[13px] text-fg-2" data-selectable>
            {error.message}
          </p>
          <Button className="mt-4" variant="primary" onClick={onRetry}>
            {t("Try again")}
          </Button>
        </div>
      ) : (
        <Loader2 className="size-5 animate-spin text-fg-2" aria-label={t("Loading")} />
      )}
    </div>
  );
}

export function App() {
  const t = useT();
  const page = useApp((s) => s.page);
  const settings = useApp((s) => s.settings);
  const bootstrap = useApp((s) => s.bootstrap);
  const shortcutsOpen = useApp((s) => s.shortcutsOpen);
  const setShortcutsOpen = useApp((s) => s.setShortcutsOpen);
  const [error, setError] = useState<AppError | null>(null);

  useEffect(() => {
    bootstrap().catch((e: AppError) => setError(e));
  }, [bootstrap]);

  const retry = () => {
    setError(null);
    bootstrap().catch((e: AppError) => setError(e));
  };

  useBackendEvents();
  useAppearance(settings);
  useGlobalShortcuts();
  useUpdateNotifications();

  if (!settings) return <Splash error={error} onRetry={retry} />;

  return (
    <TooltipProvider delayDuration={400}>
      <AppLayout>
        <ErrorBoundary key={page}>
          <div className="h-full overflow-y-auto">
            {page === "overview" ? <OverviewPage /> : null}
            {CONVERTER_PAGES.includes(page as ConversionCategory) ? (
              <ConverterWorkspace key={page} category={page as ConversionCategory} />
            ) : null}
            {page === "history" ? <HistoryPage /> : null}
            {page === "settings" ? <SettingsPage /> : null}
            {page === "about" ? <AboutPage /> : null}
          </div>
        </ErrorBoundary>
      </AppLayout>

      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent title={t("Keyboard shortcuts")}>
          <ShortcutList />
        </DialogContent>
      </Dialog>

      <Toaster
        theme="dark"
        position="bottom-right"
        toastOptions={{
          classNames: {
            toast: "!bg-elevated !border !border-line-strong !text-fg !rounded-lg !shadow-2xl !shadow-black !font-sans",
            description: "!text-fg-2",
            actionButton: "!bg-accent !text-accent-fg",
          },
        }}
      />
    </TooltipProvider>
  );
}
