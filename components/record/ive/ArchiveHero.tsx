"use client";

import { motion } from "framer-motion";
import Image from "@/components/ui/image";
import { useEffect, useState } from "react";

// 2026-11-24 in Korea was day 1811; the count goes up at midnight KST.
const ANCHOR_DAY = 1811;
const KST_OFFSET_MS = 9 * 3_600_000;
const ANCHOR_KST_MIDNIGHT = Date.UTC(2026, 10, 24) - KST_OFFSET_MS;
const DAY_MS = 86_400_000;

function dayCount(now: number) {
  return ANCHOR_DAY + Math.floor((now - ANCHOR_KST_MIDNIGHT) / DAY_MS);
}

/** Days count that ticks over at 00:00 KST, even while the page stays open. */
function useKstDays() {
  // Computed after mount so the server's clock can't cause a hydration mismatch.
  const [days, setDays] = useState<number | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const now = Date.now();
      setDays(dayCount(now));
      const msToMidnight = DAY_MS - ((now - ANCHOR_KST_MIDNIGHT) % DAY_MS);
      timer = setTimeout(tick, msToMidnight + 1000);
    };
    tick();
    return () => clearTimeout(timer);
  }, []);
  return days;
}

export type CoverLine = { label: string; count: number };

/**
 * Magazine cover: a mono strip on top, the IVE masthead in chrome, cover lines
 * down the left, a starburst day-count sticker and a barcode at the foot.
 */
export function ArchiveHero({
  coverUrl,
  position,
  lines = [],
  total = 0,
}: {
  coverUrl?: string | null;
  position?: { x: number; y: number };
  /** Section counts printed as cover lines. */
  lines?: CoverLine[];
  total?: number;
}) {
  const days = useKstDays();

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
      className="relative mt-8 mb-6 aspect-[4/5] overflow-hidden rounded-[4px] text-white shadow-[0_30px_60px_-30px_oklch(0.3_0.08_300/0.55)] sm:aspect-[16/10] md:mt-12 lg:aspect-[2/1]"
      style={{
        background:
          "linear-gradient(140deg,var(--dream-pink),var(--dream-lilac) 55%,var(--dream-blue))",
      }}
    >
      {coverUrl && (
        <Image src={coverUrl} alt="" fill priority sizes="(min-width: 1152px) 1120px, 100vw"
          className="object-cover"
          style={{ objectPosition: `${position?.x ?? 50}% ${position?.y ?? 50}%` }}
        />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.42),rgba(0,0,0,0)_38%,rgba(0,0,0,0)_55%,rgba(0,0,0,0.55))]" />

      {/* Top strip, like a magazine's issue line */}
      <div className="absolute inset-x-4 top-3 flex items-center justify-between border-b border-white/40 pb-2 font-mono text-[10px] tracking-[0.25em] uppercase md:inset-x-8 md:top-5 md:text-xs">
        <span>Dive Edition</span>
        <span className="hidden sm:inline">Fan-made · Archive</span>
        <span className="tabular-nums">Issue 2021</span>
      </div>

      {/* Masthead */}
      <div className="absolute inset-x-4 top-9 md:inset-x-8 md:top-12">
        <h1 className="ive-chrome font-display text-[9rem] leading-[0.8] tracking-tight sm:text-[10rem] md:text-[13rem]">
          IVE
        </h1>
        <p className="mt-1 font-display text-xl italic leading-none drop-shadow-[0_2px_16px_rgba(0,0,0,0.5)] md:text-3xl">
          DIVE into IVE — the archive issue
        </p>
      </div>

      {/* Cover lines */}
      {lines.length > 0 && (
        <ul className="absolute bottom-20 left-4 hidden space-y-1.5 drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] sm:block md:bottom-24 md:left-8">
          {lines.slice(0, 5).map((l) => (
            <li key={l.label} className="flex items-baseline gap-2">
              <span className="font-mono text-xs tabular-nums text-white/80">{String(l.count).padStart(2, "0")}</span>
              <span className="font-display text-lg italic leading-none md:text-2xl">{l.label}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Day-count sticker */}
      <motion.div
        initial={{ rotate: -30, scale: 0.6, opacity: 0 }}
        animate={{ rotate: -10, scale: 1, opacity: 1 }}
        transition={{ delay: 0.6, type: "spring", stiffness: 160, damping: 14 }}
        className="ive-starburst absolute right-3 bottom-16 flex size-32 flex-col items-center justify-center bg-[#f4e9ff] text-[#3a2a5c] sm:size-36 md:right-8 md:bottom-8 md:size-44"
      >
        <span className="font-mono text-[9px] tracking-[0.25em] uppercase md:text-[10px]">with IVE</span>
        <span className="font-display text-4xl leading-none tabular-nums md:text-5xl">{days ?? "\u00a0"}</span>
        <span className="font-display text-base italic leading-none md:text-lg">days</span>
      </motion.div>

      {/* Foot: barcode + issue number */}
      <div className="absolute bottom-3 left-4 flex items-end gap-3 md:bottom-6 md:left-8">
        <div className="rounded-[2px] bg-white px-1.5 pt-1.5 pb-0.5 text-black">
          <div aria-hidden className="ive-barcode h-7 w-24" />
          <p className="font-mono text-[8px] tracking-[0.2em]">IVE-{String(total).padStart(4, "0")}</p>
        </div>
        <p className="font-mono text-[10px] leading-tight tracking-[0.2em] uppercase text-white/85">
          {total} moments
          <br />
          on file
        </p>
      </div>
    </motion.div>
  );
}
