import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Segmented, Switch } from "@/components/ui/controls";
import { resolveLanguage, useT } from "@/i18n";
import { AUDIO_BITRATES } from "@/lib/formats";
import { useApp } from "@/stores/app";
import type { ConversionCategory, ConversionOptions } from "@/types/api";

interface CategoryOptionsFormProps {
  category: ConversionCategory;
  targetFormat: string;
  options: ConversionOptions;
  onChange: (patch: Partial<ConversionOptions>) => void;
}

const AUDIO_TARGETS = new Set(["mp3", "wav", "flac", "aac", "ogg", "m4a"]);

function QuickPresets({
  label,
  presets,
  onSelect,
}: {
  label: string;
  presets: { name: string; patch: Partial<ConversionOptions> }[];
  onSelect: (patch: Partial<ConversionOptions>) => void;
}) {
  return (
    <div>
      <Label className="mb-1.5 block">{label}</Label>
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <Button key={p.name} size="sm" variant="outline" onClick={() => onSelect(p.patch)}>
            {p.name}
          </Button>
        ))}
      </div>
    </div>
  );
}

function TrimFields({
  options,
  onChange,
  it,
}: {
  options: ConversionOptions;
  onChange: (patch: Partial<ConversionOptions>) => void;
  it: boolean;
}) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="trim-start" className="mb-1.5 block">
            {it ? "Taglio inizio" : "Trim start"}
          </Label>
          <Input
            id="trim-start"
            placeholder="00:00:00"
            className="font-mono"
            value={options.trimStart ?? ""}
            onChange={(e) => onChange({ trimStart: e.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="trim-end" className="mb-1.5 block">
            {it ? "Taglio fine" : "Trim end"}
          </Label>
          <Input
            id="trim-end"
            placeholder="00:00:30"
            className="font-mono"
            value={options.trimEnd ?? ""}
            onChange={(e) => onChange({ trimEnd: e.target.value })}
          />
        </div>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-fg-2">
        {it
          ? "Opzionale: estrae solo una porzione del file (es. 00:00:10 → 00:00:45 oppure in secondi come 10 → 45). Lascia vuoto per l'intero file."
          : "Optional: extract only a clip (e.g. 00:00:10 → 00:00:45 or seconds like 10 → 45). Leave blank to convert the entire file."}
      </p>
    </div>
  );
}

export function CategoryOptionsForm({ category, targetFormat, options, onChange }: CategoryOptionsFormProps) {
  const t = useT();
  const lang = resolveLanguage(useApp((s) => s.settings?.language));
  const it = lang === "it";

  if (category === "images") {
    const supportsQuality = ["jpg", "jpeg", "webp", "avif"].includes(targetFormat);
    const supportsLossless = ["webp", "avif"].includes(targetFormat);
    const q = options.quality ?? 85;
    const qTag = q >= 92 ? (it ? "Quasi originale" : "Near-original") : q >= 80 ? (it ? "Bilanciato" : "Balanced") : it ? "Leggero" : "Compact";

    return (
      <div className="space-y-4">
        <QuickPresets
          label={it ? "Preset rapidi" : "Quick presets"}
          onSelect={onChange}
          presets={[
            { name: it ? "Bilanciato" : "Balanced", patch: { quality: 85, lossless: false, stripMetadata: true } },
            { name: it ? "Web leggero" : "Web light", patch: { quality: 72, width: 1920, height: null, maintainAspect: true, lossless: false, stripMetadata: true } },
            { name: it ? "Massima qualità" : "Max quality", patch: { quality: 98, width: null, height: null, lossless: supportsLossless, stripMetadata: false } },
          ]}
        />

        {supportsQuality ? (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <Label htmlFor="img-quality">{t("Quality")}</Label>
              <span className="tabular font-mono text-xs text-fg">
                {q}% · {qTag}
              </span>
            </div>
            <input
              id="img-quality"
              type="range"
              min={10}
              max={100}
              step={1}
              value={q}
              disabled={options.lossless}
              onChange={(e) => onChange({ quality: Number(e.target.value) })}
              className="h-1.5 w-full cursor-pointer accent-accent disabled:opacity-40"
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-fg-2">
              {t("Higher values keep finer details at a larger file size. 85% looks nearly identical to 100% while saving 40–60% space; 65–75% is ideal for web.")}
            </p>
          </div>
        ) : null}

        <div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="img-width" className="mb-1.5 block">
                {t("Width (px)")}
              </Label>
              <Input
                id="img-width"
                type="number"
                min={1}
                max={16384}
                placeholder={t("Original")}
                value={options.width ?? ""}
                onChange={(e) => onChange({ width: e.target.value ? Number(e.target.value) : null })}
              />
            </div>
            <div>
              <Label htmlFor="img-height" className="mb-1.5 block">
                {t("Height (px)")}
              </Label>
              <Input
                id="img-height"
                type="number"
                min={1}
                max={16384}
                placeholder={t("Original")}
                value={options.height ?? ""}
                onChange={(e) => onChange({ height: e.target.value ? Number(e.target.value) : null })}
              />
            </div>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-fg-2">
            {t("Leave blank to keep original dimensions. Setting only one side scales the other automatically when aspect ratio is locked.")}
          </p>
        </div>

        <div>
          <Label className="mb-1.5 block">{it ? "Rotazione" : "Rotate"}</Label>
          <Segmented
            aria-label={it ? "Rotazione" : "Rotate"}
            size="sm"
            className="w-full"
            value={String(options.rotate ?? 0)}
            onValueChange={(v) => onChange({ rotate: Number(v) as 0 | 90 | 180 | 270 })}
            options={[
              { value: "0", label: "0°" },
              { value: "90", label: "90°" },
              { value: "180", label: "180°" },
              { value: "270", label: "270°" },
            ]}
          />
          <div className="mt-2.5 flex items-center gap-4">
            <label className="flex flex-1 items-center justify-between gap-2 text-xs text-fg-2">
              <span>{it ? "Specchia orizz." : "Flip horiz."}</span>
              <Switch checked={options.flipH ?? false} onCheckedChange={(flipH) => onChange({ flipH })} />
            </label>
            <label className="flex flex-1 items-center justify-between gap-2 text-xs text-fg-2">
              <span>{it ? "Specchia vert." : "Flip vert."}</span>
              <Switch checked={options.flipV ?? false} onCheckedChange={(flipV) => onChange({ flipV })} />
            </label>
          </div>
        </div>

        <div className="flex items-start justify-between gap-4 pt-1">
          <div>
            <div className="text-[13px] font-medium text-fg">{t("Maintain aspect ratio")}</div>
            <div className="mt-0.5 text-xs leading-relaxed text-fg-2">
              {t("Prevents stretching: fits inside your target size instead of forcing exact width and height.")}
            </div>
          </div>
          <Switch checked={options.maintainAspect ?? true} onCheckedChange={(maintainAspect) => onChange({ maintainAspect })} />
        </div>

        {supportsLossless ? (
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[13px] font-medium text-fg">{t("Lossless encoding")}</div>
              <div className="mt-0.5 text-xs leading-relaxed text-fg-2">
                {t("Keeps 100% identical pixels (like PNG) instead of compressing. Files are typically 2–4× larger than quality 85%.")}
              </div>
            </div>
            <Switch checked={options.lossless ?? false} onCheckedChange={(lossless) => onChange({ lossless })} />
          </div>
        ) : null}

        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[13px] font-medium text-fg">{t("Strip EXIF metadata")}</div>
            <div className="mt-0.5 text-xs leading-relaxed text-fg-2">
              {t("Removes camera model, GPS coordinates and dates for privacy and slightly smaller files.")}
            </div>
          </div>
          <Switch checked={options.stripMetadata ?? true} onCheckedChange={(stripMetadata) => onChange({ stripMetadata })} />
        </div>
      </div>
    );
  }

  if (category === "video") {
    const extractingAudio = AUDIO_TARGETS.has(targetFormat);
    const isGif = targetFormat === "gif";

    if (extractingAudio) {
      return (
        <div className="space-y-4">
          <div className="rounded-lg border border-accent/30 bg-accent/[0.06] px-3 py-2.5 text-xs leading-relaxed text-fg-2">
            {it
              ? `Estrazione audio diretta in ${targetFormat.toUpperCase()}: il video viene scartato e viene salvata solo la traccia audio.`
              : `Direct audio extraction to ${targetFormat.toUpperCase()}: video frames are stripped and only the audio track is saved.`}
          </div>
          <CategoryOptionsForm category="audio" targetFormat={targetFormat} options={options} onChange={onChange} />
        </div>
      );
    }

    const crf = options.crf ?? 23;
    const crfTag = crf <= 18 ? (it ? "Alta" : "High") : crf <= 24 ? (it ? "Bilanciata" : "Balanced") : it ? "Compatta" : "Compact";
    const isRemux = options.videoCodec === "copy";

    return (
      <div className="space-y-4">
        {!isGif ? (
          <QuickPresets
            label={it ? "Preset rapidi" : "Quick presets"}
            onSelect={onChange}
            presets={[
              { name: it ? "Bilanciato" : "Balanced", patch: { videoCodec: "auto", speedPreset: "medium", crf: 23, resolution: "original", fps: "original" } },
              { name: it ? "Chat / Web" : "Web / Chat", patch: { videoCodec: "h264", speedPreset: "fast", crf: 28, resolution: "720p", fps: "30" } },
              { name: it ? "Archivio HD" : "Archive HQ", patch: { videoCodec: "h265", speedPreset: "slow", crf: 18, resolution: "original" } },
              { name: it ? "Remux istantaneo" : "Instant Remux", patch: { videoCodec: "copy", audioCodec: "copy" } },
            ]}
          />
        ) : (
          <div className="rounded-lg border border-line bg-elevated px-3 py-2.5 text-xs leading-relaxed text-fg-2">
            {it
              ? "Esportazione GIF animata con palette ottimizzata (max 640 px di default). Usa il Taglio sotto per clip brevi di 3–10 secondi."
              : "Animated GIF export with optimized color palette (max 640 px default). Use Trim below for short 3–10 second clips."}
          </div>
        )}

        {!isGif ? (
          <>
            <div>
              <Label className="mb-1.5 block">{it ? "Encoder video (Codec)" : "Video encoder (Codec)"}</Label>
              <Select
                aria-label={it ? "Encoder video" : "Video encoder"}
                value={options.videoCodec ?? "auto"}
                onValueChange={(videoCodec) => onChange({ videoCodec })}
                options={[
                  { value: "auto", label: it ? "Auto (consigliato)" : "Auto (recommended)", description: it ? "Sceglie il codec migliore per il contenitore scelto" : "Picks the optimal codec for the selected container" },
                  { value: "h264", label: "H.264 (libx264)", description: it ? "Compatibile ovunque · veloce, peso standard" : "Universal compatibility · fast, standard file size" },
                  { value: "h265", label: "H.265 / HEVC (libx265)", description: it ? "~30–40% più leggero di H.264 a pari qualità · più lento" : "~30–40% smaller than H.264 at equal quality · slower" },
                  { value: "vp9", label: "VP9 (libvpx-vp9)", description: it ? "Open-source per WebM/MKV · ottimo per il web" : "Open-source for WebM/MKV · great web efficiency" },
                  { value: "av1", label: "AV1 (libsvtav1)", description: it ? "Massima compressione moderna (~45% meno di H.264)" : "Best modern compression (~45% smaller than H.264)" },
                  { value: "copy", label: it ? "Copia video (Remux)" : "Copy video (Remux)", description: it ? "Cambia solo contenitore in pochi secondi · 0 perdita qualità" : "Changes container in seconds · zero quality loss" },
                ]}
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-fg-2">
                {it
                  ? "H.264 funziona su ogni schermo; H.265 e AV1 riducono molto il peso; Copia (Remux) cambia formato (es. MKV → MP4) senza ricodificare."
                  : "H.264 plays everywhere; H.265 & AV1 shrink file size significantly; Copy (Remux) changes container (e.g. MKV → MP4) without re-encoding."}
              </p>
            </div>

            {!isRemux ? (
              <>
                <div>
                  <Label className="mb-1.5 block">{it ? "Velocità di codifica" : "Encoding speed"}</Label>
                  <Segmented
                    aria-label={it ? "Velocità di codifica" : "Encoding speed"}
                    size="sm"
                    className="w-full"
                    value={options.speedPreset ?? "medium"}
                    onValueChange={(speedPreset) => onChange({ speedPreset })}
                    options={[
                      { value: "fast", label: it ? "Veloce" : "Fast" },
                      { value: "medium", label: it ? "Bilanciata" : "Balanced" },
                      { value: "slow", label: it ? "Lenta (compatta)" : "Slow (smallest)" },
                    ]}
                  />
                  <p className="mt-1.5 text-[11px] leading-relaxed text-fg-2">
                    {it
                      ? "Veloce finisce prima ma crea file ~10–15% più grandi; Lenta impiega il doppio ma comprime meglio a parità di nitidezza."
                      : "Fast finishes sooner with ~10–15% larger files; Slow takes longer for tighter compression at identical quality."}
                  </p>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <Label htmlFor="vid-crf">{t("Quality (CRF)")}</Label>
                    <span className="tabular font-mono text-xs text-fg">
                      {crf} · {crfTag}
                    </span>
                  </div>
                  <input
                    id="vid-crf"
                    type="range"
                    min={14}
                    max={35}
                    step={1}
                    value={crf}
                    onChange={(e) => onChange({ crf: Number(e.target.value) })}
                    className="h-1.5 w-full cursor-pointer accent-accent"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-muted">
                    <span>{t("Higher quality (14)")}</span>
                    <span>{t("Smaller file (35)")}</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-fg-2">
                    {t("Lower CRF = sharper video & bigger file. 18 is visually lossless (~2× larger), 23 is the standard balance, 28+ cuts size in half with softer detail.")}
                  </p>
                </div>
              </>
            ) : null}
          </>
        ) : null}

        {!isRemux ? (
          <div>
            <Label className="mb-1.5 block">{t("Resolution")}</Label>
            <Select
              aria-label={t("Resolution")}
              value={options.resolution ?? "original"}
              onValueChange={(resolution) => onChange({ resolution })}
              options={[
                { value: "original", label: t("Keep original"), description: it ? "Nessun ridimensionamento, qualità sorgente intatta" : "No scaling, preserves source pixel dimensions" },
                { value: "2160p", label: "4K (2160p)", description: it ? "Ultra HD · file molto grandi (~4× rispetto a 1080p)" : "Ultra HD · very large files (~4× pixels of 1080p)" },
                { value: "1440p", label: "1440p QHD", description: it ? "Nitido su monitor desktop · ~1,8× rispetto a 1080p" : "Sharp on desktop monitors · ~1.8× pixels of 1080p" },
                { value: "1080p", label: "1080p Full HD", description: it ? "Standard consigliato · ottimo equilibrio nitidezza/peso" : "Recommended standard · best sharpness-to-size balance" },
                { value: "720p", label: "720p HD", description: it ? "~50% più leggero di 1080p · veloce da condividere" : "~50% smaller than 1080p · fast to share" },
                { value: "480p", label: "480p SD", description: it ? "Peso minimo · adatto ad anteprime o connessioni lente" : "Smallest size · suited for previews or low bandwidth" },
              ]}
            />
          </div>
        ) : null}

        {!isGif ? (
          <div className="grid grid-cols-2 gap-3">
            {!isRemux ? (
              <div>
                <Label className="mb-1.5 block">{t("Frame rate")}</Label>
                <Select
                  aria-label={t("Frame rate")}
                  value={options.fps ?? "original"}
                  onValueChange={(fps) => onChange({ fps })}
                  options={[
                    { value: "original", label: t("Original"), description: it ? "Mantiene gli FPS sorgente" : "Matches source FPS" },
                    { value: "60", label: "60 fps", description: it ? "Fluido (gaming/sport)" : "Smooth (gaming/sports)" },
                    { value: "30", label: "30 fps", description: it ? "Standard web" : "Web standard" },
                    { value: "24", label: "24 fps", description: it ? "Cinema" : "Cinema look" },
                  ]}
                />
              </div>
            ) : null}
            <div className={isRemux ? "col-span-2" : undefined}>
              <Label className="mb-1.5 block">{t("Audio track")}</Label>
              <Select
                aria-label={t("Audio track")}
                value={options.audioCodec ?? (targetFormat === "webm" ? "opus" : "aac")}
                onValueChange={(audioCodec) => onChange({ audioCodec })}
                options={[
                  { value: "aac", label: "AAC", description: it ? "Universale per MP4/MOV/MKV" : "Universal for MP4/MOV/MKV" },
                  { value: "opus", label: "Opus", description: it ? "Più compatto · nativo per WEBM" : "Smaller · native for WEBM" },
                  { value: "copy", label: it ? "Copia traccia" : "Copy stream", description: it ? "Nessuna ricodifica · istantaneo" : "No re-encode · fastest" },
                  { value: "none", label: it ? "Rimuovi audio" : "Remove audio", description: it ? "Video muto" : "Silent video" },
                ]}
              />
            </div>
          </div>
        ) : null}

        <TrimFields options={options} onChange={onChange} it={it} />
      </div>
    );
  }

  if (category === "audio") {
    const lossless = targetFormat === "wav" || targetFormat === "flac";
    const bitrateHints: Record<number, string> = it
      ? {
          64: "Voce / podcast · ~0,5 MB/min (peso minimo)",
          96: "Voce chiara o audio leggero · ~0,7 MB/min",
          128: "Compatto per musica base · ~1,0 MB/min",
          192: "Consigliato · trasparente per quasi tutti (~1,4 MB/min)",
          256: "Alta qualità · ~1,9 MB/min",
          320: "Massima qualità lossy · ~2,4 MB/min (2,5× rispetto a 128)",
        }
      : {
          64: "Voice / podcasts · ~0.5 MB/min (smallest)",
          96: "Clear speech or compact audio · ~0.7 MB/min",
          128: "Compact standard music · ~1.0 MB/min",
          192: "Recommended · transparent for most listeners (~1.4 MB/min)",
          256: "High fidelity · ~1.9 MB/min",
          320: "Maximum lossy quality · ~2.4 MB/min (2.5× of 128)",
        };

    return (
      <div className="space-y-4">
        <QuickPresets
          label={it ? "Preset rapidi" : "Quick presets"}
          onSelect={onChange}
          presets={[
            { name: it ? "Musica 192k" : "Music 192k", patch: { bitrateKbps: 192, sampleRate: "original", channels: "original", normalize: false } },
            { name: it ? "Massimo 320k" : "Max 320k", patch: { bitrateKbps: 320, sampleRate: "48000", channels: "2" } },
            { name: it ? "Voce / Podcast" : "Voice / Podcast", patch: { bitrateKbps: 96, sampleRate: "44100", channels: "1", normalize: true } },
          ]}
        />

        {!lossless ? (
          <div>
            <Label className="mb-1.5 block">{t("Bitrate")}</Label>
            <Select
              aria-label={t("Bitrate")}
              value={String(options.bitrateKbps ?? 192)}
              onValueChange={(v) => onChange({ bitrateKbps: Number(v) })}
              options={AUDIO_BITRATES.map((b) => ({
                value: String(b),
                label: `${b} kbps`,
                description: bitrateHints[b],
              }))}
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-fg-2">
              {t("Higher kbps = better audio fidelity and larger file. 192 kbps sounds transparent to most ears (~1.4 MB/min); 320 kbps is max MP3 (~2.4 MB/min); 128 kbps is compact (~1 MB/min).")}
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-line bg-elevated px-3 py-2.5 text-xs leading-relaxed text-fg-2">
            <span className="font-medium text-fg uppercase">{targetFormat}</span>{" "}
            {it
              ? "usa una codifica senza perdita (lossless): il bitrate viene gestito automaticamente per mantenere ogni campione identico."
              : "uses lossless encoding: bitrate is determined automatically to preserve every audio sample identically."}
          </div>
        )}

        <div>
          <Label className="mb-1.5 block">{t("Sample rate")}</Label>
          <Select
            aria-label={t("Sample rate")}
            value={options.sampleRate ?? "original"}
            onValueChange={(sampleRate) => onChange({ sampleRate })}
            options={[
              { value: "original", label: t("Keep original"), description: it ? "Evita ricampionamenti inutili" : "Avoids unnecessary resampling" },
              { value: "48000", label: "48 kHz", description: it ? "Standard video, film e streaming" : "Video, film and streaming standard" },
              { value: "44100", label: "44.1 kHz (CD)", description: it ? "Standard musicale da Audio CD" : "Standard music Audio CD quality" },
              { value: "22050", label: "22.05 kHz", description: it ? "Metà banda · ottimo per risparmiare spazio su voce" : "Half bandwidth · saves space for voice recordings" },
            ]}
          />
        </div>

        <div>
          <Label className="mb-1.5 block">{t("Channels")}</Label>
          <Segmented
            aria-label={t("Channels")}
            size="sm"
            className="w-full"
            value={options.channels ?? "original"}
            onValueChange={(channels) => onChange({ channels })}
            options={[
              { value: "original", label: t("Original") },
              { value: "2", label: t("Stereo") },
              { value: "1", label: t("Mono") },
            ]}
          />
          <p className="mt-1.5 text-[11px] leading-relaxed text-fg-2">
            {t("Stereo keeps left/right separation for music; Mono merges to 1 channel (~30–50% smaller, great for podcasts and voice).")}
          </p>
        </div>

        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[13px] font-medium text-fg">{it ? "Normalizza volume (loudnorm)" : "Normalize loudness (loudnorm)"}</div>
            <div className="mt-0.5 text-xs leading-relaxed text-fg-2">
              {it
                ? "Livella tracce troppo basse o troppo alte allo standard moderno (-14 LUFS) come Spotify/YouTube."
                : "Balances quiet or overly loud tracks to the modern -14 LUFS loudness standard (like Spotify/YouTube)."}
            </div>
          </div>
          <Switch checked={options.normalize ?? false} onCheckedChange={(normalize) => onChange({ normalize })} />
        </div>

        <TrimFields options={options} onChange={onChange} it={it} />
      </div>
    );
  }

  if (category === "documents") {
    return (
      <div className="space-y-4">
        <div>
          <Label className="mb-1.5 block">{t("Page size")}</Label>
          <Segmented
            aria-label={t("Page size")}
            size="sm"
            className="w-full"
            value={options.pageSize ?? "A4"}
            onValueChange={(pageSize) => onChange({ pageSize })}
            options={[
              { value: "A4", label: "A4" },
              { value: "Letter", label: "US Letter" },
            ]}
          />
          <p className="mt-1.5 text-[11px] leading-relaxed text-fg-2">
            {t("A4 (210×297 mm) is the international/European standard; US Letter (8.5×11 in) is standard in North America.")}
          </p>
        </div>

        <div>
          <Label className="mb-1.5 block">{t("Base font size")}</Label>
          <Select
            aria-label={t("Base font size")}
            value={String(options.fontSize ?? 11)}
            onValueChange={(v) => onChange({ fontSize: Number(v) })}
            options={[
              { value: "10", label: it ? "10 pt · Compatto" : "10 pt · Compact", description: it ? "Più testo per pagina, ideale per note dense" : "Fits more text per page, suited for dense notes" },
              { value: "11", label: it ? "11 pt · Standard" : "11 pt · Standard", description: it ? "Dimensione classica da documento" : "Classic balanced document readability" },
              { value: "12", label: it ? "12 pt · Comodo" : "12 pt · Comfortable", description: it ? "Più arioso e facile da leggere" : "More spacious and effortless to read" },
              { value: "14", label: it ? "14 pt · Grande" : "14 pt · Large", description: it ? "Alta leggibilità per schermi piccoli o stampa" : "High legibility for small screens or print" },
            ]}
          />
        </div>
      </div>
    );
  }

  if (category === "data") {
    return (
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[13px] font-medium text-fg">{t("Pretty-print output")}</div>
            <div className="mt-0.5 text-xs leading-relaxed text-fg-2">
              {t("Adds indentation and line breaks for humans vs compact single-line output (smaller for APIs and scripts).")}
            </div>
          </div>
          <Switch checked={options.pretty ?? true} onCheckedChange={(pretty) => onChange({ pretty })} />
        </div>

        {options.pretty !== false ? (
          <div>
            <Label className="mb-1.5 block">{t("Indentation")}</Label>
            <Segmented
              aria-label={t("Indentation")}
              size="sm"
              className="w-full"
              value={String(options.indent ?? 2)}
              onValueChange={(v) => onChange({ indent: Number(v) })}
              options={[
                { value: "2", label: it ? "2 spazi" : "2 spaces" },
                { value: "4", label: it ? "4 spazi" : "4 spaces" },
              ]}
            />
          </div>
        ) : null}

        <div>
          <Label className="mb-1.5 block">{t("CSV delimiter")}</Label>
          <Select
            aria-label={t("CSV delimiter")}
            value={options.csvDelimiter ?? ","}
            onValueChange={(csvDelimiter) => onChange({ csvDelimiter })}
            options={[
              { value: ",", label: it ? "Virgola (,)" : "Comma (,)", description: it ? "Standard internazionale (US/UK, database, Python)" : "International standard (databases, Python, Sheets)" },
              { value: ";", label: it ? "Punto e virgola (;)" : "Semicolon (;)", description: it ? "Consigliato per Excel in italiano/europeo" : "Opens cleanly in European/Italian Excel" },
              { value: "\t", label: "Tab (TSV)", description: it ? "Separa con tabulazione · evita conflitti con virgole" : "Tab-separated · avoids conflicts with commas in text" },
            ]}
          />
        </div>
      </div>
    );
  }

  // archives
  return (
    <div className="space-y-4">
      <div>
        <Label className="mb-1.5 block">{t("Compression level")}</Label>
        <Select
          aria-label={t("Compression level")}
          value={options.compressionLevel ?? "normal"}
          onValueChange={(compressionLevel) => onChange({ compressionLevel })}
          options={[
            { value: "store", label: it ? "Store (nessuna compressione)" : "Store (no compression)", description: it ? "Istantaneo · 0% riduzione, utile per foto/video già compressi" : "Instant · 0% smaller, best for already-compressed media" },
            { value: "fast", label: it ? "Veloce" : "Fast", description: it ? "Poca CPU · buona velocità con risparmio moderato" : "Low CPU · quick packing with moderate savings" },
            { value: "normal", label: it ? "Normale (consigliato)" : "Normal (recommended)", description: it ? "Miglior equilibrio tra tempo e dimensione finale" : "Best balance between speed and final archive size" },
            { value: "maximum", label: it ? "Massima" : "Maximum", description: it ? "Più lento · file più piccolo possibile (ottimo per testo/codice)" : "Slowest · smallest file possible (best on text/code)" },
          ]}
        />
      </div>
    </div>
  );
}
