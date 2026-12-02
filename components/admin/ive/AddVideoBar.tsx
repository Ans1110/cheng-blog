"use client";

import { needsCollection, PlacementFields, toDateInput, VideoDateField } from "@/components/record/ive/PlacementFields";
import { formatDuration, platformLabel } from "@/components/record/ive/VideoCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateIveVideo, usePreviewIveVideo } from "@/hooks/useIve";
import type { IveVideoMeta } from "@/types/ive";
import { createIveVideoSchema, type IveSection } from "@/utils/validation";
import { ImagePlus, Link2, Loader2, Plus, X } from "lucide-react";
import Image from "@/components/ui/image";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { COVER_TYPES, uploadImage } from "./upload";

// Only links we can read are previewed while typing; anything else waits for Enter.
const VIDEO_LINK = /(youtube\.com|youtu\.be|bilibili\.com|b23\.tv)\//i;

/** Title + cover typed in by hand, for when the platform blocks the lookup. */
function ManualDetails({
  title,
  setTitle,
  thumbnailUrl,
  setThumbnailUrl,
  onCancel,
}: {
  title: string;
  setTitle: (t: string) => void;
  thumbnailUrl: string;
  setThumbnailUrl: (u: string) => void;
  onCancel: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (!file) return;
    setUploading(true);
    try {
      setThumbnailUrl(await uploadImage(file));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-dashed border-border p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">Enter the details yourself</p>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Try fetching again
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="relative aspect-video overflow-hidden rounded-md border border-border bg-muted/40 text-xs text-muted-foreground outline-none hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={thumbnailUrl ? "Replace cover" : "Upload cover"}
        >
          {thumbnailUrl ? (
            <Image src={thumbnailUrl} alt="" fill sizes="160px" className="object-cover" />
          ) : (
            <span className="flex h-full flex-col items-center justify-center gap-1">
              <ImagePlus className="size-4" />
              Upload cover
            </span>
          )}
          {uploading && (
            <span className="absolute inset-0 flex items-center justify-center bg-background/60">
              <Loader2 className="size-4 animate-spin" />
            </span>
          )}
        </button>
        <input ref={fileInputRef} type="file" accept={COVER_TYPES.join(",")} hidden onChange={handleFile} />
        <div className="space-y-2">
          <Label htmlFor="ive-manual-title">Title</Label>
          <Input
            id="ive-manual-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Video title"
            maxLength={255}
          />
          <p className="text-xs text-muted-foreground">
            Tip: a screenshot of the video works as the cover.
          </p>
        </div>
      </div>
    </div>
  );
}

function MetaPreview({ meta }: { meta: IveVideoMeta }) {
  const duration = formatDuration(meta.durationSec);
  return (
    <div className="flex gap-4">
      <div className="relative aspect-video w-44 shrink-0 overflow-hidden rounded-md bg-muted">
        <Image src={meta.thumbnailUrl} alt="" fill sizes="176px" className="object-cover" />
        {duration && (
          <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 font-mono text-[10px] text-white">
            {duration}
          </span>
        )}
      </div>
      <div className="min-w-0 space-y-1 pt-0.5">
        <p className="line-clamp-2 font-medium leading-snug">{meta.title}</p>
        <p className="text-sm text-muted-foreground">
          {platformLabel[meta.platform]}
          {meta.author && ` · ${meta.author}`}
          {meta.publishedAt && ` · ${new Date(meta.publishedAt).toLocaleDateString()}`}
        </p>
      </div>
    </div>
  );
}

/**
 * Paste a link and the video's details load by themselves; pick where it goes and press Enter.
 * Placement starts from the section currently being browsed.
 */
export function AddVideoBar({
  defaultSection,
  defaultPick,
  knownCollections,
}: {
  defaultSection: IveSection;
  defaultPick: boolean;
  knownCollections: Record<string, string[]>;
}) {
  const preview = usePreviewIveVideo();
  const createVideo = useCreateIveVideo();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [url, setUrl] = useState("");
  const [section, setSection] = useState<IveSection>(defaultSection);
  const [collection, setCollection] = useState("");
  const [pick, setPick] = useState(defaultPick);
  // Empty = use the date the platform reports.
  const [date, setDate] = useState("");
  // Shown after a lookup fails (e.g. Bilibili's 412): title and cover typed in.
  const [manual, setManual] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualThumb, setManualThumb] = useState("");

  const link = url.trim();
  const previewed = preview.data && preview.variables === link ? preview.data : null;
  const open = !!link && (preview.isPending || !!previewed || manual);
  const ready = !!previewed || (manual && !!manualTitle.trim() && !!manualThumb);

  const runPreview = (value: string) => {
    preview.mutate(value, {
      onSuccess: () => setManual(false),
      onError: (e) => {
        toast.error(e.message);
        setManual(true);
      },
    });
  };

  const onUrlChange = (value: string) => {
    const wasEmpty = !link;
    setUrl(value);
    clearTimeout(timer.current);
    // Fresh link: start placement from whatever is being browsed right now.
    if (wasEmpty) {
      setSection(defaultSection);
      setPick(defaultPick);
      setCollection("");
      setDate("");
    }
    if (VIDEO_LINK.test(value)) timer.current = setTimeout(() => runPreview(value.trim()), 350);
  };

  const reset = () => {
    clearTimeout(timer.current);
    setUrl("");
    preview.reset();
    setManual(false);
    setManualTitle("");
    setManualThumb("");
    setDate("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!link) return;
    if (!ready) {
      if (!preview.isPending && !manual) runPreview(link);
      return;
    }
    const parsed = createIveVideoSchema.safeParse({
      url: link,
      section,
      collection: needsCollection(section) ? collection : null,
      recommended: pick,
      publishedAt: date || undefined,
      ...(manual && { title: manualTitle.trim() || undefined, thumbnailUrl: manualThumb || undefined }),
    });
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message || "Invalid video");
    try {
      await createVideo.mutateAsync(parsed.data);
      toast.success("Added to the archive");
      reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to add video");
      if (!manual) setManual(true);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-border bg-card/40 shadow-sm">
      <label className="flex items-center gap-3 px-4">
        <Link2 className="size-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">Video link</span>
        <Input
          value={url}
          onChange={(e) => onUrlChange(e.target.value)}
          placeholder="Paste a YouTube or Bilibili link to add a video"
          maxLength={500}
          className="h-14 border-0 bg-transparent! px-0 text-base shadow-none focus-visible:ring-0"
        />
        {preview.isPending && <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />}
        {link && (
          <button
            type="button"
            onClick={reset}
            aria-label="Clear"
            className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
      </label>

      {open && (
        <div className="space-y-5 border-t border-border p-4">
          {manual ? (
            <ManualDetails
              title={manualTitle}
              setTitle={setManualTitle}
              thumbnailUrl={manualThumb}
              setThumbnailUrl={setManualThumb}
              onCancel={() => runPreview(link)}
            />
          ) : previewed ? (
            <MetaPreview meta={previewed} />
          ) : (
            <div className="flex gap-4">
              <div className="aspect-video w-44 animate-pulse rounded-md bg-muted" />
              <div className="flex-1 space-y-2 pt-1">
                <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
              </div>
            </div>
          )}

          <PlacementFields
            idPrefix="ive-new"
            section={section}
            setSection={setSection}
            collection={collection}
            setCollection={setCollection}
            recommended={pick}
            setRecommended={setPick}
            knownCollections={knownCollections}
          />

          <VideoDateField
            idPrefix="ive-new"
            value={date}
            onChange={setDate}
            fallbackHint={
              previewed?.publishedAt
                ? `Empty uses the video's date (${toDateInput(previewed.publishedAt)}).`
                : "Empty uses today, the day it's added."
            }
          />

          <div className="flex items-center justify-end gap-2">
            <span className="mr-auto hidden text-xs text-muted-foreground sm:inline">
              Press Enter to add
            </span>
            <Button type="button" variant="ghost" onClick={reset}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ready || createVideo.isPending}>
              {createVideo.isPending ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <Plus className="mr-2 size-4" />
              )}
              Add to archive
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
