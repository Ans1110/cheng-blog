"use client";

import type { BoardFilter } from "@/hooks/useBoard";
import { cn } from "@/lib/utils";
import type { BoardMessage } from "@/types/board";
import { format } from "date-fns";
import { motion, useReducedMotion } from "framer-motion";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { cluster, clusterRadius, layoutSky, PHONE_SPREAD, type TreeNode } from "./tree";

/** Star size grows gently with how many messages sit under it. */
const starSize = (total: number) => 7 + Math.min(9, Math.sqrt(total) * 2);

type Side = "right" | "left" | "above" | "below";
const SIDE_ANGLE: Record<Side, number> = { right: 0, left: Math.PI, above: -Math.PI / 2, below: Math.PI / 2 };

/** Labels sit on the outer side of a star: right of it on the right half, left on the left. */
function labelSide(angle: number): Side {
  const cos = Math.cos(angle);
  if (Math.abs(cos) < 0.25) return Math.sin(angle) < 0 ? "above" : "below";
  return cos > 0 ? "right" : "left";
}

type Cluster = {
  /** Key of the star the messages orbit. */
  key: string;
  x: number;
  y: number;
  /** Half the box the cluster fits in. */
  r: number;
  dots: { message: BoardMessage; dx: number; dy: number }[];
  /** Every thread from the star to its messages, as one SVG path. */
  threads: string;
  depth: number;
};

/**
 * The whole board as a constellation: "All messages" in the middle, collections on
 * the first ring, sub-collections fanning outward, and each message a small star
 * clustered around its collection. Clicking a message star opens it.
 */
export function Constellation({
  roots,
  nodes,
  messages,
  selected,
  onSelect,
  onOpenMessage,
}: {
  roots: TreeNode[];
  /** Flattened tree. */
  nodes: TreeNode[];
  messages: BoardMessage[];
  selected: BoardFilter;
  onSelect: (f: BoardFilter) => void;
  onOpenMessage: (m: BoardMessage) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Messages grouped by the star they orbit. Messages in a collection that no longer exists count as unfiled.
  const groups = useMemo(() => {
    const known = new Set(nodes.map((n) => n.id));
    const map = new Map<string, BoardMessage[]>();
    for (const m of messages) {
      const key = m.collectionId !== null && known.has(m.collectionId) ? `c${m.collectionId}` : "unfiled";
      const list = map.get(key);
      if (list) list.push(m);
      else map.set(key, [m]);
    }
    return map;
  }, [messages, nodes]);
  const unfiled = groups.get("unfiled")?.length ?? 0;
  const withUnfiled = unfiled > 0;

  const phone = width > 0 && width < 640;

  // The same radial map everywhere, "All messages" in the middle. Phones are narrow, so
  // there the sky is a tall ellipse that grows with the number of branches; on both,
  // big message clusters ask for more room between the rings.
  const sky = useMemo(() => {
    if (!width) return null;
    const spread = phone ? PHONE_SPREAD : 1;
    // Each star's room: its message cluster, or at least its own glow, plus space for the label.
    const room = (key: string) =>
      key === "center" ? (phone ? 44 : 56) : Math.max(16, clusterRadius(groups.get(key)?.length ?? 0, spread)) + (phone ? 22 : 30);
    const keys = [...nodes.map((n) => `c${n.id}`), ...(withUnfiled ? ["unfiled"] : [])];
    const area = keys.reduce((sum, k) => sum + (2 * room(k)) ** 2, 0);
    // Tall enough for every star's room on a phone; desktop grows a little with big clusters.
    const h = phone
      ? Math.round(Math.min(2600, Math.max(560, (area / width) * 1.35 + 120)))
      : Math.round(Math.min(1000, Math.max(520, (area / width) * 1.1 + 160)));
    return { ...layoutSky(roots, withUnfiled, width, h, room), height: h };
  }, [roots, nodes, withUnfiled, width, groups, phone]);
  const height = sky?.height ?? 520;

  // Each message gets a spot around its star, steering clear of the star's label and lines.
  // One cluster per star: its message stars, and all their threads as a single path.
  const clusters = useMemo(() => {
    if (!sky) return [];
    const spread = phone ? PHONE_SPREAD : 1;
    const out: Cluster[] = [];
    for (const s of sky.stars) {
      const list = groups.get(s.key);
      if (!list?.length) continue;
      const avoid = [
        SIDE_ANGLE[phone ? "below" : labelSide(s.angle)],
        Math.atan2(s.parent.y - s.y, s.parent.x - s.x),
        ...sky.stars
          .filter((k) => k.parent.x === s.x && k.parent.y === s.y)
          .map((k) => Math.atan2(k.y - s.y, k.x - s.x)),
      ];
      // Keep every message star on screen (clusters near an edge would push the page sideways).
      const offsets = cluster(list.length, avoid, s.node?.id ?? 0, spread).map((o) => ({
        dx: Math.min(width - 12, Math.max(12, s.x + o.dx)) - s.x,
        dy: o.dy,
      }));
      out.push({
        key: s.key,
        x: s.x,
        y: s.y,
        r: clusterRadius(list.length, spread) + 12,
        dots: offsets.map((o, i) => ({ message: list[i], ...o })),
        threads: offsets.map((o) => `M${s.x} ${s.y}L${(s.x + o.dx).toFixed(1)} ${(s.y + o.dy).toFixed(1)}`).join(""),
        depth: s.node?.depth ?? 1,
      });
    }
    return out;
  }, [sky, groups, width, phone]);

  // Stars on the path from the centre to the selection (their lines glow), and the
  // stars whose messages count as "in" the selection (those stay bright).
  const { lit, inside } = useMemo(() => {
    const lit = new Set<string>();
    const inside = new Set<string>();
    if (selected === "unfiled") {
      lit.add("unfiled");
      inside.add("unfiled");
    } else if (typeof selected === "number" && sky) {
      const byKey = new Map(sky.stars.map((s) => [s.key, s]));
      for (let s = byKey.get(`c${selected}`); s; s = s.node?.parentId != null ? byKey.get(`c${s.node.parentId}`) : undefined) {
        lit.add(s.key);
      }
      const walk = (n: TreeNode) => {
        inside.add(`c${n.id}`);
        n.children.forEach(walk);
      };
      const node = nodes.find((n) => n.id === selected);
      if (node) walk(node);
    }
    return { lit, inside };
  }, [sky, selected, nodes]);

  const dimmed = (owner: string) => selected !== "all" && !inside.has(owner);

  return (
    <div ref={ref} className="relative w-full overflow-x-clip select-none" style={{ height }} role="group" aria-label="Message constellation">
      {sky && (
        <>
          <svg aria-hidden className="absolute inset-0 overflow-visible" width={width} height={height}>
            {sky.stars.map((s, i) => (
              <motion.line
                key={s.key}
                x1={s.parent.x}
                y1={s.parent.y}
                x2={s.x}
                y2={s.y}
                className={cn("cst-line", lit.has(s.key) && "cst-line-lit", !s.node && "cst-line-loose")}
                initial={reduce ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ delay: 0.15 + (s.node?.depth ?? 1) * 0.25 + i * 0.02, duration: 0.7, ease: "easeOut" }}
              />
            ))}
            {clusters.map((c) => (
              <path key={c.key} d={c.threads} className={cn("cst-thread", dimmed(c.key) && "cst-dim")} />
            ))}
          </svg>

          <StarButton
            x={sky.center.x}
            y={sky.center.y}
            angle={Math.PI / 2}
            size={18}
            label="All messages"
            count={messages.length}
            active={selected === "all"}
            root
            onClick={() => onSelect("all")}
          />
          {sky.stars.map((s) => {
            const n = s.node;
            return n ? (
              <StarButton
                key={s.key}
                x={s.x}
                y={s.y}
                angle={s.angle}
                below={phone}
                size={starSize(n.total) - (n.depth - 1) * 1.5}
                label={n.name}
                count={n.total}
                active={selected === n.id}
                depth={n.depth}
                seed={n.id}
                onClick={() => onSelect(n.id)}
              />
            ) : (
              <StarButton
                key={s.key}
                x={s.x}
                y={s.y}
                angle={s.angle}
                below={phone}
                size={6}
                label="Unfiled"
                count={unfiled}
                active={selected === "unfiled"}
                loose
                onClick={() => onSelect("unfiled")}
              />
            );
          })}

          {/* Drawn last so the bigger stars' glow never sits over them */}
          {clusters.map((c) => (
            <MessageCluster key={c.key} cluster={c} dim={dimmed(c.key)} onOpen={onOpenMessage} />
          ))}
        </>
      )}
    </div>
  );
}

/**
 * The message stars around one collection star, in a box just big enough to hold them.
 * The box (not each star) fades in and dims, so a collection is one cheap compositor
 * layer however many messages it has. Each star is a plain button: click opens it,
 * hover or focus shows its date.
 */
function MessageCluster({
  cluster: c,
  dim,
  onOpen,
}: {
  cluster: Cluster;
  dim: boolean;
  onOpen: (m: BoardMessage) => void;
}) {
  return (
    <div
      className={cn("cst-cluster pointer-events-none absolute", dim && "cst-dim")}
      style={{ left: c.x - c.r, top: c.y - c.r, width: c.r * 2, height: c.r * 2, animationDelay: `${0.7 + c.depth * 0.25}s` }}
    >
      <ClusterDots cluster={c} onOpen={onOpen} />
    </div>
  );
}

/** The buttons themselves. Memoised: picking another collection only re-renders the box's class. */
const ClusterDots = memo(function ClusterDots({
  cluster: c,
  onOpen,
}: {
  cluster: Cluster;
  onOpen: (m: BoardMessage) => void;
}) {
  return (
    <>
      {c.dots.map(({ message: m, dx, dy }) => {
        const date = new Date(m.createdAt);
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onOpen(m)}
            aria-label={`Open message from ${format(date, "MMMM d, yyyy")}`}
            className="group pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-2.5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--dream-lilac)] md:p-1.5"
            style={{ left: c.r + dx, top: c.r + dy }}
          >
            <span aria-hidden className="cst-msg block size-[5px] rounded-full" />
            <span
              aria-hidden
              className="pointer-events-none absolute bottom-full left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-full md:block bg-background/85 px-2 py-0.5 font-mono text-[10px] text-muted-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              {format(date, "MMM d, yyyy")}
            </span>
          </button>
        );
      })}
    </>
  );
});

function StarButton({
  x,
  y,
  angle,
  size,
  label,
  count,
  active,
  onClick,
  root,
  loose,
  depth = 1,
  seed = 0,
  below,
}: {
  x: number;
  y: number;
  angle: number;
  size: number;
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
  root?: boolean;
  loose?: boolean;
  depth?: number;
  seed?: number;
  /** Put the label under the star (phones, where there's no room beside it). */
  below?: boolean;
}) {
  const side = root || below ? "below" : labelSide(angle);

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`${label}, ${count} ${count === 1 ? "message" : "messages"}`}
      initial={{ opacity: 0, scale: 0.4 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: root ? 0 : 0.3 + depth * 0.25, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="group absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-2 outline-none focus-visible:ring-2 focus-visible:ring-[var(--dream-lilac)]"
      style={{ left: x, top: y }}
    >
      <span
        aria-hidden
        className={cn("cst-star relative block rounded-full", active && "cst-star-active", loose && "cst-star-loose", root && "cst-star-root")}
        style={{ width: size, height: size, animationDelay: `${-(seed % 7) * 0.6}s` }}
      />
      <span
        className={cn(
          "pointer-events-none absolute flex items-baseline gap-1.5 whitespace-nowrap transition-colors",
          side === "right" && "top-1/2 left-full -translate-y-1/2 pl-0.5",
          side === "left" && "top-1/2 right-full -translate-y-1/2 flex-row-reverse pr-0.5",
          side === "above" && "bottom-full left-1/2 -translate-x-1/2",
          side === "below" && "top-full left-1/2 -translate-x-1/2",
          active ? "text-foreground" : "text-foreground/70 group-hover:text-foreground",
        )}
      >
        <span
          className={cn(
            "max-w-[6.5rem] truncate font-display italic leading-none md:max-w-[12rem]",
            root ? "text-lg md:text-xl" : depth === 1 ? "text-base md:text-lg" : "text-xs md:text-base",
            loose && "text-sm",
          )}
        >
          {label}
        </span>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">{count}</span>
      </span>
    </motion.button>
  );
}
