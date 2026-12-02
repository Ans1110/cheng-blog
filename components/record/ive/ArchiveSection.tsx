"use client";

import { cn } from "@/lib/utils";
import type { IveVideo } from "@/types/ive";
import type { IveSection } from "@/utils/validation";
import { motion } from "framer-motion";
import Image from "@/components/ui/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { VideoAdminControls } from "./AdminControls";
import { VideoCard, type CardVariant } from "./VideoCard";

export type IveCollection = {
  name: string;
  videos: IveVideo[];
  /** The video chosen as cover, else the newest. */
  cover: IveVideo;
};

/** A video's collection, with ungrouped videos gathered under "Unsorted". */
export const collectionName = (v: IveVideo) => v.collection?.trim() || "Unsorted";

export const collectionHref = (section: IveSection, name: string) =>
  `/record/kpop/archive/${section}/${encodeURIComponent(name)}`;

/**
 * Groups videos by collection name. Collections in `order` come first, in that order;
 * the rest follow in the order they arrive (newest first).
 */
export function groupCollections(videos: IveVideo[], order: readonly string[] = []): IveCollection[] {
  const map = new Map<string, IveVideo[]>();
  for (const v of videos) {
    const name = collectionName(v);
    map.set(name, [...(map.get(name) ?? []), v]);
  }
  const rank = (name: string) => {
    const i = order.indexOf(name);
    return i === -1 ? order.length : i;
  };
  // Array sort is stable, so unranked collections keep their newest-first order.
  return [...map].sort(([a], [b]) => rank(a) - rank(b)).map(([name, list]) => ({
    name,
    videos: list,
    cover: list.find((v) => v.collectionCover) ?? list[0],
  }));
}

/* ── Chapter frames ──────────────────────────────────────────────────────── */

/**
 * How a chapter is laid out on its spread:
 * - side: title column on the left, collage on the right
 * - band: the whole chapter sits on a tinted panel
 * - open: oversized title across the top, collage underneath
 * - window: big number and title, then the content (an explorer window brings its own chrome)
 * - film: a dark strip of film with sprocket holes, for the contact sheet
 */
export type ChapterFrame = "side" | "band" | "open" | "window" | "film";

export function Chapter({
  id,
  no,
  title,
  dek,
  count,
  unit,
  frame,
  tint = "var(--dream-lilac)",
  children,
}: {
  id: string;
  no: string;
  title: string;
  /** One-line standfirst under the title. */
  dek?: string;
  count: number;
  unit: string;
  frame: ChapterFrame;
  tint?: string;
  children: ReactNode;
}) {
  const label = (
    <span className="eyebrow tabular-nums">
      {String(count).padStart(2, "0")} {unit}
    </span>
  );

  const body =
    frame === "side" ? (
      <div className="grid gap-8 md:grid-cols-[minmax(0,13rem)_1fr] md:gap-12">
        <header className="md:sticky md:top-28 md:self-start">
          <span aria-hidden className="ive-outline-num block font-display text-7xl leading-[0.8] md:text-8xl">
            {no}
          </span>
          <h2 className="mt-3 font-display text-4xl italic leading-none">{title}</h2>
          {dek && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{dek}</p>}
          <div className="mt-4 border-t border-foreground/15 pt-2">{label}</div>
        </header>
        <div>{children}</div>
      </div>
    ) : frame === "band" ? (
      <div
        className="rounded-lg px-4 py-8 md:px-10 md:py-12"
        style={{ background: `color-mix(in oklch, ${tint} 16%, transparent)` }}
      >
        <header className="mb-8 flex flex-wrap items-end gap-x-4 gap-y-2">
          <span aria-hidden className="ive-outline-num font-display text-6xl leading-[0.8] md:text-7xl">
            {no}
          </span>
          <h2 className="font-display text-4xl italic leading-none md:text-5xl">{title}</h2>
          {dek && <p className="w-full text-sm text-muted-foreground md:order-last md:w-auto md:ml-auto">{dek}</p>}
          <span className="sm:ml-auto md:ml-0">{label}</span>
        </header>
        {children}
      </div>
    ) : frame === "window" ? (
      <div>
        <header className="mb-6 flex flex-wrap items-end gap-x-4 gap-y-2">
          <span aria-hidden className="ive-outline-num font-display text-7xl leading-[0.8] md:text-8xl">
            {no}
          </span>
          <h2 className="font-display text-4xl italic leading-none md:text-6xl">{title}</h2>
          <div className="ml-auto text-right">
            {dek && <p className="mb-1 hidden text-sm text-muted-foreground sm:block">{dek}</p>}
            {label}
          </div>
          {dek && <p className="w-full text-sm text-muted-foreground sm:hidden">{dek}</p>}
        </header>
        {children}
      </div>
    ) : frame === "film" ? (
      <div className="overflow-hidden rounded-[4px] bg-[#16131c] text-white shadow-[0_30px_60px_-30px_rgb(0_0_0/0.6)]">
        <div aria-hidden className="ive-sprockets h-5" />
        <div className="px-4 py-6 md:px-8 md:py-8">
          <header className="mb-6 flex flex-wrap items-end gap-x-4 gap-y-1 border-b border-white/15 pb-4">
            <span className="font-mono text-[10px] tracking-[0.3em] text-[#f3d27a] uppercase">
              Contact sheet · Roll {no}
            </span>
            <span className="ml-auto font-mono text-[10px] tracking-[0.25em] text-white/50 uppercase tabular-nums">
              {String(count).padStart(2, "0")} {unit}
            </span>
            <h2 className="w-full font-display text-5xl italic leading-none md:text-6xl">{title}</h2>
            {dek && <p className="text-sm text-white/60">{dek}</p>}
          </header>
          {children}
        </div>
        <div aria-hidden className="ive-sprockets h-5" />
      </div>
    ) : (
      <div>
        <header className="mb-8 border-b border-foreground/15 pb-4 md:mb-10">
          <div className="flex items-baseline justify-between gap-4">
            <span className="eyebrow">Chapter {no}</span>
            {label}
          </div>
          <h2 className="mt-2 font-display text-6xl italic leading-[0.85] tracking-tight md:text-8xl">{title}</h2>
          {dek && <p className="mt-3 max-w-md text-sm text-muted-foreground">{dek}</p>}
        </header>
        {children}
      </div>
    );

  return (
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="scroll-mt-32"
    >
      {body}
    </motion.section>
  );
}

/* ── Collage ─────────────────────────────────────────────────────────────── */

/**
 * Slot shapes for a 12-column collage (2 columns on phones). Each pattern breaks the grid
 * differently: a lead on the left, a lead on the right, or no lead and a loose scatter.
 */
const PATTERNS: Record<"left" | "right" | "scatter", string[]> = {
  left: [
    "col-span-2 md:col-span-7 md:row-span-2",
    "md:col-span-5",
    "md:col-span-5 md:pl-8",
    "md:col-span-4 md:mt-6",
    "md:col-span-5 md:col-start-6 md:-mt-2",
    "md:col-span-3 md:mt-12",
  ],
  right: [
    "col-span-2 md:col-span-7 md:col-start-6 md:row-span-2 md:row-start-1",
    "md:col-span-5 md:col-start-1 md:row-start-1 md:pr-6",
    "md:col-span-4 md:col-start-2 md:row-start-2",
    "md:col-span-3 md:mt-10",
    "md:col-span-5",
    "md:col-span-4 md:mt-4",
  ],
  scatter: [
    "col-span-2 sm:col-span-1 md:col-span-5",
    "md:col-span-4 md:mt-16",
    "md:col-span-3 md:mt-4",
    "md:col-span-4 md:col-start-2",
    "md:col-span-4 md:mt-10",
    "md:col-span-3 md:-mt-4",
  ],
};
export type CollagePattern = keyof typeof PATTERNS;

/** Phones: stagger the second column so the two stacks don't line up. */
const phoneStagger = (i: number, pattern: CollagePattern) =>
  (pattern === "scatter" ? i % 2 === 0 && i > 0 : i % 2 === 0 && i > 1) ? "mt-8 md:mt-0" : "";

function CollageGrid({
  items,
  pattern,
  render,
}: {
  items: number;
  pattern: CollagePattern;
  render: (i: number, slot: string) => ReactNode;
}) {
  const slots = PATTERNS[pattern];
  return (
    <div className="grid grid-flow-row-dense grid-cols-2 items-start gap-x-4 gap-y-8 md:grid-cols-12 md:gap-x-6 md:gap-y-10">
      {Array.from({ length: items }, (_, i) =>
        render(i, cn(i < slots.length ? slots[i] : "md:col-span-4", phoneStagger(i, pattern))),
      )}
    </div>
  );
}

const SHOWN = 6;

/** A chapter's videos as a collage of mixed cards; the rest unfold on request. */
export function VideoCollage({
  videos,
  pattern,
  variants,
}: {
  videos: IveVideo[];
  pattern: CollagePattern;
  /** Card style per slot, cycled. A lead slot (first in left/right) is always a feature. */
  variants: CardVariant[];
}) {
  const [open, setOpen] = useState(false);
  const head = videos.slice(0, SHOWN);
  const rest = videos.slice(SHOWN);
  // A lead story only makes sense with company; one or two videos scatter instead.
  const shape: CollagePattern = videos.length < 3 ? "scatter" : pattern;
  const hasLead = shape !== "scatter";

  return (
    <div>
      <CollageGrid
        items={head.length}
        pattern={shape}
        render={(i, slot) => {
          const lead = hasLead && i === 0;
          return (
            <div key={head[i].id} className={cn("relative", slot)}>
              <VideoAdminControls video={head[i]} />
              <VideoCard
                video={head[i]}
                variant={lead ? "feature" : variants[i % variants.length]}
                index={i}
                sizes={lead ? "(min-width: 768px) 640px, 100vw" : "(min-width: 768px) 360px, 50vw"}
              />
            </div>
          );
        }}
      />

      {rest.length > 0 && (
        <>
          {open && (
            <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-6">
              {rest.map((v) => (
                <li key={v.id} className="relative">
                  <VideoAdminControls video={v} />
                  <VideoCard video={v} variant="caption" sizes="(min-width: 768px) 260px, 50vw" />
                </li>
              ))}
            </ul>
          )}
          <button
            onClick={() => setOpen((o) => !o)}
            className="mt-10 flex w-full items-center gap-4 font-mono text-[11px] tracking-[0.25em] uppercase text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="h-px flex-1 bg-foreground/15" />
            {open ? "Fold back" : `See all ${videos.length}`}
            <span className="h-px flex-1 bg-foreground/15" />
          </button>
        </>
      )}
    </div>
  );
}

const FOLDER_TINTS = ["var(--dream-pink)", "var(--dream-lilac)", "var(--dream-blue)", "var(--dream-mint)"];

/** Collections laid out as a collage, alternating file folders and photo stacks. */
export function FolderCollage({
  section,
  collections,
  pattern,
}: {
  section: IveSection;
  collections: IveCollection[];
  pattern: CollagePattern;
}) {
  const shape: CollagePattern = collections.length < 3 ? "scatter" : pattern;
  return (
    <CollageGrid
      items={collections.length}
      pattern={shape}
      render={(i, slot) => {
        const c = collections[i];
        const lead = shape !== "scatter" && i === 0;
        const props = { c, i, lead, href: collectionHref(section, c.name) };
        return (
          <div key={c.name} className={slot}>
            {i % 2 === 0 ? <FolderCard {...props} /> : <StackCard {...props} />}
          </div>
        );
      }}
    />
  );
}

type CollectionCardProps = { c: IveCollection; i: number; lead: boolean; href: string };

const count = (n: number) => `${n} ${n === 1 ? "video" : "videos"}`;

function FolderCard({ c, i, lead, href }: CollectionCardProps) {
  const bg = { background: `color-mix(in oklch, ${FOLDER_TINTS[i % FOLDER_TINTS.length]} 70%, white)` };
  return (
    <Link href={href} className="group block outline-none focus-visible:ring-2 focus-visible:ring-[var(--dream-lilac)]">
      <span
        className="relative ml-3 inline-block max-w-[75%] truncate rounded-t-[5px] px-3 pt-1 pb-0.5 font-mono text-[10px] tracking-[0.2em] uppercase text-[#2b2340]"
        style={bg}
      >
        No.{String(i + 1).padStart(2, "0")}
      </span>
      <div className="relative rounded-[6px] rounded-tl-none p-2 transition-transform duration-300 group-hover:-translate-y-1" style={bg}>
        <span aria-hidden className="ive-paper absolute inset-x-4 -top-1.5 h-4 rounded-[2px]" />
        <div className={cn("relative overflow-hidden rounded-[3px] bg-muted", lead ? "aspect-[4/3] md:aspect-[16/11]" : "aspect-[4/3]")}>
          <Image
            src={c.cover.thumbnailUrl}
            alt=""
            fill
            sizes={lead ? "(min-width: 768px) 640px, 100vw" : "(min-width: 768px) 360px, 50vw"}
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
        <div className="flex items-end justify-between gap-2 px-1 pt-2 text-[#2b2340]">
          <p className={cn("line-clamp-2 font-display italic leading-[1.05]", lead ? "text-2xl md:text-3xl" : "text-lg")}>{c.name}</p>
          <span className="shrink-0 font-mono text-[10px] tabular-nums opacity-70">×{c.videos.length}</span>
        </div>
      </div>
    </Link>
  );
}

/** A small pile of prints: the cover on top, two more fanned out behind it. */
function StackCard({ c, i, lead, href }: CollectionCardProps) {
  const back = c.videos.filter((v) => v !== c.cover).slice(0, 2);
  return (
    <Link href={href} className="group block outline-none focus-visible:ring-2 focus-visible:ring-[var(--dream-lilac)]">
      <div className="relative px-3 pt-3">
        {back.map((v, k) => (
          <span
            key={v.id}
            aria-hidden
            className="ive-paper absolute inset-x-3 top-3 aspect-[4/3] overflow-hidden rounded-[3px] p-1.5 transition-transform duration-300"
            style={{ rotate: `${(k === 0 ? 5 : -4) * (i % 2 ? 1 : -1)}deg` }}
          />
        ))}
        <div className="ive-paper relative rounded-[3px] p-1.5 transition-transform duration-300 group-hover:-translate-y-1">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2px] bg-muted">
            <Image
              src={c.cover.thumbnailUrl}
              alt=""
              fill
              sizes={lead ? "(min-width: 768px) 640px, 100vw" : "(min-width: 768px) 360px, 50vw"}
              className="object-cover"
            />
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-2 px-3">
        <p className={cn("line-clamp-2 font-display italic leading-tight group-hover:text-[var(--glow)]", lead ? "text-2xl" : "text-lg")}>
          {c.name}
        </p>
        <span className="eyebrow ml-auto shrink-0">{count(c.videos.length)}</span>
      </div>
    </Link>
  );
}
