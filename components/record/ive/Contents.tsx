"use client";

import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import Image from "@/components/ui/image";

export type ContentsEntry = {
  id: string;
  no: string;
  title: string;
  count: number;
  unit: string;
  /** Cover for the tile; text-only tile when missing. */
  thumb?: string;
};

// Tile shapes, cycled. Both screens use a 6-column grid but break it differently:
// phones mix wide, narrow, tall and short tiles with a few offsets and a slight tilt,
// so the page doesn't read as an even two-up grid.
const PHONE = [
  "col-span-6 min-h-52",
  "col-span-4 min-h-40",
  "col-span-2 min-h-40 mt-6 rotate-[1.5deg]",
  "col-span-3 min-h-44",
  "col-span-3 min-h-32 mt-10 -rotate-1",
  "col-span-2 min-h-36",
  "col-span-4 min-h-28 mt-4",
];
const DESKTOP = [
  "md:col-span-3 md:row-span-2",
  "md:col-span-2",
  "md:col-span-1",
  "md:col-span-2 md:mt-6",
  "md:col-span-1 md:-mt-4",
  "md:col-span-2",
];
const tileClass = (i: number) =>
  // Reset the phone offsets on desktop first; the desktop pattern's own md: values then win.
  cn(PHONE[i % PHONE.length], "md:mt-0 md:min-h-32 md:rotate-0", DESKTOP[i % DESKTOP.length]);

/** "In this issue": each chapter as a tile, sized unevenly, linking to its spread. */
export function Contents({
  entries,
  empty,
  span,
}: {
  entries: ContentsEntry[];
  /** Chapters with nothing yet, listed in one quiet line. */
  empty: string[];
  span?: string;
}) {
  return (
    <motion.nav
      aria-label="Contents"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.3, duration: 0.8 }}
      className="scroll-mt-32"
    >
      <div className="mb-6 flex items-end justify-between gap-4 border-b border-foreground/15 pb-3">
        <h2 className="font-display text-5xl italic leading-none md:text-6xl">In this issue</h2>
        {span && <span className="eyebrow shrink-0">{span}</span>}
      </div>

      <ol className="grid grid-flow-row-dense grid-cols-6 items-start gap-3 md:items-stretch md:gap-4">
        {entries.map((e, i) => {
          const big = i === 0;
          return (
            <li key={e.id} className={cn(tileClass(i), "flex")}>
              <a
                href={`#${e.id}`}
                className={cn(
                  "group relative flex w-full flex-col justify-end overflow-hidden rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--dream-lilac)]",
                  e.thumb ? "text-white" : "border border-foreground/20",
                )}
              >
                {e.thumb ? (
                  <>
                    <Image
                      src={e.thumb}
                      alt=""
                      fill
                      sizes={big ? "(min-width: 768px) 560px, 100vw" : "(min-width: 768px) 360px, 66vw"}
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <span className="absolute inset-0 bg-linear-to-t from-black/75 via-black/20 to-transparent" />
                  </>
                ) : (
                  <span aria-hidden className="absolute top-2 right-3 text-xl text-[var(--glow)]">✦</span>
                )}
                <span className="relative p-3 md:p-4">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-2 font-mono text-[10px] tracking-[0.2em] uppercase opacity-80">
                    <span>{e.no}</span>
                    <span className="tabular-nums">
                      {e.count} {e.unit}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "mt-1 block font-display italic leading-none",
                      big ? "text-4xl md:text-5xl" : "text-2xl",
                    )}
                  >
                    {e.title}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>

      {empty.length > 0 && (
        <p className="mt-4 text-xs text-muted-foreground">
          <span className="eyebrow mr-2">Coming up</span>
          {empty.join(" · ")}
        </p>
      )}
    </motion.nav>
  );
}
