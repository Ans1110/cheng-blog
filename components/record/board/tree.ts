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
 *
 * Then a short relaxation pushes apart any two stars whose `room` (their message
 * cluster plus label) overlaps, while a weak pull keeps each near its radial spot,
 * so the shape survives but nothing lands on top of anything else. Lines still only
 * join a star to its parent.
 */
export function layoutSky(
  roots: TreeNode[],
  withUnfiled: boolean,
  w: number,
  h: number,
  /** Space each star needs around it, by star key ("center" for the middle). */
  room: (key: string) => number,
): { center: { x: number; y: number }; stars: Star[] } {
  const phone = w < 640;
  const center = { x: w / 2, y: h / 2 };
  // Leave room for labels at the sides and top/bottom.
  const rx = Math.max(60, w / 2 - (phone ? 56 : 120));
  const ry = Math.max(60, h / 2 - 34);
  const rings = [0, 0.5, 0.78, 1];

  type Item = { node: TreeNode | null; weight: number };
  const items: Item[] = roots.map((n) => ({ node: n, weight: leaves(n) }));
  if (withUnfiled) items.push({ node: null, weight: 1 });
  const totalWeight = items.reduce((s, i) => s + i.weight, 0) || 1;

  type P = { key: string; node: TreeNode | null; x: number; y: number; hx: number; hy: number; r: number };
  const pts: P[] = [];
  const place = (node: TreeNode | null, depth: number, a0: number, a1: number) => {
    const seed = node?.id ?? 0;
    const span = a1 - a0;
    const angle = a0 + span / 2 + (rand(seed + 3) - 0.5) * span * 0.25;
    const r = rings[Math.min(depth, 3)] * (0.94 + rand(seed + 7) * 0.12);
    const x = center.x + Math.cos(angle) * rx * r;
    const y = center.y + Math.sin(angle) * ry * r;
    const key = node ? `c${node.id}` : "unfiled";
    pts.push({ key, node, x, y, hx: x, hy: y, r: room(key) });
    if (!node || node.children.length === 0) return;
    // Children share the parent's arc, but never fan wider than ~110° so branches stay legible.
    const kidsSpan = Math.min(span, (110 * Math.PI) / 180);
    const weight = node.children.reduce((s, k) => s + leaves(k), 0);
    let at = angle - kidsSpan / 2;
    for (const k of node.children) {
      const share = (leaves(k) / weight) * kidsSpan;
      place(k, depth + 1, at, at + share);
      at += share;
    }
  };

  let at = -Math.PI / 2 + (rand(roots.length) - 0.5) * 0.6;
  for (const item of items) {
    const share = (item.weight / totalWeight) * Math.PI * 2;
    place(item.node, 1, at, at + share);
    at += share;
  }

  // Relax: the centre stays put; everything else is pushed out of each other's room.
  const centerR = room("center");
  const mx = phone ? 34 : 60;
  const my = 30;
  for (let it = 0; it < 140; it++) {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      // From the centre
      {
        const dx = a.x - center.x;
        const dy = a.y - center.y;
        const d = Math.hypot(dx, dy) || 1;
        const need = a.r + centerR;
        if (d < need) {
          a.x += (dx / d) * (need - d);
          a.y += (dy / d) * (need - d);
        }
      }
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d === 0) {
          dx = rand(i + j) - 0.5;
          dy = rand(i * j + 1) - 0.5;
          d = Math.hypot(dx, dy) || 1;
        }
        const need = a.r + b.r;
        if (d >= need) continue;
        const push = (need - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
      // A weak pull home keeps the radial shape; then stay inside the sky.
      a.x += (a.hx - a.x) * 0.02;
      a.y += (a.hy - a.y) * 0.02;
      a.x = Math.min(w - mx, Math.max(mx, a.x));
      a.y = Math.min(h - my, Math.max(my, a.y));
    }
  }

  const byKey = new Map(pts.map((p) => [p.key, p]));
  const stars: Star[] = pts.map((p) => {
    const parent = p.node?.parentId != null ? (byKey.get(`c${p.node.parentId}`) ?? center) : center;
    return {
      key: p.key,
      node: p.node,
      x: p.x,
      y: p.y,
      angle: Math.atan2(p.y - center.y, p.x - center.x),
      parent: { x: parent.x, y: parent.y },
    };
  });
  return { center, stars };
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
