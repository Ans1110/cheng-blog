"use client";

import { collectionName, groupCollections, type IveCollection } from "@/components/record/ive/ArchiveSection";
import { needsCollection, PlacementFields, toDateInput, VideoDateField } from "@/components/record/ive/PlacementFields";
import { platformLabel, videoDate } from "@/components/record/ive/VideoCard";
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
import { Input } from "@/components/ui/input";
import {
  useDeleteIveVideo,
  useIveCollectionOrder,
  useRenameIveCollection,
  useReorderIveCollections,
  useUpdateIveVideo,
} from "@/hooks/useIve";
import { cn } from "@/lib/utils";
import { iveSectionLabel, type IveVideo } from "@/types/ive";
import type { IveSection } from "@/utils/validation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ExternalLink,
  GripVertical,
  ImageIcon,
  Loader2,
  Pencil,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { Reorder, useDragControls } from "framer-motion";
import Image from "@/components/ui/image";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export type LibraryFilter = IveSection | "all" | "picks";

const iconBtn =
  "grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Every archived video. Filter by section (or My Picks), search, and manage each one;
 * a grouped section lists its collections, each of which can be renamed.
 */
export function VideoLibrary({
  videos,
  filter,
  knownCollections,
}: {
  videos: IveVideo[];
  filter: LibraryFilter;
  knownCollections: Record<string, string[]>;
}) {
  const updateVideo = useUpdateIveVideo();
  const deleteVideo = useDeleteIveVideo();
  const { data: savedOrder } = useIveCollectionOrder();
  const [query, setQuery] = useState("");
  const [arranging, setArranging] = useState(false);

  const [editing, setEditing] = useState<IveVideo | null>(null);
  const [section, setSection] = useState<IveSection>("mv");
  const [collection, setCollection] = useState("");
  const [pick, setPick] = useState(false);
  const [date, setDate] = useState("");
  const [deleting, setDeleting] = useState<IveVideo | null>(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return videos.filter(
      (v) =>
        (filter === "all" || (filter === "picks" ? v.recommended : v.section === filter)) &&
        (!q || [v.title, v.author, v.collection].some((s) => s?.toLowerCase().includes(q))),
    );
  }, [videos, filter, query]);

  const grouped = filter !== "all" && filter !== "picks" && needsCollection(filter);

  const order = grouped ? savedOrder?.[filter as IveSection] : undefined;
  // The whole section's collections, so a search never changes covers or the arrange list.
  const sectionGroups = useMemo(
    () => (grouped ? groupCollections(videos.filter((v) => v.section === filter), order) : []),
    [grouped, videos, filter, order],
  );
  const covers = useMemo(() => new Map(sectionGroups.map((g) => [g.name, g.cover])), [sectionGroups]);

  const setCover = (v: IveVideo) =>
    updateVideo.mutate(
      { id: v.id, data: { collectionCover: true } },
      {
        onSuccess: () => toast.success(`Cover of "${collectionName(v)}" updated`),
        onError: (e) => toast.error(e.message),
      },
    );

  const openEdit = (v: IveVideo) => {
    setEditing(v);
    setSection(v.section);
    setCollection(v.collection ?? "");
    setPick(v.recommended);
    setDate(toDateInput(v.publishedAt));
  };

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

  const togglePick = (v: IveVideo) =>
    updateVideo.mutate(
      { id: v.id, data: { recommended: !v.recommended } },
      { onError: (e) => toast.error(e.message) },
    );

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

  const pendingPick =
    updateVideo.isPending && editing === null && updateVideo.variables?.data.recommended !== undefined
      ? updateVideo.variables.id
      : undefined;
  const pendingCover =
    updateVideo.isPending && updateVideo.variables?.data.collectionCover ? updateVideo.variables.id : undefined;

  const row = (v: IveVideo) => (
    <VideoRow
      key={v.id}
      video={v}
      showSection={!grouped && filter !== v.section}
      showCollection={!grouped}
      pickPending={pendingPick === v.id}
      onPick={() => togglePick(v)}
      cover={
        grouped
          ? {
              isCover: covers.get(collectionName(v))?.id === v.id,
              pending: pendingCover === v.id,
              onSet: () => setCover(v),
            }
          : undefined
      }
      onEdit={() => openEdit(v)}
      onDelete={() => setDeleting(v)}
    />
  );

  return (
    <div className="space-y-4">
      <label className="flex h-10 items-center gap-2 rounded-lg border border-border px-3 focus-within:ring-2 focus-within:ring-ring">
        <Search className="size-4 text-muted-foreground" />
        <span className="sr-only">Search videos</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search title, uploader or collection"
          className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        )}
      </label>

      {grouped && sectionGroups.length > 1 && (
        arranging ? (
          <CollectionOrder
            key={filter}
            section={filter as IveSection}
            groups={sectionGroups}
            onDone={() => setArranging(false)}
          />
        ) : (
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => setArranging(true)}>
              <ArrowUpDown className="size-3.5" /> Arrange collections
            </Button>
          </div>
        )
      )}

      {shown.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border py-14 text-center text-sm text-muted-foreground">
          {query
            ? `Nothing matches "${query}".`
            : filter === "picks"
              ? "No picks yet — star a video to feature it."
              : "Nothing in this section yet. Paste a link above to add one."}
        </p>
      ) : grouped ? (
        <div className="space-y-6">
          {groupCollections(shown, order).map((g) => (
            <section key={g.name} className="overflow-hidden rounded-lg border border-border">
              <CollectionHeader
                section={filter as IveSection}
                name={g.name}
                count={g.videos.length}
                cover={covers.get(g.name)}
              />
              <ul className="divide-y divide-border">{g.videos.map(row)}</ul>
            </section>
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">{shown.map(row)}</ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit video</DialogTitle>
            <DialogDescription className="line-clamp-2">{editing?.title}</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="relative aspect-video w-48 overflow-hidden rounded-md bg-muted">
              <Image src={editing.thumbnailUrl} alt="" fill sizes="192px" className="object-cover" />
            </div>
          )}
          <PlacementFields
            idPrefix="ive-edit"
            section={section}
            setSection={setSection}
            collection={collection}
            setCollection={setCollection}
            recommended={pick}
            setRecommended={setPick}
            knownCollections={knownCollections}
          />
          <VideoDateField
            idPrefix="ive-edit"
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
    </div>
  );
}

function VideoRow({
  video: v,
  showSection,
  showCollection,
  pickPending,
  onPick,
  cover,
  onEdit,
  onDelete,
}: {
  video: IveVideo;
  showSection: boolean;
  showCollection: boolean;
  pickPending: boolean;
  onPick: () => void;
  /** Only inside a collection: whether this is its cover, and how to make it so. */
  cover?: { isCover: boolean; pending: boolean; onSet: () => void };
  onEdit: () => void;
  onDelete: () => void;
}) {
  const date = videoDate(v).toLocaleDateString();
  return (
    <li className="group flex items-center gap-3 p-2.5 transition-colors hover:bg-muted/40 sm:gap-4">
      <button
        type="button"
        onClick={onEdit}
        className="flex min-w-0 flex-1 items-center gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md sm:gap-4"
      >
        <span className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-muted sm:w-28">
          <Image src={v.thumbnailUrl} alt="" fill sizes="112px" className="object-cover" />
          {cover?.isCover && (
            <span className="absolute top-1 left-1 rounded bg-black/70 px-1.5 py-px text-[10px] font-medium text-white">
              Cover
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-1 text-sm font-medium">{v.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {showSection && (
              <span className="rounded border border-border px-1.5 py-px text-[11px] text-foreground/80">
                {iveSectionLabel[v.section]}
              </span>
            )}
            {showCollection && v.collection && <span className="text-foreground/70">{collectionName(v)}</span>}
            <span>
              {platformLabel[v.platform]}
              {v.author && ` · ${v.author}`} · {date}
              {!v.publishedAt && " (added)"}
            </span>
          </span>
        </span>
      </button>

      <div className="flex shrink-0 items-center">
        {cover && (
          <button
            type="button"
            onClick={cover.onSet}
            disabled={cover.isCover || cover.pending}
            aria-pressed={cover.isCover}
            aria-label={cover.isCover ? "Collection cover" : "Use as collection cover"}
            title={cover.isCover ? "Collection cover" : "Use as collection cover"}
            className={cn(iconBtn, cover.isCover && "text-[var(--dream-lilac)] disabled:opacity-100")}
          >
            {cover.pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ImageIcon className="size-4" />
            )}
          </button>
        )}
        <button
          type="button"
          onClick={onPick}
          disabled={pickPending}
          aria-pressed={v.recommended}
          aria-label={v.recommended ? "Remove from My Picks" : "Add to My Picks"}
          title={v.recommended ? "Remove from My Picks" : "Add to My Picks"}
          className={iconBtn}
        >
          {pickPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Star className={cn("size-4", v.recommended && "fill-amber-400 text-amber-400")} />
          )}
        </button>
        <a href={v.url} target="_blank" rel="noopener noreferrer" aria-label="Open video" title="Open video" className={cn(iconBtn, "hidden sm:grid")}>
          <ExternalLink className="size-4" />
        </a>
        <button type="button" onClick={onEdit} aria-label="Edit video" title="Edit" className={iconBtn}>
          <Pencil className="size-4" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label="Delete video"
          title="Delete"
          className={cn(iconBtn, "hover:bg-destructive/10 hover:text-destructive")}
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </li>
  );
}

/** Collection name with an inline rename; renaming onto an existing name merges the two. */
function CollectionHeader({
  section,
  name,
  count,
  cover,
}: {
  section: IveSection;
  name: string;
  count: number;
  cover?: IveVideo;
}) {
  const rename = useRenameIveCollection();
  const [draft, setDraft] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const to = draft?.trim();
    if (!to || to === name) return setDraft(null);
    rename.mutate(
      { section, from: name, to },
      {
        onSuccess: () => {
          setDraft(null);
          toast.success(`Renamed to "${to}"`);
        },
        onError: (err) => toast.error(err.message),
      },
    );
  };

  return (
    <header className="flex items-center gap-3 border-b border-border bg-muted/30 px-3 py-2">
      {cover && (
        <span className="relative aspect-[4/3] w-10 shrink-0 overflow-hidden rounded-sm bg-muted" title="Collection cover">
          <Image src={cover.thumbnailUrl} alt="" fill sizes="40px" className="object-cover" />
        </span>
      )}
      {draft === null ? (
        <>
          <h3 className="font-medium">{name}</h3>
          <span className="text-xs text-muted-foreground">
            {count} {count === 1 ? "video" : "videos"}
          </span>
          <Button variant="ghost" size="sm" className="ml-auto h-7 text-xs" onClick={() => setDraft(name)}>
            <Pencil className="mr-1.5 size-3" />
            Rename
          </Button>
        </>
      ) : (
        <form onSubmit={submit} className="flex flex-1 items-center gap-2">
          <Input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setDraft(null)}
            maxLength={100}
            aria-label="Collection name"
            className="h-8"
          />
          <Button type="submit" size="sm" className="h-8" disabled={rename.isPending}>
            {rename.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
            <span className="sr-only">Save name</span>
          </Button>
          <Button type="button" variant="ghost" size="sm" className="h-8" onClick={() => setDraft(null)}>
            <X className="size-3.5" />
            <span className="sr-only">Cancel</span>
          </Button>
        </form>
      )}
    </header>
  );
}

/**
 * Drag collections (or nudge them with the arrows) into the order the archive shows them,
 * then save. Nothing is sent until Save, so rearranging is free to try.
 */
function CollectionOrder({
  section,
  groups,
  onDone,
}: {
  section: IveSection;
  groups: IveCollection[];
  onDone: () => void;
}) {
  const reorder = useReorderIveCollections();
  const [names, setNames] = useState(() => groups.map((g) => g.name));
  const byName = useMemo(() => new Map(groups.map((g) => [g.name, g])), [groups]);
  // Collections added or renamed while arranging: drop the gone, append the new.
  const items = [
    ...names.filter((n) => byName.has(n)),
    ...groups.map((g) => g.name).filter((n) => !names.includes(n)),
  ];
  const changed = items.some((n, i) => n !== groups[i]?.name);

  const move = (i: number, by: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setNames(next);
  };

  const save = () =>
    reorder.mutate(
      { section, names: items },
      {
        onSuccess: () => {
          toast.success("Collection order saved");
          onDone();
        },
        onError: (e) => toast.error(e.message),
      },
    );

  return (
    <section className="rounded-lg border border-border bg-card/40 p-3" aria-label="Arrange collections">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm font-medium">
          Arrange collections
          <span className="ml-2 font-normal text-muted-foreground">Drag, or use the arrows. Top shows first.</span>
        </p>
        <Button variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button size="sm" onClick={save} disabled={!changed || reorder.isPending}>
          {reorder.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
          Save order
        </Button>
      </div>
      <Reorder.Group axis="y" values={items} onReorder={setNames} className="space-y-1.5">
        {items.map((name, i) => (
          <OrderRow
            key={name}
            group={byName.get(name)!}
            index={i}
            last={i === items.length - 1}
            onMove={(by) => move(i, by)}
          />
        ))}
      </Reorder.Group>
    </section>
  );
}

function OrderRow({
  group,
  index,
  last,
  onMove,
}: {
  group: IveCollection;
  index: number;
  last: boolean;
  onMove: (by: -1 | 1) => void;
}) {
  // Only the handle starts a drag, so the arrow buttons and scrolling on phones still work.
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={group.name}
      dragListener={false}
      dragControls={controls}
      className="flex items-center gap-2 rounded-md border border-border bg-background p-1.5 pr-1"
    >
      <button
        type="button"
        onPointerDown={(e) => controls.start(e)}
        aria-label={`Drag ${group.name}`}
        className="grid size-8 shrink-0 cursor-grab touch-none place-items-center rounded text-muted-foreground hover:bg-muted active:cursor-grabbing"
      >
        <GripVertical className="size-4" />
      </button>
      <span className="w-5 shrink-0 text-right font-mono text-xs tabular-nums text-muted-foreground">{index + 1}</span>
      <span className="relative aspect-[4/3] w-10 shrink-0 overflow-hidden rounded-sm bg-muted">
        <Image src={group.cover.thumbnailUrl} alt="" fill sizes="40px" className="object-cover" />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm">{group.name}</span>
      <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
        {group.videos.length} {group.videos.length === 1 ? "video" : "videos"}
      </span>
      <button
        type="button"
        onClick={() => onMove(-1)}
        disabled={index === 0}
        aria-label={`Move ${group.name} up`}
        className={cn(iconBtn, "disabled:opacity-30")}
      >
        <ArrowUp className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => onMove(1)}
        disabled={last}
        aria-label={`Move ${group.name} down`}
        className={cn(iconBtn, "disabled:opacity-30")}
      >
        <ArrowDown className="size-4" />
      </button>
    </Reorder.Item>
  );
}
