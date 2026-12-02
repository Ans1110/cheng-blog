"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  useCreateBoardCollection,
  useDeleteBoardCollection,
  useUpdateBoardCollection,
  type BoardFilter,
} from "@/hooks/useBoard";
import { cn } from "@/lib/utils";
import type { BoardCollection } from "@/types/board";
import { BOARD_MAX_DEPTH } from "@/utils/validation";
import {
  Check,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { pathTo, type TreeNode } from "./tree";

const chip =
  "inline-flex items-center gap-1.5 rounded-full border border-foreground/15 px-3 py-1 text-xs transition-colors hover:border-[var(--dream-lilac)] hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[var(--dream-lilac)]";

/**
 * Admin bar under the constellation for whatever star is selected: the trail back to
 * "All messages", its name and count, its sub-collections, and add / rename / delete,
 * plus writing a new message into it.
 */
export function CollectionPanel({
  list,
  nodes,
  selected,
  total,
  unfiled,
  onSelect,
  onCompose,
}: {
  list: BoardCollection[];
  /** Flattened tree, for looking up children and totals. */
  nodes: TreeNode[];
  selected: BoardFilter;
  total: number;
  unfiled: number;
  onSelect: (f: BoardFilter) => void;
  onCompose: () => void;
}) {
  const node =
    typeof selected === "number"
      ? nodes.find((n) => n.id === selected)
      : undefined;
  const trail = node ? pathTo(list, node.id) : [];
  const children = node
    ? node.children
    : selected === "all"
      ? nodes.filter((n) => n.depth === 1)
      : [];
  const title =
    node?.name ?? (selected === "unfiled" ? "Unfiled" : "All messages");
  const count = node?.total ?? (selected === "unfiled" ? unfiled : total);

  return (
    <section aria-label={title} className="mx-auto max-w-3xl text-center">
      {/* Trail */}
      <nav
        aria-label="Collection path"
        className="flex flex-wrap items-center justify-center gap-1 font-mono text-[10px] tracking-[0.2em] uppercase text-muted-foreground"
      >
        <button
          type="button"
          onClick={() => onSelect("all")}
          className="hover:text-foreground"
        >
          All
        </button>
        {trail.slice(0, -1).map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1">
            <ChevronRight className="size-3" />
            <button
              type="button"
              onClick={() => onSelect(c.id)}
              className="hover:text-foreground"
            >
              {c.name}
            </button>
          </span>
        ))}
        {selected !== "all" && <ChevronRight className="size-3" />}
      </nav>

      <TitleRow
        key={String(selected)}
        node={node}
        title={title}
        count={count}
        onSelect={onSelect}
      />

      <ul className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {children.map((k) => (
          <li key={k.id}>
            <button
              type="button"
              onClick={() => onSelect(k.id)}
              className={chip}
            >
              <span aria-hidden className="text-[var(--glow)]">
                ✦
              </span>
              {k.name}
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                {k.total}
              </span>
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={onCompose}
            className={cn(chip, "border-[var(--dream-lilac)] text-foreground")}
          >
            <Plus className="size-3.5" />
            Message
          </button>
        </li>
        {selected !== "unfiled" && (!node || node.depth < BOARD_MAX_DEPTH) && (
          <li>
            <AddCollection
              parentId={node?.id ?? null}
              onCreated={onSelect}
              sub={!!node}
            />
          </li>
        )}
      </ul>
    </section>
  );
}

function TitleRow({
  node,
  title,
  count,
  onSelect,
}: {
  node: TreeNode | undefined;
  title: string;
  count: number;
  onSelect: (f: BoardFilter) => void;
}) {
  const update = useUpdateBoardCollection();
  const remove = useDeleteBoardCollection();
  const [draft, setDraft] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const rename = (e: React.FormEvent) => {
    e.preventDefault();
    const name = draft?.trim();
    if (!node || !name || name === node.name) return setDraft(null);
    update.mutate(
      { id: node.id, data: { name } },
      {
        onSuccess: () => setDraft(null),
        onError: (err) => toast.error(err.message),
      },
    );
  };

  const confirmDelete = async () => {
    if (!node) return;
    try {
      await remove.mutateAsync(node.id);
      setConfirming(false);
      onSelect(node.parentId ?? "all");
      toast.success(`Removed "${node.name}"`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't delete the collection",
      );
    }
  };

  if (draft !== null) {
    return (
      <form
        onSubmit={rename}
        className="mx-auto mt-3 flex max-w-sm items-center gap-2"
      >
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setDraft(null)}
          maxLength={60}
          aria-label="Collection name"
          className="h-10 min-w-0 flex-1 rounded-full border border-foreground/20 bg-transparent px-4 text-center font-display text-xl italic outline-none focus:border-[var(--dream-lilac)]"
        />
        <IconButton label="Save name" disabled={update.isPending} type="submit">
          {update.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Check className="size-4" />
          )}
        </IconButton>
        <IconButton label="Cancel" onClick={() => setDraft(null)}>
          <X className="size-4" />
        </IconButton>
      </form>
    );
  }

  return (
    <div className="mt-2 flex items-center justify-center gap-3">
      <h2 className="font-display text-4xl italic leading-tight md:text-5xl">
        {title}
      </h2>
      <span className="font-mono text-xs tabular-nums text-muted-foreground">
        {count}
      </span>
      {node && (
        <span className="flex items-center">
          <IconButton
            label="Rename collection"
            onClick={() => setDraft(node.name)}
          >
            <Pencil className="size-3.5" />
          </IconButton>
          <IconButton
            label="Delete collection"
            onClick={() => setConfirming(true)}
            danger
          >
            <Trash2 className="size-3.5" />
          </IconButton>
        </span>
      )}
      {node && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="Delete collection"
          description={`Delete "${node.name}"? Its messages${node.children.length ? " and sub-collections" : ""} move up one level; nothing is lost.`}
          onConfirm={confirmDelete}
          confirmText="Delete"
          variant="destructive"
        />
      )}
    </div>
  );
}

function AddCollection({
  parentId,
  sub,
  onCreated,
}: {
  parentId: number | null;
  sub: boolean;
  onCreated: (id: number) => void;
}) {
  const create = useCreateBoardCollection();
  const [draft, setDraft] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = draft?.trim();
    if (!name) return setDraft(null);
    create.mutate(
      { name, parentId },
      {
        onSuccess: (c) => {
          setDraft(null);
          toast.success(`Added "${c.name}"`);
          onCreated(c.id);
        },
        onError: (err) => toast.error(err.message),
      },
    );
  };

  if (draft === null) {
    return (
      <button
        type="button"
        onClick={() => setDraft("")}
        className={cn(chip, "border-dashed text-muted-foreground")}
      >
        <Plus className="size-3.5" />
        {sub ? "Sub-collection" : "Collection"}
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="flex items-center gap-1">
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setDraft(null)}
        maxLength={60}
        placeholder={sub ? "Sub-collection name" : "Collection name"}
        aria-label={sub ? "New sub-collection name" : "New collection name"}
        className="h-8 w-44 rounded-full border border-[var(--dream-lilac)] bg-transparent px-3 text-xs outline-none"
      />
      <IconButton label="Add" type="submit" disabled={create.isPending}>
        {create.isPending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Check className="size-4" />
        )}
      </IconButton>
      <IconButton label="Cancel" onClick={() => setDraft(null)}>
        <X className="size-4" />
      </IconButton>
    </form>
  );
}

function IconButton({
  label,
  children,
  danger,
  type = "button",
  ...rest
}: {
  label: string;
  children: React.ReactNode;
  danger?: boolean;
  type?: "button" | "submit";
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-[var(--dream-lilac)] disabled:opacity-50",
        danger && "hover:bg-destructive/10 hover:text-destructive",
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/** Native <select> of every collection, indented by depth. */
export function CollectionSelect({
  nodes,
  value,
  onChange,
  disabled,
  id,
  className,
}: {
  nodes: TreeNode[];
  value: number | null;
  onChange: (id: number | null) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
}) {
  return (
    <select
      id={id}
      value={value ?? ""}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      className={cn(
        "h-9 max-w-full rounded-full border border-foreground/15 bg-background/60 px-3 text-sm outline-none focus:border-[var(--dream-lilac)] disabled:opacity-60",
        className,
      )}
    >
      <option value="">Unfiled</option>
      {nodes.map((n) => (
        <option key={n.id} value={n.id}>
          {"  ".repeat(n.depth - 1)}
          {n.depth > 1 ? "└ " : ""}
          {n.name}
        </option>
      ))}
    </select>
  );
}
