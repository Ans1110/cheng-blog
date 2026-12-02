import { db, schema } from "@/db";
import {
  BOARD_MAX_DEPTH,
  createBoardCollectionSchema,
  createBoardMessageSchema,
  moveBoardMessageSchema,
  updateBoardCollectionSchema,
} from "@/utils/validation";
import { and, count, desc, eq, inArray, isNull, lt, type SQL } from "drizzle-orm";
import { Hono, type Context } from "hono";
import { authMiddleware } from "./middleware/auth";
import { mutationRateLimiter } from "./middleware/rateLimiter";

const board = new Hono();

const PAGE_SIZE = 30;
const MAX_LIMIT = 500;
const { boardMessages: messages, boardCollections: collections } = schema;

type Row = { id: number; parentId: number | null };

const allCollections = () =>
  db.select({ id: collections.id, parentId: collections.parentId }).from(collections);

/** `id` plus every collection below it. */
function subtree(rows: Row[], id: number): number[] {
  const ids = [id];
  for (let i = 0; i < ids.length; i++) {
    for (const r of rows) if (r.parentId === ids[i]) ids.push(r.id);
  }
  return ids;
}

/** 1 for a top-level collection, 2 for its child, and so on. */
function depthOf(rows: Row[], id: number | null): number {
  let d = 0;
  for (let cur = id; cur !== null && d <= rows.length; d++) {
    cur = rows.find((r) => r.id === cur)?.parentId ?? null;
  }
  return d;
}

/** Levels below `id`, counting `id` itself as 1. */
function heightOf(rows: Row[], id: number): number {
  const kids = rows.filter((r) => r.parentId === id);
  return 1 + Math.max(0, ...kids.map((k) => heightOf(rows, k.id)));
}

const fail = (c: Context, error: string, status: 400 | 404 = 400) => c.json({ success: false, error }, status);

// ── Collections ─────────────────────────────────────────────────────────────

// GET /board/collections - every collection (flat, the client builds the tree) with direct counts
board.get("/collections", async (c) => {
  try {
    const [rows, counts] = await Promise.all([
      db.select().from(collections).orderBy(collections.createdAt, collections.id),
      db
        .select({ id: messages.collectionId, n: count() })
        .from(messages)
        .groupBy(messages.collectionId),
    ]);
    const byId = new Map(counts.map((r) => [r.id, r.n]));
    return c.json(
      {
        success: true,
        data: {
          collections: rows.map((r) => ({ id: r.id, name: r.name, parentId: r.parentId, count: byId.get(r.id) ?? 0 })),
          unfiled: byId.get(null) ?? 0,
        },
      },
      200,
    );
  } catch (error) {
    console.error("Error fetching board collections:", error);
    return c.json({ success: false, error: "Error fetching collections" }, 500);
  }
});

// POST /board/collections - admin: new collection, optionally under a parent
board.post("/collections", authMiddleware, mutationRateLimiter, async (c) => {
  const parsed = createBoardCollectionSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ success: false, error: parsed.error.issues[0]?.message || "Invalid collection" }, 400);
  }
  const { name, parentId = null } = parsed.data;
  try {
    if (parentId !== null) {
      const rows = await allCollections();
      if (!rows.some((r) => r.id === parentId)) return fail(c, "Parent collection not found", 404);
      if (depthOf(rows, parentId) >= BOARD_MAX_DEPTH) {
        return fail(c, `Collections nest at most ${BOARD_MAX_DEPTH} levels deep`);
      }
    }
    const [inserted] = await db.insert(collections).values({ name, parentId }).$returningId();
    return c.json({ success: true, data: { id: inserted.id, name, parentId, count: 0 } }, 201);
  } catch (error) {
    console.error("Error creating board collection:", error);
    return c.json({ success: false, error: "Error creating collection" }, 500);
  }
});

// PUT /board/collections/:id - admin: rename and/or move under another parent
board.put("/collections/:id", authMiddleware, mutationRateLimiter, async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) return fail(c, "Invalid id");
  const parsed = updateBoardCollectionSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ success: false, error: parsed.error.issues[0]?.message || "Invalid collection" }, 400);
  }
  const { name, parentId } = parsed.data;
  try {
    const rows = await allCollections();
    if (!rows.some((r) => r.id === id)) return fail(c, "Collection not found", 404);
    if (parentId !== undefined && parentId !== null) {
      if (!rows.some((r) => r.id === parentId)) return fail(c, "Parent collection not found", 404);
      if (subtree(rows, id).includes(parentId)) {
        return fail(c, "A collection can't move inside itself");
      }
      if (depthOf(rows, parentId) + heightOf(rows, id) > BOARD_MAX_DEPTH) {
        return fail(c, `Collections nest at most ${BOARD_MAX_DEPTH} levels deep`);
      }
    }
    const patch: { name?: string; parentId?: number | null } = {};
    if (name !== undefined) patch.name = name;
    if (parentId !== undefined) patch.parentId = parentId;
    if (Object.keys(patch).length > 0) await db.update(collections).set(patch).where(eq(collections.id, id));
    return c.json({ success: true, data: id }, 200);
  } catch (error) {
    console.error("Error updating board collection:", error);
    return c.json({ success: false, error: "Error updating collection" }, 500);
  }
});

// DELETE /board/collections/:id - admin: its messages and sub-collections move up to its parent
board.delete("/collections/:id", authMiddleware, mutationRateLimiter, async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) return fail(c, "Invalid id");
  try {
    const [row] = await db.select().from(collections).where(eq(collections.id, id)).limit(1);
    if (!row) return fail(c, "Collection not found", 404);
    await db.transaction(async (tx) => {
      await tx.update(messages).set({ collectionId: row.parentId }).where(eq(messages.collectionId, id));
      await tx.update(collections).set({ parentId: row.parentId }).where(eq(collections.parentId, id));
      await tx.delete(collections).where(eq(collections.id, id));
    });
    return c.json({ success: true, data: id }, 200);
  } catch (error) {
    console.error("Error deleting board collection:", error);
    return c.json({ success: false, error: "Error deleting collection" }, 500);
  }
});

// ── Messages ────────────────────────────────────────────────────────────────

// GET /board?before=<id>&collection=<id|unfiled>&limit=<n> - newest first, 30 at a time by default
// (cursor = last id seen; limit up to 500 for the constellation, which draws every message).
// A collection includes everything filed in its sub-collections.
board.get("/", async (c) => {
  const before = Number(c.req.query("before"));
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number(c.req.query("limit")) || PAGE_SIZE));
  const collection = c.req.query("collection");
  try {
    const where: SQL[] = [];
    if (Number.isInteger(before) && before > 0) where.push(lt(messages.id, before));
    if (collection === "unfiled") {
      where.push(isNull(messages.collectionId));
    } else if (collection) {
      const id = Number(collection);
      if (!Number.isInteger(id) || id <= 0) return fail(c, "Invalid collection");
      where.push(inArray(messages.collectionId, subtree(await allCollections(), id)));
    }
    const rows = await db
      .select()
      .from(messages)
      .where(where.length ? and(...where) : undefined)
      .orderBy(desc(messages.id))
      .limit(limit + 1);
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    return c.json(
      {
        success: true,
        data: { items, nextCursor: hasMore ? items[items.length - 1].id : null },
      },
      200,
    );
  } catch (error) {
    console.error("Error fetching board messages:", error);
    return c.json({ success: false, error: "Error fetching messages" }, 500);
  }
});

// POST /board - admin only: add a message bubble
board.post("/", authMiddleware, mutationRateLimiter, async (c) => {
  try {
    const parsed = createBoardMessageSchema.safeParse(await c.req.json());
    if (!parsed.success) {
      return c.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid message" },
        400,
      );
    }
    const { content, imageUrl, collectionId = null } = parsed.data;
    if (collectionId !== null) {
      const [found] = await db.select({ id: collections.id }).from(collections).where(eq(collections.id, collectionId)).limit(1);
      if (!found) return fail(c, "Collection not found", 404);
    }
    const [inserted] = await db
      .insert(messages)
      .values({ content, imageUrl: imageUrl ?? null, collectionId })
      .$returningId();
    const [row] = await db.select().from(messages).where(eq(messages.id, inserted.id)).limit(1);
    return c.json({ success: true, data: row }, 201);
  } catch (error) {
    console.error("Error creating board message:", error);
    return c.json({ success: false, error: "Error posting message" }, 500);
  }
});

// PATCH /board/:id - admin only: file a message into a collection (or unfile it)
board.patch("/:id", authMiddleware, mutationRateLimiter, async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) return fail(c, "Invalid id");
  const parsed = moveBoardMessageSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return fail(c, parsed.error.issues[0]?.message || "Invalid collection");
  const { collectionId } = parsed.data;
  try {
    if (collectionId !== null) {
      const [found] = await db.select({ id: collections.id }).from(collections).where(eq(collections.id, collectionId)).limit(1);
      if (!found) return fail(c, "Collection not found", 404);
    }
    await db.update(messages).set({ collectionId }).where(eq(messages.id, id));
    return c.json({ success: true, data: { id, collectionId } }, 200);
  } catch (error) {
    console.error("Error moving board message:", error);
    return c.json({ success: false, error: "Error moving message" }, 500);
  }
});

// DELETE /board/:id - admin only
board.delete("/:id", authMiddleware, mutationRateLimiter, async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ success: false, error: "Invalid id" }, 400);
  }
  try {
    await db.delete(messages).where(eq(messages.id, id));
    return c.json({ success: true, data: id }, 200);
  } catch (error) {
    console.error("Error deleting board message:", error);
    return c.json({ success: false, error: "Error deleting message" }, 500);
  }
});

export default board;
