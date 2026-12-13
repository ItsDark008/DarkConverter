import { CATEGORY_ICONS } from "@/lib/categoryIcons";
import { cn } from "@/lib/utils";
import type { ConversionCategory } from "@/types/api";

/**
 * The DarkConverter mark: an open hexagon in the accent color enclosing dual opposing horizontal conversion arrows.
 */
export function LogoMark({ className, title = "DarkConverter" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="200 140 624 720" className={cn("size-6", className)} role="img" aria-label={title}>
      <path
        d="M584.7 254 L771.8 362 L771.8 662 L512 812 L252.2 662 L252.2 362 L439.3 254"
        fill="none"
        stroke="var(--dl-accent)"
        strokeWidth="64"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M380 452 H 644" fill="none" stroke="currentColor" strokeWidth="62" strokeLinecap="round" />
      <path d="M562 374 L644 452 L562 530" fill="none" stroke="currentColor" strokeWidth="62" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M644 576 H 380" fill="none" stroke="currentColor" strokeWidth="62" strokeLinecap="round" />
      <path d="M462 498 L380 576 L462 654" fill="none" stroke="currentColor" strokeWidth="62" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CategoryIcon({ category, className }: { category: ConversionCategory; className?: string }) {
  const Icon = CATEGORY_ICONS[category];
  return <Icon className={cn("size-4 shrink-0", className)} strokeWidth={1.8} aria-hidden />;
}
