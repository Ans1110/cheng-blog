"use client";

import { Button } from "@/components/ui/button";
import { useIveCover, useUpdateIveCover } from "@/hooks/useIve";
import { cn } from "@/lib/utils";
import { ImagePlus, Loader2, RotateCcw, Trash2 } from "lucide-react";
import Image from "@/components/ui/image";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { COVER_TYPES, uploadImage } from "./upload";

type Point = { x: number; y: number };
const clamp = (n: number) => Math.min(100, Math.max(0, n));

/**
 * Cover image that can be dragged to choose which part shows (CSS object-position).
 * Dragging moves the image under a fixed frame, like repositioning a profile banner.
 */
function DraggableCover({
  src,
  position,
  onChange,
}: {
  src: string;
  position: Point;
  onChange: (p: Point) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const drag = useRef<{ px: number; py: number; start: Point } | null>(null);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, start: position };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const frame = frameRef.current;
    if (!drag.current || !frame || !natural) return;
    const { width: cw, height: ch } = frame.getBoundingClientRect();
    // object-fit: cover scales the image until both sides fill the frame.
    const scale = Math.max(cw / natural.w, ch / natural.h);
    const overflowX = natural.w * scale - cw;
    const overflowY = natural.h * scale - ch;
    const { px, py, start } = drag.current;
    onChange({
      x: overflowX > 0 ? clamp(start.x - ((e.clientX - px) / overflowX) * 100) : start.x,
      y: overflowY > 0 ? clamp(start.y - ((e.clientY - py) / overflowY) * 100) : start.y,
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2;
    const moves: Record<string, Point> = {
      ArrowLeft: { x: position.x + step, y: position.y },
      ArrowRight: { x: position.x - step, y: position.y },
      ArrowUp: { x: position.x, y: position.y + step },
      ArrowDown: { x: position.x, y: position.y - step },
    };
    const next = moves[e.key];
    if (!next) return;
    e.preventDefault();
    onChange({ x: clamp(next.x), y: clamp(next.y) });
  };

  return (
    <div
      ref={frameRef}
      role="application"
      tabIndex={0}
      aria-roledescription="draggable image"
      aria-label={`Cover position: ${Math.round(position.x)}% across, ${Math.round(position.y)}% down. Drag, or use the arrow keys.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={onKeyDown}
      className="absolute inset-0 cursor-grab touch-none select-none outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Image
        src={src}
        alt="Archive cover"
        fill
        sizes="896px"
        draggable={false}
        onLoad={(e) =>
          setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
        }
        className="pointer-events-none object-cover"
        style={{ objectPosition: `${position.x}% ${position.y}%` }}
      />
    </div>
  );
}

/** Hints of what the public cover lays over the image, so the focal point can be chosen around them. */
function CoverGuides({ size }: { size: "lg" | "sm" }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 text-white">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.35),transparent_35%,transparent_60%,rgba(0,0,0,0.45))]" />
      <span
        className={cn(
          "absolute left-[4%] top-[9%] font-display leading-none opacity-80",
          size === "lg" ? "text-7xl" : "text-2xl",
        )}
      >
        IVE
      </span>
      <span
        className={cn(
          "absolute right-[4%] bottom-[8%] rounded-full border border-dashed border-white/70",
          size === "lg" ? "size-20" : "size-7",
        )}
      />
    </div>
  );
}

/** The public page crops the cover differently per screen; show each crop at once. */
const CROPS = [
  { label: "Phone", aspect: "aspect-[4/5]", width: "w-24" },
  { label: "Tablet", aspect: "aspect-[16/10]", width: "w-40" },
] as const;

/** Cover image for the public archive: upload, drag to choose the focal point, see every crop. */
export function CoverEditor() {
  const { data, isLoading } = useIveCover();
  const updateCover = useUpdateIveCover();
  const [uploading, setUploading] = useState(false);
  // Unsaved position while dragging; null means "show what's saved".
  const [draft, setDraft] = useState<Point | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverUrl = data?.coverUrl;
  const saved = data?.position ?? { x: 50, y: 50 };
  const position = draft ?? saved;
  const dirty = draft !== null && (draft.x !== saved.x || draft.y !== saved.y);
  const busy = uploading || updateCover.isPending;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (!file) return;
    setUploading(true);
    try {
      await updateCover.mutateAsync({ coverUrl: await uploadImage(file) });
      setDraft(null);
      toast.success("Cover updated — drag it to choose what shows");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const save = () =>
    updateCover.mutate(
      { position },
      {
        onSuccess: () => {
          setDraft(null);
          toast.success("Cover position saved");
        },
        onError: (e) => toast.error(e.message),
      },
    );

  const remove = () =>
    updateCover.mutate(
      { coverUrl: null },
      {
        onSuccess: () => {
          setDraft(null);
          toast.success("Cover removed");
        },
        onError: (e) => toast.error(e.message),
      },
    );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
        <figure className="space-y-1.5">
          <figcaption className="text-xs text-muted-foreground">Desktop · drag to reposition</figcaption>
          <div className="relative aspect-[2/1] overflow-hidden rounded-lg border border-border bg-muted/40">
            {coverUrl ? (
              <>
                <DraggableCover src={coverUrl} position={position} onChange={setDraft} />
                <CoverGuides size="lg" />
              </>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy}
                className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ImagePlus className="size-6" />
                {isLoading ? "Loading…" : "Upload a cover — until then a gradient is shown"}
              </button>
            )}
            {busy && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                <Loader2 className="size-5 animate-spin" />
              </div>
            )}
          </div>
        </figure>

        {coverUrl && (
          <div className="flex items-end gap-3 lg:flex-col lg:items-start">
            {CROPS.map((c) => (
              <figure key={c.label} className="space-y-1.5">
                <figcaption className="text-xs text-muted-foreground">{c.label}</figcaption>
                <div className={cn("relative overflow-hidden rounded-md border border-border bg-muted/40", c.aspect, c.width)}>
                  <Image
                    src={coverUrl}
                    alt=""
                    fill
                    sizes="160px"
                    className="object-cover"
                    style={{ objectPosition: `${position.x}% ${position.y}%` }}
                  />
                  <CoverGuides size="sm" />
                </div>
              </figure>
            ))}
          </div>
        )}
      </div>

      <input ref={fileInputRef} type="file" accept={COVER_TYPES.join(",")} hidden onChange={handleFile} />
      <div className="flex flex-wrap items-center gap-2">
        {dirty && (
          <>
            <Button type="button" onClick={save} disabled={busy}>
              Save position
            </Button>
            <Button type="button" variant="ghost" onClick={() => setDraft(null)} disabled={busy}>
              <RotateCcw className="mr-2 size-4" />
              Undo
            </Button>
            <span className="mx-1 h-5 w-px bg-border" />
          </>
        )}
        <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={busy}>
          <ImagePlus className="mr-2 size-4" />
          {coverUrl ? "Replace image" : "Upload image"}
        </Button>
        {coverUrl && !dirty && (
          <Button
            type="button"
            variant="ghost"
            onClick={remove}
            disabled={busy}
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="mr-2 size-4" />
            Remove
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Drag the image (or use the arrow keys, Shift for bigger steps). The masthead and day-count sticker
        sit roughly where the guides are. JPEG, PNG, WebP or GIF, up to 5MB.
      </p>
    </div>
  );
}
