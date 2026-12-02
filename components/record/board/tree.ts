import type { BoardCollection } from "@/types/board";

export type TreeNode = BoardCollection & {
  depth: number;
  children: TreeNode[];
  /** Messages in this collection and everything below it. */
  total: number;
};

/** Nest the flat list. Orphans (parent missing) are treated as top level. */
export function buildTree(list: BoardCollection[]): TreeNode[] {
  const nodes = new Map<number, TreeNode>(list.map((c) => [c.id, { ...c, depth: 1, children: [], total: c.count }]));
  const roots: TreeNode[] = [];
  for (const n of nodes.values()) {
    const parent = n.parentId === null ? undefined : nodes.get(n.parentId);
    if (parent) parent.children.push(n);
    else roots.push(n);
  }
  const walk = (n: TreeNode, depth: number): number => {
    n.depth = depth;
    n.total = n.count + n.children.reduce((sum, k) => sum + walk(k, depth + 1), 0);
    return n.total;
  };
  roots.forEach((r) => walk(r, 1));
  return roots;
}

/** Ancestors of `id`, top level first, ending with `id` itself. Empty when not found. */
export function pathTo(list: BoardCollection[], id: number): BoardCollection[] {
  const byId = new Map(list.map((c) => [c.id, c]));
  const path: BoardCollection[] = [];
  for (let cur = byId.get(id); cur && path.length <= list.length; cur = cur.parentId === null ? undefined : byId.get(cur.parentId)) {
    path.unshift(cur);
  }
  return path;
}

/** Depth-first list for <select>s, each with its depth for indenting. */
export function flatten(roots: TreeNode[]): TreeNode[] {
  const out: TreeNode[] = [];
  const walk = (n: TreeNode) => {
    out.push(n);
    n.children.forEach(walk);
  };
  roots.forEach(walk);
  return out;
}

/** Number of leaves under a node (itself if it has none): how much arc it gets on the map. */
function leaves(n: TreeNode): number {
  return n.children.length ? n.children.reduce((s, k) => s + leaves(k), 0) : 1;
}

/** Cheap deterministic pseudo-random so each star keeps its spot between renders. */
const rand = (seed: number) => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export type Star = {
  key: string;
  node: TreeNode | null; // null = the "unfiled" star
  x: number;
  y: number;
  /** Direction from the centre, for placing the label outward. */
  angle: number;
  parent: { x: number; y: number };
};

/**
 * Radial mind-map layout on an ellipse: each top-level collection gets an arc of the
 * sky in proportion to how many leaves it has, and its sub-collections fan out inside
 * that arc on the next ring. A little seeded jitter keeps it from looking like a dial.
 */
export function layoutSky(
  roots: TreeNode[],
  withUnfiled: boolean,
  w: number,
  h: number,
): { center: { x: number; y: number }; stars: Star[] } {
  const center = { x: w / 2, y: h / 2 };
  // Leave room for labels at the sides and top/bottom.
  const rx = Math.max(60, w / 2 - (w < 640 ? 40 : 120));
  const ry = Math.max(60, h / 2 - 34);
  const rings = [0, 0.46, 0.76, 1];

  type Item = { node: TreeNode | null; weight: number };
  const items: Item[] = roots.map((n) => ({ node: n, weight: leaves(n) }));
  if (withUnfiled) items.push({ node: null, weight: 1 });
  const totalWeight = items.reduce((s, i) => s + i.weight, 0) || 1;

  const stars: Star[] = [];
  const place = (node: TreeNode | null, depth: number, a0: number, a1: number, parent: { x: number; y: number }) => {
    const seed = node?.id ?? 0;
    const span = a1 - a0;
    const angle = a0 + span / 2 + (rand(seed + 3) - 0.5) * span * 0.25;
    const r = rings[Math.min(depth, 3)] * (0.94 + rand(seed + 7) * 0.12);
    const pos = { x: center.x + Math.cos(angle) * rx * r, y: center.y + Math.sin(angle) * ry * r };
    stars.push({ key: node ? `c${node.id}` : "unfiled", node, ...pos, angle, parent });
    if (!node || node.children.length === 0) return;
    // Children share the parent's arc, but never fan wider than ~110° so branches stay legible.
    const kidsSpan = Math.min(span, (110 * Math.PI) / 180);
    const start = angle - kidsSpan / 2;
    const weight = node.children.reduce((s, k) => s + leaves(k), 0);
    let at = start;
    for (const k of node.children) {
      const share = (leaves(k) / weight) * kidsSpan;
      place(k, depth + 1, at, at + share, pos);
      at += share;
    }
  };

  const offset = -Math.PI / 2 + (rand(roots.length) - 0.5) * 0.6;
  let at = offset;
  for (const item of items) {
    const share = (item.weight / totalWeight) * Math.PI * 2;
    place(item.node, 1, at, at + share, center);
    at += share;
  }
  return { center, stars };
}

/**
 * Phone layout: the same constellation hung vertically. "All messages" at the top,
 * one star per row in tree order. Top-level stars zig-zag down the middle, each joined
 * to the one above it (the spine); a branch steps out across the screen from there.
 */
export function layoutColumn(
  roots: TreeNode[],
  withUnfiled: boolean,
  w: number,
  /** Messages around each star (by star key), so rows leave room for them. */
  sizes: Map<string, number>,
): { center: { x: number; y: number }; stars: Star[]; height: number } {
  const row = 54;
  let prevR = 0;
  const pad = 36;
  const center = { x: w / 2, y: 30 };
  const stars: Star[] = [];
  let y = center.y + 16; // room for the centre's label
  let spine = center;

  const place = (node: TreeNode | null, parent: { x: number; y: number }, depth: number, dir: number) => {
    const r = clusterRadius(sizes.get(node ? `c${node.id}` : "unfiled") ?? 0, PHONE_SPREAD);
    y += Math.max(row, prevR + r + 18);
    prevR = r;
    const seed = node?.id ?? 0;
    const x =
      depth === 1
        ? w / 2 - dir * w * (0.1 + rand(seed + 5) * 0.08)
        : Math.min(w - pad, Math.max(pad, parent.x + dir * w * (0.19 + rand(seed + 9) * 0.05)));
    // angle 0 puts the label on the right, π on the left: keep it towards the open side.
    const angle = x < w * 0.55 ? 0 : Math.PI;
    const pos = { x, y };
    stars.push({ key: node ? `c${node.id}` : "unfiled", node, ...pos, angle, parent });
    node?.children.forEach((k) => place(k, pos, depth + 1, dir));
    return pos;
  };

  const tops: (TreeNode | null)[] = [...roots, ...(withUnfiled ? [null] : [])];
  tops.forEach((n, i) => {
    // Alternate sides; the branch then grows towards the other side.
    spine = place(n, spine, 1, i % 2 ? -1 : 1);
  });
  return { center, stars, height: y + prevR + 40 };
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const ringAt = (i: number, spread = 1) => (20 + 6 * Math.sqrt(i)) * spread;

/** Phones space message stars wider so each one is a comfortable tap target. */
export const PHONE_SPREAD = 1.3;

/** How far a star's cluster of n message stars reaches. */
export const clusterRadius = (n: number, spread = 1) => (n > 0 ? ringAt(n - 1, spread) + 4 : 0);

/**
 * Offsets for n message stars around a collection star: a sunflower spiral that
 * skips the directions given in `avoid` (its label and the line to its parent).
 */
export function cluster(n: number, avoid: number[], seed: number, spread = 1): { dx: number; dy: number }[] {
  const out: { dx: number; dy: number }[] = [];
  const start = rand(seed + 11) * Math.PI * 2;
  for (let k = 0; out.length < n && k < n * 6 + 12; k++) {
    const a = start + k * GOLDEN;
    const blocked = avoid.some((b) => {
      const d = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      return d < 0.55;
    });
    if (blocked) continue;
    const r = ringAt(out.length, spread);
    out.push({ dx: Math.cos(a) * r, dy: Math.sin(a) * r });
  }
  // If the gaps ran out, put the rest anywhere on the spiral.
  for (let k = out.length; k < n; k++) {
    const a = start + k * GOLDEN;
    out.push({ dx: Math.cos(a) * ringAt(k, spread), dy: Math.sin(a) * ringAt(k, spread) });
  }
  return out;
}
