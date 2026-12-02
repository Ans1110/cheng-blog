"use client";

import { categoryIcon } from "@/components/admin/notes/categoryIcon";
import { useCategories } from "@/hooks/useCategories";
import { cn } from "@/lib/utils";
import { Note } from "@/types/note";
import { mdUpload } from "@/utils/mdUpload";
import { pdfFileName, pdfProxyUrl } from "@/utils/pdf";
import { createNoteSchema } from "@/utils/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import {
  ArrowLeft,
  Columns2,
  ExternalLink,
  Eye,
  FileText,
  FileUp,
  Loader2,
  Paperclip,
  PenLine,
  RefreshCw,
  Save,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";
import MarkdownRenderer from "../markdown/MarkDownRenderer";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { CreatedAtField, toLocalInput } from "./CreatedAtField";

const PDF_MAX_SIZE = 10 * 1024 * 1024;

type NoteFormData = z.input<typeof createNoteSchema>;
type View = "write" | "split" | "preview";

const VIEWS: { id: View; label: string; icon: typeof PenLine; wideOnly?: boolean }[] = [
  { id: "write", label: "Write", icon: PenLine },
  { id: "split", label: "Split", icon: Columns2, wideOnly: true },
  { id: "preview", label: "Preview", icon: Eye },
];

const toSlug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

interface NoteEditorProps {
  note?: Note;
  onSave: (data: NoteFormData & { createdAt?: string }) => Promise<void>;
  isLoading?: boolean;
}

/**
 * Note editor: a sticky bar with save state, a large title, the URL slug (kept in step with
 * the title for new notes), markdown with write / split / preview, and a settings column.
 * Cmd/Ctrl+S saves; leaving with unsaved changes asks first.
 */
export const NoteEditor = ({ note, onSave, isLoading = false }: NoteEditorProps) => {
  const isNew = !note;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [tags, setTags] = useState<string[]>(note?.tags || []);
  const [tagInput, setTagInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [view, setView] = useState<View>("write");
  // New notes follow the title until the slug is edited by hand.
  const [slugLocked, setSlugLocked] = useState(!isNew);
  const initialCreatedAt = toLocalInput(note?.createdAt);
  const [createdAt, setCreatedAt] = useState(initialCreatedAt);
  const { data: categories, isLoading: isCategoriesLoading } = useCategories();

  const form = useForm<NoteFormData>({
    resolver: zodResolver(createNoteSchema),
    defaultValues: {
      slug: note?.slug || "",
      title: note?.title || "",
      content: note?.content || "",
      category: note?.category || "",
      tags: note?.tags || [],
      pdfUrl: note?.pdfUrl ?? null,
    },
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = form;

  const content = watch("content");
  const slug = watch("slug");
  const selectedCategory = watch("category");
  const pdfUrl = watch("pdfUrl");

  const tagsChanged = tags.join("\u0000") !== (note?.tags || []).join("\u0000");
  const dirty = isDirty || tagsChanged || createdAt !== initialCreatedAt;
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;

  const setTagList = (next: string[]) => {
    setTags(next);
    setValue("tags", next);
  };

  const addTags = (raw: string) => {
    const fresh = raw
      .split(/[,\n]/)
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t && !tags.includes(t));
    if (fresh.length) setTagList([...tags, ...new Set(fresh)]);
    setTagInput("");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    mdUpload(
      e.target.files?.[0],
      (name, value) => setValue(name as keyof NoteFormData, value, { shouldDirty: true }),
      setTags,
      watch as (name: string) => string,
    );
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (pdfInputRef.current) pdfInputRef.current.value = "";
    if (!file) return;
    if (file.type !== "application/pdf") return toast.error("Choose a PDF file");
    if (file.size > PDF_MAX_SIZE) return toast.error("PDF must be under 10MB");

    setUploadingPdf(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.message || "Upload failed");
      setValue("pdfUrl", result.data.url, { shouldValidate: true, shouldDirty: true });
      toast.success("PDF attached");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploadingPdf(false);
    }
  };

  const onSubmit = async (data: NoteFormData) => {
    setIsSaving(true);
    try {
      await onSave({
        ...data,
        tags,
        // Only send a time the admin actually changed (inputs drop the seconds).
        ...(createdAt &&
          createdAt !== initialCreatedAt && {
            createdAt: new Date(createdAt).toISOString(),
          }),
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save note");
    } finally {
      setIsSaving(false);
    }
  };

  const onInvalid = () => toast.error("Fix the highlighted fields first");
  const save = handleSubmit(onSubmit, onInvalid);

  // Cmd/Ctrl+S saves from anywhere on the page.
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Ask before closing or reloading the tab with unsaved work.
  useEffect(() => {
    if (!dirty || isSaving) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, isSaving]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading…
      </div>
    );
  }

  const titleField = register("title", {
    onChange: (e) => {
      if (!slugLocked) setValue("slug", toSlug(e.target.value), { shouldDirty: true });
    },
  });

  return (
    <form onSubmit={save} className="space-y-6">
      {/* Sticky action bar */}
      <div className="sticky top-20 z-20 -mx-2 flex items-center gap-3 rounded-lg border border-border bg-background px-2 py-2 shadow-sm">
        <Link
          href="/admin/notes"
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Notes
        </Link>
        <span className="text-sm text-muted-foreground">/</span>
        <span className="text-sm font-medium">{isNew ? "New note" : "Edit note"}</span>

        <span className="ml-auto hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
          <span className={cn("size-1.5 rounded-full", dirty ? "bg-amber-400" : "bg-emerald-500")} />
          {dirty ? "Unsaved changes" : isNew ? "Not saved yet" : "All changes saved"}
        </span>
        {!isNew && (
          <Button asChild variant="ghost" size="sm" className="ml-auto sm:ml-0">
            <a href={`/notes/${note.slug}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="size-4" />
              <span className="hidden sm:inline">View</span>
            </a>
          </Button>
        )}
        <Button type="submit" size="sm" disabled={isSaving} className={cn(isNew && "ml-auto sm:ml-0")}>
          {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {isNew ? "Publish" : "Save"}
          <kbd className="ml-1 hidden rounded border border-current/30 px-1 font-sans text-[10px] opacity-70 md:inline">
            ⌘S
          </kbd>
        </Button>
      </div>

      {/* Title + slug */}
      <div className="space-y-2">
        <label htmlFor="note-title" className="sr-only">
          Title
        </label>
        <input
          id="note-title"
          {...titleField}
          placeholder="Untitled note"
          autoFocus={isNew}
          aria-invalid={!!errors.title}
          className="w-full bg-transparent text-3xl font-bold tracking-tight outline-none placeholder:text-muted-foreground/50 md:text-4xl"
        />
        {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}

        <div className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
          <label htmlFor="note-slug">/notes/</label>
          <input
            id="note-slug"
            {...register("slug", { onChange: () => setSlugLocked(true) })}
            placeholder="note-url"
            aria-invalid={!!errors.slug}
            size={Math.max(slug.length, 8)}
            className="rounded border border-transparent bg-transparent px-1 py-0.5 font-mono text-foreground/80 outline-none hover:border-border focus:border-ring"
          />
          <button
            type="button"
            onClick={() => {
              setValue("slug", toSlug(watch("title")), { shouldDirty: true, shouldValidate: true });
              if (isNew) setSlugLocked(false);
            }}
            title="Make the slug from the title"
            aria-label="Make the slug from the title"
            className="grid size-6 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <RefreshCw className="size-3.5" />
          </button>
          {errors.slug && <span className="w-full text-destructive">{errors.slug.message}</span>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        {/* Content */}
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Editor view" className="flex items-center rounded-lg border border-border p-0.5">
              {VIEWS.map((v) => {
                const Icon = v.icon;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setView(v.id)}
                    aria-pressed={view === v.id}
                    className={cn(
                      "items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors",
                      v.wideOnly ? "hidden xl:flex" : "flex",
                      view === v.id ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="size-3.5" />
                    {v.label}
                  </button>
                );
              })}
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">
              {words} {words === 1 ? "word" : "words"}
            </span>

            <input ref={fileInputRef} type="file" accept=".md,.markdown" hidden onChange={handleFileUpload} />
            <input ref={pdfInputRef} type="file" accept="application/pdf,.pdf" hidden onChange={handlePdfUpload} />
            <div className="ml-auto flex items-center gap-1">
              <Button type="button" variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()}>
                <FileUp className="size-4" />
                Import .md
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={uploadingPdf}
                onClick={() => pdfInputRef.current?.click()}
              >
                {uploadingPdf ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
                {pdfUrl ? "Replace PDF" : "Attach PDF"}
              </Button>
            </div>
          </div>

          {pdfUrl && (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
              <FileText className="size-4 shrink-0 text-muted-foreground" />
              <a
                href={pdfProxyUrl(pdfUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1 truncate hover:underline"
              >
                {pdfFileName(pdfUrl)}
              </a>
              <span className="hidden text-xs text-muted-foreground sm:inline">Text below is optional</span>
              <button
                type="button"
                aria-label="Remove PDF"
                onClick={() => setValue("pdfUrl", null, { shouldValidate: true, shouldDirty: true })}
                className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
          )}

          <div className={cn("grid gap-4", view === "split" && "xl:grid-cols-2")}>
            <div className={cn(view === "preview" && "hidden", view === "split" && "max-xl:block")}>
              <label htmlFor="note-content" className="sr-only">
                Content
              </label>
              <textarea
                id="note-content"
                {...register("content")}
                placeholder={pdfUrl ? "Add a few words about the PDF (optional)…" : "Write in Markdown…"}
                aria-invalid={!!errors.content}
                className="min-h-[60vh] w-full resize-y rounded-lg border border-border bg-transparent p-4 font-mono text-sm leading-relaxed outline-none focus:border-ring aria-invalid:border-destructive"
              />
              {errors.content && <p className="mt-1 text-sm text-destructive">{errors.content.message}</p>}
            </div>
            <div
              className={cn(
                "min-h-[60vh] overflow-auto rounded-lg border border-border p-5",
                view === "write" && "hidden",
                view === "split" && "hidden xl:block xl:max-h-[75vh]",
              )}
            >
              {content.trim() ? (
                <MarkdownRenderer content={content} />
              ) : (
                <p className="text-sm text-muted-foreground">Nothing to preview yet.</p>
              )}
            </div>
          </div>
        </div>

        {/* Settings */}
        <aside className="space-y-6 lg:sticky lg:top-40 lg:self-start">
          <div className="space-y-2">
            <Label>Category</Label>
            {isCategoriesLoading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : categories?.length ? (
              <div role="radiogroup" aria-label="Category" className="space-y-1">
                {categories.map((c) => {
                  const Icon = categoryIcon(c.icon);
                  const on = selectedCategory === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setValue("category", c.id, { shouldDirty: true, shouldValidate: true })}
                      title={c.description ?? undefined}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-md border px-2.5 py-2 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        on ? "border-primary bg-primary/10 text-foreground" : "border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="truncate">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No categories yet.{" "}
                <Link href="/admin/categories/new" className="underline">
                  Create one
                </Link>
              </p>
            )}
            {errors.category && <p className="text-sm text-destructive">{errors.category.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="note-tags">Tags</Label>
            <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-border px-2 py-1.5 focus-within:border-ring">
              {tags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded bg-muted py-0.5 pr-1 pl-2 text-xs">
                  {t}
                  <button
                    type="button"
                    onClick={() => setTagList(tags.filter((x) => x !== t))}
                    aria-label={`Remove tag ${t}`}
                    className="grid size-4 place-items-center rounded text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <input
                id="note-tags"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === ",") && tagInput.trim()) {
                    e.preventDefault();
                    addTags(tagInput);
                  } else if (e.key === "Backspace" && !tagInput && tags.length) {
                    setTagList(tags.slice(0, -1));
                  }
                }}
                onBlur={() => tagInput.trim() && addTags(tagInput)}
                placeholder={tags.length ? "" : "Add a tag, press Enter"}
                className="h-6 min-w-20 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
          </div>

          <CreatedAtField value={createdAt} onChange={setCreatedAt} isNew={isNew} />

          {!isNew && (
            <p className="text-xs text-muted-foreground">
              Last edited {format(new Date(note.updatedAt), "MMM d, yyyy · HH:mm")}
            </p>
          )}
        </aside>
      </div>
    </form>
  );
};
