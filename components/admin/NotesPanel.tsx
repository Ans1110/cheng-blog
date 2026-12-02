"use client";

import { categoryIcon } from "@/components/admin/notes/categoryIcon";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useCategories } from "@/hooks/useCategories";
import { useDeleteNote, useNotes } from "@/hooks/useNotes";
import { cn } from "@/lib/utils";
import type { Note } from "@/types/note";
import { format, formatDistanceToNowStrict } from "date-fns";
import { ExternalLink, FileText, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type Sort = "updated" | "created" | "title";

const SORTS: { id: Sort; label: string }[] = [
  { id: "updated", label: "Last edited" },
  { id: "created", label: "Upload time" },
  { id: "title", label: "Title A–Z" },
];

const iconBtn =
  "grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Notes list, shown as the "Notes" tab of admin Notes: filter by category, search, sort. */
export function NotesPanel() {
  const router = useRouter();
  const { data: notes, isLoading } = useNotes();
  const { data: categories } = useCategories();
  const deleteNote = useDeleteNote();

  const [category, setCategory] = useState<string | "all">("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("updated");
  const [deleting, setDeleting] = useState<Note | null>(null);

  const all = useMemo(() => notes ?? [], [notes]);
  const byId = useMemo(() => new Map((categories ?? []).map((c) => [c.id, c])), [categories]);

  const rail = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of all) counts.set(n.category, (counts.get(n.category) ?? 0) + 1);
    return [
      { id: "all", label: "All notes", icon: FileText, n: all.length },
      ...(categories ?? []).map((c) => ({ id: c.id, label: c.name, icon: categoryIcon(c.icon), n: counts.get(c.id) ?? 0 })),
    ];
  }, [all, categories]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = all.filter(
      (n) =>
        (category === "all" || n.category === category) &&
        (!q || n.title.toLowerCase().includes(q) || n.slug.includes(q) || n.tags.some((t) => t.includes(q))),
    );
    const time = (d: Date) => new Date(d).getTime();
    return list.sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title)
        : sort === "created"
          ? time(b.createdAt) - time(a.createdAt)
          : time(b.updatedAt) - time(a.updatedAt),
    );
  }, [all, category, query, sort]);

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteNote.mutateAsync(deleting.id);
      setDeleting(null);
      toast.success("Note deleted");
    } catch (error) {
      console.error(error);
      toast.error("Failed to delete note");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading notes…
      </div>
    );
  }

  if (all.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border py-16 text-center">
        <p className="mb-4 text-muted-foreground">No notes yet.</p>
        <Button asChild>
          <Link href="/admin/notes/new">
            <Plus className="mr-2 size-4" />
            Write the first note
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      {/* Category rail: chips on small screens, a list beside the notes on large ones */}
      <nav aria-label="Filter by category" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:sticky lg:top-24 lg:flex-col lg:self-start">
        {rail.map((r, i) => {
          const Icon = r.icon;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setCategory(r.id)}
              aria-pressed={category === r.id}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                category === r.id ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                i === 0 && "lg:mb-2",
              )}
            >
              <Icon className="size-3.5" />
              {r.label}
              <span className="ml-auto pl-2 text-xs tabular-nums text-muted-foreground">{r.n}</span>
            </button>
          );
        })}
      </nav>

      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <label className="flex h-10 min-w-0 flex-1 basis-full items-center gap-2 rounded-lg border border-border px-3 focus-within:ring-2 focus-within:ring-ring sm:basis-auto">
            <Search className="size-4 text-muted-foreground" />
            <span className="sr-only">Search notes</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, slug or tag"
              className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            )}
          </label>
          <div role="group" aria-label="Sort" className="flex h-10 items-center rounded-lg border border-border p-1">
            {SORTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSort(s.id)}
                aria-pressed={sort === s.id}
                className={cn(
                  "h-full rounded-md px-2.5 text-xs transition-colors",
                  sort === s.id ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {shown.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border py-14 text-center text-sm text-muted-foreground">
            {query ? `Nothing matches "${query}".` : "No notes in this category yet."}
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
            {shown.map((n) => {
              const cat = byId.get(n.category);
              const Icon = categoryIcon(cat?.icon);
              const when = sort === "created" ? n.createdAt : n.updatedAt;
              return (
                <li key={n.id} className="group flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/40">
                  <Link
                    href={`/admin/notes/${n.slug}`}
                    className="min-w-0 flex-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium">{n.title}</span>
                      {n.pdfUrl && (
                        <span className="shrink-0 rounded border border-border px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          PDF
                        </span>
                      )}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {category === "all" && (
                        <span className="inline-flex items-center gap-1 text-foreground/75">
                          <Icon className="size-3" />
                          {cat?.name ?? n.category}
                        </span>
                      )}
                      <span title={format(new Date(when), "PPpp")}>
                        {sort === "created" ? "Uploaded " : "Edited "}
                        {formatDistanceToNowStrict(new Date(when), { addSuffix: true })}
                      </span>
                      {n.tags.slice(0, 3).map((t) => (
                        <span key={t} className="text-muted-foreground/80">
                          #{t}
                        </span>
                      ))}
                      {n.tags.length > 3 && <span>+{n.tags.length - 3}</span>}
                    </span>
                  </Link>
                  <div className="flex shrink-0 items-center">
                    <a
                      href={`/notes/${n.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="View on site"
                      title="View on site"
                      className={cn(iconBtn, "hidden sm:grid")}
                    >
                      <ExternalLink className="size-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => router.push(`/admin/notes/${n.slug}`)}
                      aria-label="Edit note"
                      title="Edit"
                      className={iconBtn}
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(n)}
                      aria-label="Delete note"
                      title="Delete"
                      className={cn(iconBtn, "hover:bg-destructive/10 hover:text-destructive")}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={() => setDeleting(null)}
        title="Delete note"
        description={`Delete "${deleting?.title ?? ""}"? This can't be undone.`}
        onConfirm={confirmDelete}
        confirmText="Delete"
        variant="destructive"
      />
    </div>
  );
}
