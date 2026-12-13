import { CATEGORY_ICONS } from "@/lib/categoryIcons";
import { cn } from "@/lib/utils";
import type { ConversionCategory } from "@/types/api";

/**
 * The DarkConverter mark: Orbital Cycle — two symmetric conversion arcs (accent + foreground)
 * orbiting a central dot.
 */
export function LogoMark({ className, title = "DarkConverter" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="96 96 320 320" className={cn("size-6", className)} role="img" aria-label={title}>
      <path
        d="M 141.36 214.27 A 122 122 0 0 1 367.45 206.38"
        fill="none"
        stroke="var(--dl-accent)"
        strokeWidth="30"
        strokeLinecap="round"
      />
      <path
        d="M 380.03 155.92 L 367.45 206.38 L 316.59 195.57"
        fill="none"
        stroke="var(--dl-accent)"
        strokeWidth="30"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 370.64 297.73 A 122 122 0 0 1 144.55 305.62"
        fill="none"
        stroke="currentColor"
        strokeWidth="30"
        strokeLinecap="round"
      />
      <path
        d="M 131.97 356.08 L 144.55 305.62 L 195.41 316.43"
        fill="none"
        stroke="currentColor"
        strokeWidth="30"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="256" cy="256" r="20" fill="currentColor" />
    </svg>
  );
}

export function CategoryIcon({ category, className }: { category: ConversionCategory; className?: string }) {
  const Icon = CATEGORY_ICONS[category];
  return <Icon className={cn("size-4 shrink-0", className)} strokeWidth={1.8} aria-hidden />;
}
