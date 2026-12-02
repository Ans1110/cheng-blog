"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import useAdminAuth from "@/hooks/useAdminAuth";
import { useDeleteIveVideo, useUpdateIveVideo } from "@/hooks/useIve";
import { cn } from "@/lib/utils";
import type { IveVideo } from "@/types/ive";
import type { IveSection } from "@/utils/validation";
import { Loader2, Pencil, Plus, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { collectionsBySection, needsCollection, PlacementFields, toDateInput, VideoDateField } from "./PlacementFields";

type AdminApi = {
  edit: (v: IveVideo) => void;
  remove: (v: IveVideo) => void;
  togglePick: (v: IveVideo) => void;
  /** Id of the video whose pick is being saved. */
  pendingPick: number | null;
};

// Null for visitors: every admin control renders nothing without it.
const AdminContext = createContext<AdminApi | null>(null);

/**
 * Lets a logged-in admin edit the archive in place. Visitors get the page unchanged:
 * the auth check fails quietly and no controls render.
 */
export function IveAdminProvider({ videos, children }: { videos: IveVideo[]; children: ReactNode }) {
  const { isAuthenticated } = useAdminAuth(false);
  const updateVideo = useUpdateIveVideo();
  const deleteVideo = useDeleteIveVideo();

  const [editing, setEditing] = useState<IveVideo | null>(null);
  const [section, setSection] = useState<IveSection>("mv");
  const [collection, setCollection] = useState("");
  const [pick, setPick] = useState(false);
  const [date, setDate] = useState("");
  const [deleting, setDeleting] = useState<IveVideo | null>(null);

  const known = useMemo(() => collectionsBySection(videos), [videos]);

  const api = useMemo<AdminApi>(
    () => ({
      edit: (v) => {
        setEditing(v);
        setSection(v.section);
        setCollection(v.collection ?? "");
        setPick(v.recommended);
        setDate(toDateInput(v.publishedAt));
      },
      remove: setDeleting,
      togglePick: (v) =>
        updateVideo.mutate(
          { id: v.id, data: { recommended: !v.recommended } },
          {
            onSuccess: () => toast.success(v.recommended ? "Removed from My Picks" : "Added to My Picks"),
            onError: (e) => toast.error(e.message),
          },
        ),
      pendingPick: updateVideo.isPending && updateVideo.variables?.data.recommended !== undefined
        ? updateVideo.variables.id
        : null,
    }),
    [updateVideo],
  );

  if (!isAuthenticated) return <>{children}</>;

  const save = async () => {
    if (!editing) return;
    // Only send the date when it changed, so an untouched one keeps its exact time.
    const dateChanged = date !== toDateInput(editing.publishedAt);
    try {
      await updateVideo.mutateAsync({
        id: editing.id,
        data: {
          section,
          collection: needsCollection(section) ? collection : null,
          recommended: pick,
          ...(dateChanged && { publishedAt: date || null }),
        },
      });
      setEditing(null);
      toast.success("Video updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update video");
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteVideo.mutateAsync(deleting.id);
      setDeleting(null);
      toast.success("Video deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete video");
    }
  };

  return (
    <AdminContext.Provider value={api}>
      {children}

      <AdminBar />

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit video</DialogTitle>
            <DialogDescription className="line-clamp-2">{editing?.title}</DialogDescription>
          </DialogHeader>
          <PlacementFields
            idPrefix="ive-inline"
            section={section}
            setSection={setSection}
            collection={collection}
            setCollection={setCollection}
            recommended={pick}
            setRecommended={setPick}
            knownCollections={known}
          />
          <VideoDateField
            idPrefix="ive-inline"
            value={date}
            onChange={setDate}
            videoUrl={editing?.url}
            fallbackHint={`No date — it sits at the day it was added (${editing ? toDateInput(editing.createdAt) : ""}).`}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={updateVideo.isPending}>
              {updateVideo.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={() => setDeleting(null)}
        title="Delete video"
        description={`Remove "${deleting?.title ?? ""}" from the archive? This can't be undone.`}
        onConfirm={confirmDelete}
        confirmText="Delete"
        variant="destructive"
      />
    </AdminContext.Provider>
  );
}

/** Pinned pill for the admin: what's editable here, and the way to the full admin page. */
function AdminBar() {
  return (
    <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-foreground/15 bg-background/90 py-1 pr-1 pl-4 text-sm shadow-lg">
      <span className="eyebrow mr-2">Admin</span>
      <Link
        href="/admin/ive"
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-colors hover:bg-foreground/10"
      >
        <Plus className="size-3.5" /> Add video · Cover
      </Link>
    </div>
  );
}

/**
 * Star / edit / delete for one video, for the admin only. Sits beside the card's link
 * (never inside it), so put it in a `relative` wrapper.
 */
export function VideoAdminControls({ video, className }: { video: IveVideo; className?: string }) {
  const admin = useContext(AdminContext);
  if (!admin) return null;
  const btn =
    "grid size-7 place-items-center rounded-full text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white outline-none";
  return (
    <div
      className={cn(
        "absolute top-2 right-2 z-10 flex items-center gap-0.5 rounded-full bg-black/65 p-0.5",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => admin.togglePick(video)}
        disabled={admin.pendingPick === video.id}
        aria-pressed={video.recommended}
        aria-label={video.recommended ? "Remove from My Picks" : "Add to My Picks"}
        title={video.recommended ? "Remove from My Picks" : "Add to My Picks"}
        className={btn}
      >
        {admin.pendingPick === video.id ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <Star className={cn("size-3.5", video.recommended && "fill-[#ffd76a] text-[#ffd76a]")} />
        )}
      </button>
      <button type="button" onClick={() => admin.edit(video)} aria-label="Edit video" title="Edit" className={btn}>
        <Pencil className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => admin.remove(video)}
        aria-label="Delete video"
        title="Delete"
        className={cn(btn, "hover:bg-red-500/70")}
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}
