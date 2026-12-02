"use client";

import { cn } from "@/lib/utils";
import { iveSectionLabel, type IveVideo } from "@/types/ive";
import { iveSections, type IveSection } from "@/utils/validation";
import { motion, useReducedMotion, useScroll, type Variants } from "framer-motion";
import Image from "@/components/ui/image";
import { useMemo, useRef, useState } from "react";
import { VideoAdminControls } from "./AdminControls";
import { videoDate } from "./VideoCard";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PAGE = 30;

type Month = { key: string; year: number; month: number; videos: IveVideo[] };
type Year = { year: number; months: Month[] };

/*
 * Motion budget (phones included): only opacity and transforms animate, so the compositor
 * does the work; one viewport watcher per month (not per entry), dropped after it fires
 * once; the spine's fill is a single scaleY driven by scroll. No blur, no layout animation.
 */
const ease = [0.22, 1, 0.36, 1] as const;
const monthVariants: Variants = {
  hidden: { opacity: 0, x: -14 },
  shown: { opacity: 1, x: 0, transition: { duration: 0.5, ease, staggerChildren: 0.05, delayChildren: 0.08 } },
};
const entryVariants: Variants = {
  hidden: { opacity: 0, x: -10 },
  shown: { opacity: 1, x: 0, transition: { duration: 0.4, ease } },
};
const nodeVariants: Variants = {
  hidden: { scale: 0, rotate: -90 },
  shown: { scale: 1, rotate: 0, transition: { type: "spring", stiffness: 320, damping: 16 } },
};

/** Every video on one dated spine, newest first, filterable by section with divider tabs. */
export function Timeline({ videos }: { videos: IveVideo[] }) {
  const [filter, setFilter] = useState<IveSection | "all">("all");
  const [limit, setLimit] = useState(PAGE);
  const reduce = useReducedMotion();
  const spineRef = useRef<HTMLDivElement>(null);
  // 0 → 1 as the timeline passes the upper part of the screen; drives the spine fill.
  const { scrollYProgress } = useScroll({ target: spineRef, offset: ["start 75%", "end 60%"] });

  const counts = useMemo(() => {
    const c = new Map<IveSection, number>();
    for (const v of videos) c.set(v.section, (c.get(v.section) ?? 0) + 1);
    return c;
  }, [videos]);

  const sorted = useMemo(
    () =>
      videos
        .filter((v) => filter === "all" || v.section === filter)
        .sort((a, b) => videoDate(b).getTime() - videoDate(a).getTime()),
    [videos, filter],
  );

  const years = useMemo(() => {
    const out: Month[] = [];
    for (const v of sorted.slice(0, limit)) {
      const d = videoDate(v);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const last = out[out.length - 1];
      if (last?.key === key) last.videos.push(v);
      else out.push({ key, year: d.getFullYear(), month: d.getMonth(), videos: [v] });
    }
    const years: Year[] = [];
    for (const m of out) {
      const last = years[years.length - 1];
      if (last?.year === m.year) last.months.push(m);
      else years.push({ year: m.year, months: [m] });
    }
    return years;
  }, [sorted, limit]);

  const tabs: { id: IveSection | "all"; label: string; n: number }[] = [
    { id: "all", label: "All", n: videos.length },
    ...iveSections.filter((s) => counts.get(s)).map((s) => ({ id: s, label: iveSectionLabel[s], n: counts.get(s)! })),
  ];

  return (
    <div>
      {/* Divider tabs, like the index of a binder */}
      <div role="group" aria-label="Filter by section" className="-mx-4 flex gap-1 overflow-x-auto px-4 pt-6 [scrollbar-width:none]">
        {tabs.map((t) => {
          const active = filter === t.id;
          return (
            <button
              key={t.id}
              aria-pressed={active}
              onClick={() => {
                setFilter(t.id);
                setLimit(PAGE);
              }}
              className={cn(
                "shrink-0 rounded-t-lg border border-b-0 px-3.5 pt-2 pb-1.5 font-mono text-[11px] tracking-[0.15em] uppercase transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--dream-lilac)]",
                active
                  ? "border-foreground/20 bg-[color-mix(in_oklch,var(--dream-lilac)_30%,transparent)] text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label} <span className="tabular-nums opacity-60">{t.n}</span>
            </button>
          );
        })}
      </div>

      <div className="border-t border-foreground/20 pt-8">
        {years.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">No dates yet.</p>
        ) : (
          // The scroll target stays mounted across filters; only the entries inside are re-keyed.
          <div ref={spineRef} className="relative">
            {/* Spine: a dashed rail, and a coloured fill that draws down it as you scroll */}
            <span aria-hidden className="absolute inset-y-0 left-2 border-l border-dashed border-foreground/25 md:left-28" />
            <motion.span
              aria-hidden
              className="absolute inset-y-0 left-2 w-0.5 origin-top -translate-x-[0.5px] rounded-full bg-[linear-gradient(180deg,var(--dream-lilac),var(--dream-pink),var(--dream-blue))] md:left-28"
              style={reduce ? undefined : { scaleY: scrollYProgress }}
            />

            {/* Keyed by filter so a new filter's entries play in fresh. */}
            <div key={filter}>
            {years.map((y) => (
              <section key={y.year} className="relative md:grid md:grid-cols-[7rem_minmax(0,1fr)]">
                {/* The year stays beside its months while they scroll by (desktop) */}
                <p className="mb-3 pl-8 font-display text-4xl italic leading-none md:sticky md:top-28 md:mb-0 md:self-start md:pr-5 md:pl-0 md:text-right">
                  {y.year}
                </p>
                <ol className="pl-8 md:pl-8">
                  {y.months.map((m) => (
                    <motion.li
                      key={m.key}
                      className="relative pb-8"
                      variants={monthVariants}
                      initial={reduce ? false : "hidden"}
                      whileInView="shown"
                      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
                    >
                      {/* Month node: a Y2K sparkle that pops onto the spine */}
                      <motion.span
                        aria-hidden
                        variants={nodeVariants}
                        className="absolute -left-[31px] mt-0.5 text-[13px] leading-none text-[var(--glow)] md:-left-[39px]"
                      >
                        ✦
                      </motion.span>
                      <p className="eyebrow mb-3">
                        {MONTHS[m.month]} · {m.videos.length}
                      </p>
                      <ul className="space-y-2">
                        {m.videos.map((v) => {
                          const d = videoDate(v);
                          return (
                            <motion.li key={v.id} variants={entryVariants} className="relative">
                              <VideoAdminControls video={v} className="top-1/2 -translate-y-1/2" />
                              <a
                                href={v.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group flex items-center gap-3 rounded-lg p-1.5 -ml-1.5 transition-colors outline-none hover:bg-[color-mix(in_oklch,var(--dream-lilac)_14%,transparent)] focus-visible:ring-2 focus-visible:ring-[var(--dream-lilac)] md:gap-4"
                              >
                                <span className="w-6 shrink-0 text-center font-mono text-sm tabular-nums text-muted-foreground transition-colors group-hover:text-[var(--glow)]">
                                  {String(d.getDate()).padStart(2, "0")}
                                </span>
                                <span className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-[3px] bg-muted md:w-28">
                                  <Image
                                    src={v.thumbnailUrl}
                                    alt=""
                                    fill
                                    sizes="112px"
                                    className="object-cover transition-transform duration-500 group-hover:scale-110"
                                  />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="line-clamp-2 text-sm leading-snug group-hover:text-[var(--glow)]">{v.title}</span>
                                  <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                                    <span className="rounded-full border border-foreground/20 px-2 py-px font-mono text-[10px] tracking-wider uppercase">
                                      {iveSectionLabel[v.section]}
                                    </span>
                                    {v.collection && <span className="truncate">{v.collection}</span>}
                                    {!v.publishedAt && <span className="shrink-0 opacity-70">· kept</span>}
                                  </span>
                                </span>
                              </a>
                            </motion.li>
                          );
                        })}
                      </ul>
                    </motion.li>
                  ))}
                </ol>
              </section>
            ))}
            </div>
          </div>
        )}
        {sorted.length > limit && (
          <button
            onClick={() => setLimit((l) => l + PAGE)}
            className="mx-auto mt-2 block font-mono text-[11px] tracking-[0.25em] uppercase text-muted-foreground underline decoration-dashed underline-offset-4 hover:text-foreground"
          >
            Turn the page · {sorted.length - limit} more
          </button>
        )}
      </div>
    </div>
  );
}
