"use client";

import { categoryIcon } from "@/components/admin/notes/categoryIcon";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useCategories, useDeleteCategory } from "@/hooks/useCategories";
import { useNotes } from "@/hooks/useNotes";
import { cn } from "@/lib/utils";
import type { NoteCategory } from "@/types/category";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const iconBtn =
  "grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Categories with how many notes use each, shown as the "Categories" tab of admin Notes. */
export function CategoriesPanel() {
  const { data: categories, isLoading } = useCategories();
  const { data: notes } = useNotes();
  const deleteCategory = useDeleteCategory();
  const [deleting, setDeleting] = useState<NoteCategory | null>(null);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of notes ?? []) m.set(n.category, (m.get(n.category) ?? 0) + 1);
    return m;
  }, [notes]);

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteCategory.mutateAsync(deleting.id);
      setDeleting(null);
    } catch (error) {
      console.error(error);
      toast.error("Failed to delete category");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading categories…
      </div>
    );
  }

  if (!categories?.length) {
    return (
      <div className="rounded-lg border border-dashed border-border py-16 text-center">
        <p className="mb-4 text-muted-foreground">No categories yet — notes need one to be filed under.</p>
        <Button asChild>
          <Link href="/admin/categories/new">
            <Plus className="mr-2 size-4" />
            Create a category
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {categories.map((c) => {
          const Icon = categoryIcon(c.icon);
          const n = counts.get(c.id) ?? 0;
          return (
            <li key={c.id} className="group flex gap-3 rounded-lg border border-border p-4 transition-colors hover:bg-muted/30">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted text-foreground/80">
                <Icon className="size-5" />
              </span>
              <Link href={`/admin/categories/${c.id}`} className="min-w-0 flex-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className="flex items-baseline gap-2">
                  <span className="truncate font-medium">{c.name}</span>
                  <span className="truncate font-mono text-xs text-muted-foreground">{c.id}</span>
                </span>
                <span className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                  {c.description || "No description"}
                </span>
                <span className={cn("mt-2 block text-xs", n ? "text-foreground/70" : "text-muted-foreground")}>
                  {n} {n === 1 ? "note" : "notes"}
                </span>
              </Link>
              <div className="flex shrink-0 flex-col">
                <Link href={`/admin/categories/${c.id}`} aria-label={`Edit ${c.name}`} title="Edit" className={iconBtn}>
                  <Pencil className="size-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setDeleting(c)}
                  // The API refuses to delete a category notes still use.
                  disabled={n > 0}
                  aria-label={n ? `${c.name} can't be deleted while notes use it` : `Delete ${c.name}`}
                  title={n ? "Move its notes to another category to delete it" : "Delete"}
                  className={cn(iconBtn, "hover:bg-destructive/10 hover:text-destructive disabled:pointer-events-none disabled:opacity-30")}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={() => setDeleting(null)}
        title="Delete category"
        description={`Delete "${deleting?.name ?? ""}"? This can't be undone.`}
        onConfirm={confirmDelete}
        confirmText="Delete"
        variant="destructive"
      />
    </>
  );
}
