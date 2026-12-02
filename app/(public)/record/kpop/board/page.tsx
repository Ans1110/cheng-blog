"use client";

import { PageHeader } from "@/components/dream/PageParts";
import { CollectionPanel, CollectionSelect } from "@/components/record/board/CollectionPanel";
import { Constellation } from "@/components/record/board/Constellation";
import { MessageForm } from "@/components/record/board/MessageForm";
import { buildTree, flatten } from "@/components/record/board/tree";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import Image from "@/components/ui/image";
import useAdminAuth from "@/hooks/useAdminAuth";
import {
  useAllBoardMessages,
  useBoardCollections,
  useDeleteBoardMessage,
  useMoveBoardMessage,
  type BoardFilter,
} from "@/hooks/useBoard";
import type { BoardMessage } from "@/types/board";
import { format } from "date-fns";
import { Loader2, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

/**
 * The board is one constellation: collections are named stars, every message is a
 * small star around its collection, and clicking a message star opens it.
 */
export default function MessageBoardPage() {
  // The session cookie is httpOnly, so ask the server; never redirects visitors.
  const { isAuthenticated: isAdmin } = useAdminAuth(false);
  const [picked, setPicked] = useState<BoardFilter>("all");

  const { data: sky, isLoading: skyLoading, error: skyError } = useBoardCollections();
  const { data: messages, isLoading: msgLoading, error: msgError } = useAllBoardMessages();
  const list = useMemo(() => sky?.collections ?? [], [sky]);
  const roots = useMemo(() => buildTree(list), [list]);
  const nodes = useMemo(() => flatten(roots), [roots]);
  const all = useMemo(() => messages ?? [], [messages]);

  // A collection that was just deleted (or never existed) falls back to everything.
  const selected: BoardFilter =
    typeof picked === "number" && sky && !list.some((c) => c.id === picked) ? "all" : picked;

  const deleteMessage = useDeleteBoardMessage();
  const moveMessage = useMoveBoardMessage();
  const [composing, setComposing] = useState(false);
  const [open, setOpen] = useState<BoardMessage | null>(null);

  const loading = skyLoading || msgLoading;
  const error = skyError ?? msgError;

  const handleDelete = async (id: number) => {
    try {
      await deleteMessage.mutateAsync(id);
      setOpen(null);
      toast.success("Message removed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    }
  };

  const handleMove = (m: BoardMessage, collectionId: number | null) =>
    moveMessage.mutate(
      { id: m.id, collectionId },
      {
        onSuccess: () => {
          setOpen({ ...m, collectionId });
          toast.success("Moved");
        },
        onError: (e) => toast.error(e.message),
      },
    );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24">
      <PageHeader title="Message Board" meta="My Fan Life Journal" size="sm" />

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading...
        </div>
      ) : error ? (
        <p className="py-20 text-center text-muted-foreground">{error.message}</p>
      ) : all.length === 0 && roots.length === 0 && !isAdmin ? (
        <p className="py-16 text-center text-muted-foreground">No messages yet.</p>
      ) : (
        <>
          <Constellation
            roots={roots}
            nodes={nodes}
            messages={all}
            selected={selected}
            onSelect={setPicked}
            onOpenMessage={setOpen}
          />
          {isAdmin && (
            <div className="mt-10">
              <CollectionPanel
                list={list}
                nodes={nodes}
                selected={selected}
                total={all.length}
                unfiled={sky?.unfiled ?? 0}
                onSelect={setPicked}
                onCompose={() => setComposing(true)}
              />
            </div>
          )}

          <p className="mt-12 text-center font-mono text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
            Each small star is a message · tap one to read it
          </p>
        </>
      )}

      {/* Read a message */}
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="glass rounded-3xl sm:max-w-lg overflow-hidden">
          {open && (
            <>
              <div
                aria-hidden
                className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full blur-3xl opacity-30 bg-[var(--dream-lilac)]"
              />
              <DialogTitle className="sr-only">Message</DialogTitle>
              {open.imageUrl && (
                <div className="relative -mx-2 mt-2 aspect-[4/3] overflow-hidden rounded-2xl bg-black/30">
                  <Image
                    src={open.imageUrl}
                    alt="Photo attached to the message"
                    fill
                    sizes="(min-width: 640px) 28rem, 100vw"
                    className="object-contain"
                  />
                </div>
              )}
              <DialogDescription asChild>
                <p className="relative min-w-0 whitespace-pre-wrap wrap-anywhere text-base leading-relaxed text-foreground">
                  {open.content || (open.imageUrl ? "" : " ")}
                </p>
              </DialogDescription>
              <div className="relative flex flex-wrap items-center justify-between gap-2">
                <time className="text-xs text-muted-foreground" dateTime={open.createdAt}>
                  {format(new Date(open.createdAt), "MMM d, yyyy · HH:mm")}
                </time>
                {isAdmin && (
                  <div className="flex items-center gap-1">
                    {nodes.length > 0 && (
                      <CollectionSelect
                        nodes={nodes}
                        value={open.collectionId}
                        onChange={(id) => handleMove(open, id)}
                        disabled={moveMessage.isPending}
                        className="h-8 text-xs"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(open.id)}
                      disabled={deleteMessage.isPending}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="size-3.5" /> Delete
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Compose (admin only) */}
      {isAdmin && (
        <Dialog open={composing} onOpenChange={setComposing}>
          <DialogContent className="glass rounded-3xl sm:max-w-lg overflow-hidden">
            <DialogTitle className="font-display italic text-2xl">New message</DialogTitle>
            <DialogDescription className="sr-only">Write a new message</DialogDescription>
            <MessageForm
              nodes={nodes}
              collectionId={typeof selected === "number" ? selected : null}
              onPosted={() => setComposing(false)}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
