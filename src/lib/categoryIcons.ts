import { Archive, Braces, FileText, Film, Image as ImageIcon, Music, type LucideIcon } from "lucide-react";
import type { ConversionCategory } from "@/types/api";

export const CATEGORY_ICONS: Record<ConversionCategory, LucideIcon> = {
  images: ImageIcon,
  video: Film,
  audio: Music,
  documents: FileText,
  data: Braces,
  archives: Archive,
};
