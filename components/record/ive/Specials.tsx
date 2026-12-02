"use client";

import { cn } from "@/lib/utils";
import type { IveVideo } from "@/types/ive";
import Image from "@/components/ui/image";
import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import { VideoAdminControls } from "./AdminControls";

/** One thing on a shelf or sheet: a video (opens on its platform) or a collection (opens its page). */
export type SpreadItem = {
  key: string | number;
  href: string;
  /** Videos open on YouTube / Bilibili in a new tab. */
  external: boolean;
  thumb: string;
  title: string;
  /** Short mono line: a date or "3 videos". */
  meta: string;
  /** Circled on the contact sheet. */
  marked?: boolean;
  /** Present for videos, so the admin can edit them in place. */
  video?: IveVideo;
};

function ItemLink({ item, className, style, children }: { item: SpreadItem; className?: string; style?: CSSProperties; children: ReactNode }) {
  return item.external ? (
    <a href={item.href} target="_blank" rel="noopener noreferrer" className={className} style={style}>
      {children}
    </a>
  ) : (
    <Link href={item.href} className={className} style={style}>
      {children}
    </Link>
  );
}

/* ── Explorer window ─────────────────────────────────────────────────────── */

const WINDOW_MAX = 15;

/**
 * A Y2K file-explorer window: glossy title bar, menu and address bar, an icon grid
 * (collections get a folder tab) and, on wide screens, a preview pane that follows
 * whichever icon is hovered or focused. The caption highlights like a selected file.
 */
export function ExplorerWindow({
  items,
  path,
  folders,
}: {
  items: SpreadItem[];
  /** Breadcrumb shown in the address bar, e.g. ["IVE", "Archive", "Behind"]. */
  path: string[];
  /** Items are collections (drawn as folders) rather than videos. */
  folders: boolean;
}) {
  const [all, setAll] = useState(false);
  const [active, setActive] = useState(0);
  const shown = all ? items : items.slice(0, WINDOW_MAX);
  const current = items[Math.min(active, items.length - 1)];
  const total = folders ? "folder" : "file";

  return (
    <div className="overflow-hidden rounded-[6px] border border-foreground/20 bg-[color-mix(in_oklch,var(--background)_88%,white_12%)] shadow-[0_24px_50px_-28px_rgb(0_0_0/0.55)]">
      {/* Title bar */}
      <div className="flex h-9 items-center gap-2 bg-[linear-gradient(90deg,#6f5ff0,#8f86f6_45%,#9fc8ff)] px-3 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.45)]">
        <span aria-hidden className="text-sm leading-none">▣</span>
        <span className="truncate font-mono text-[11px] tracking-wider">
          {path.join("\\")}
        </span>
        <span aria-hidden className="ml-auto flex gap-1">
          {["_", "□", "×"].map((g) => (
            <span
              key={g}
              className="grid size-5 place-items-center rounded-[3px] border border-white/50 bg-white/20 font-mono text-[11px] leading-none"
            >
              {g}
            </span>
          ))}
        </span>
      </div>

      {/* Menu + address bar */}
      <div className="border-b border-foreground/15 px-3 py-1.5 font-mono text-[10px] text-muted-foreground">
        <span aria-hidden className="hidden gap-4 sm:flex">
          <span>File</span>
          <span>Edit</span>
          <span>View</span>
          <span>Favorites</span>
          <span>Help</span>
        </span>
        <div className="mt-1 flex items-center gap-2 sm:mt-1.5">
          <span aria-hidden>Address</span>
          <span className="min-w-0 flex-1 truncate rounded-[3px] border border-foreground/20 bg-background/60 px-2 py-0.5 text-foreground/80">
            {path.join(" ▸ ")}
          </span>
        </div>
      </div>

      <div className="grid md:grid-cols-[minmax(0,1fr)_15rem]">
        {/* Icon view */}
        <div className="p-3 md:p-4">
          <ul className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-4 lg:grid-cols-5">
            {shown.map((item, i) => (
              <li key={item.key} className="relative">
                {item.video && <VideoAdminControls video={item.video} className="top-1 right-1 scale-90" />}
                <ItemLink
                  item={item}
                  className="group flex flex-col items-center gap-1.5 rounded-[3px] p-1 outline-none"
                >
                  <span
                    className="relative block w-full"
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                  >
                    {folders && (
                      <span
                        aria-hidden
                        className="absolute -top-1.5 left-1 h-2 w-[38%] rounded-t-[3px] bg-[#f2c94c]"
                      />
                    )}
                    <span
                      className={cn(
                        "relative block aspect-[4/3] overflow-hidden rounded-[2px] bg-muted ring-1 transition-shadow",
                        folders ? "ring-[#f2c94c] ring-2" : "ring-foreground/15",
                        "group-hover:ring-2 group-hover:ring-[#3b6cf0] group-focus-visible:ring-2 group-focus-visible:ring-[#3b6cf0]",
                      )}
                    >
                      <Image src={item.thumb} alt="" fill sizes="(min-width: 1024px) 140px, 30vw" className="object-cover" />
                    </span>
                    {item.marked && (
                      <span aria-hidden className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-[#ffd76a] text-[11px] text-[#3a2a00] shadow">
                        ★
                      </span>
                    )}
                  </span>
                  <span
                    onMouseEnter={() => setActive(i)}
                    className="line-clamp-2 max-w-full rounded-[2px] px-1 text-center text-[11px] leading-snug text-foreground/85 group-hover:bg-[#3b6cf0] group-hover:text-white group-focus-visible:bg-[#3b6cf0] group-focus-visible:text-white"
                  >
                    {item.title}
                    {folders ? "" : ".mp4"}
                    {item.marked && <span className="sr-only"> (my pick)</span>}
                  </span>
                </ItemLink>
              </li>
            ))}
          </ul>
          {items.length > WINDOW_MAX && (
            <button
              onClick={() => setAll((a) => !a)}
              className="mt-4 font-mono text-[10px] tracking-[0.2em] uppercase text-muted-foreground underline decoration-dashed underline-offset-4 hover:text-foreground"
            >
              {all ? "Show fewer" : `Show all ${items.length}`}
            </button>
          )}
        </div>

        {/* Preview pane (wide screens) */}
        {current && (
          <aside aria-live="polite" className="hidden border-l border-foreground/15 bg-background/40 p-4 md:block">
            <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">Preview</p>
            <div className="relative mt-2 aspect-video overflow-hidden rounded-[3px] bg-muted">
              <Image src={current.thumb} alt="" fill sizes="240px" className="object-cover" />
            </div>
            <p className="mt-3 line-clamp-3 font-display text-xl italic leading-tight">{current.title}</p>
            <p className="mt-1 font-mono text-[10px] tracking-wider text-muted-foreground">
              {current.meta}
              {current.marked && " · ★ my pick"}
            </p>
            <ItemLink
              item={current}
              className="mt-4 inline-flex items-center gap-1.5 rounded-[3px] border border-foreground/25 bg-[linear-gradient(180deg,rgb(255_255_255/0.5),transparent)] px-3 py-1 text-xs shadow-[0_1px_0_rgb(0_0_0/0.15)] transition-colors hover:border-[#3b6cf0]"
            >
              {folders ? "Open folder" : "Play"} →
            </ItemLink>
          </aside>
        )}
      </div>

      {/* Status bar */}
      <div className="flex items-center gap-3 border-t border-foreground/15 px-3 py-1 font-mono text-[10px] text-muted-foreground">
        <span>
          {items.length} {total}
          {items.length === 1 ? "" : "s"}
        </span>
        <span className="h-3 w-px bg-foreground/20" />
        <span className="truncate">{current?.title}</span>
        <span className="ml-auto">Ready</span>
      </div>
    </div>
  );
}

/* ── Contact sheet ───────────────────────────────────────────────────────── */

const SHEET_MAX = 20;

/**
 * A photographer's contact sheet: small numbered frames on dark film, the picks circled
 * in marker. Sits inside the "sheet" chapter frame, which supplies the film and sprockets.
 */
export function ContactSheet({ items, roll }: { items: SpreadItem[]; roll: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, SHEET_MAX);
  return (
    <div>
      <ol className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-4 md:grid-cols-5 md:gap-x-3 md:gap-y-6">
        {shown.map((item, i) => {
          const frame = `${roll}${String(i + 1).padStart(2, "0")}${i % 2 ? "A" : ""}`;
          return (
            <li key={item.key} className="relative">
              {item.video && <VideoAdminControls video={item.video} className="top-1 right-1 scale-90" />}
              <ItemLink item={item} className="group block outline-none focus-visible:ring-2 focus-visible:ring-white">
                <span className="relative block aspect-[3/2] overflow-hidden bg-black">
                  <Image
                    src={item.thumb}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 220px, 33vw"
                    className="object-cover opacity-90 transition-opacity duration-300 group-hover:opacity-100"
                  />
                </span>
                {item.marked && (
                  // Grease-pencil circle around a pick
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -inset-1.5 rounded-[50%] border-2 border-[#ff6fa8]"
                    style={{ rotate: `${i % 2 ? 4 : -5}deg`, top: "-0.5rem", bottom: "1.2rem" }}
                  />
                )}
                <span className="mt-1.5 flex items-baseline gap-1.5 font-mono text-[9px] tracking-wider text-[#f3d27a]">
                  <span className="tabular-nums">▸{frame}</span>
                  <span className="truncate text-white/45">{item.meta}</span>
                </span>
                <span className="mt-0.5 line-clamp-1 text-[11px] text-white/80 group-hover:text-white md:text-xs">
                  {item.title}
                  {item.marked && <span className="sr-only"> (my pick)</span>}
                </span>
              </ItemLink>
            </li>
          );
        })}
      </ol>
      {items.length > SHEET_MAX && (
        <button
          onClick={() => setAll((a) => !a)}
          className="mt-6 font-mono text-[11px] tracking-[0.25em] uppercase text-white/60 underline decoration-dashed underline-offset-4 hover:text-white"
        >
          {all ? "Fewer frames" : `All ${items.length} frames`}
        </button>
      )}
    </div>
  );
}
