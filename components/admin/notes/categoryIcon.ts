import * as LucideIcons from "lucide-react";
import type { LucideIcon } from "lucide-react";

/**
 * Lucide icon for a category's stored icon name ("server", "file-text", "Blocks"...).
 * Lucide icons are forwardRef objects, not functions, so check for a render target rather
 * than `typeof === "function"` (which always fell back to the default).
 */
export function categoryIcon(name: string | null | undefined): LucideIcon {
  if (!name) return LucideIcons.FileText;
  const pascal = name
    .split(/[-_\s]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  const icon = (LucideIcons as unknown as Record<string, unknown>)[pascal];
  return icon && (typeof icon === "function" || typeof icon === "object") ? (icon as LucideIcon) : LucideIcons.FileText;
}
