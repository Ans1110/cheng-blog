import { cn } from "@/lib/utils";
import type { IveVideo } from "@/types/ive";
import Image from "@/components/ui/image";
import type { CSSProperties } from "react";

export function formatDuration(sec?: number | null) {
  if (!sec) return null;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export const platformLabel = { youtube: "YouTube", bilibili: "Bilibili" } as const;

// Small, repeatable offsets so prints don't sit perfectly straight: tilt in degrees and tape colour.
const TILTS = [-1.6, 1.2, -0.6, 1.8, -1.2, 0.5];
const TAPES = ["var(--dream-pink)", "var(--dream-blue)", "var(--dream-mint)", "var(--dream-lilac)"];

/** Date a video belongs to on the timeline: when it aired, else when it was kept. */
export const videoDate = (v: IveVideo) => new Date(v.publishedAt ?? v.createdAt);

export const shortDate = (d: Date) =>
  `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;

/** 16:9 cover, title and uploader; opens the video on its platform. */
export function VideoCard({
  video,
  className,
  sizes = "(min-width: 640px) 288px, 256px",
  variant,
  index = 0,
}: {
  video: IveVideo;
  className?: string;
  /** Override when the card is wider than the default row card. */
  sizes?: string;
  /** Editorial look for the archive spreads; leave unset for the plain grid card. */
  variant?: CardVariant;
  /** Position in its spread: varies tilt and tape colour. */
  index?: number;
}) {
  if (variant === "feature") return <FeatureCard video={video} sizes={sizes} className={className} />;
  if (variant === "print") return <PrintCard video={video} index={index} sizes={sizes} className={className} />;
  if (variant === "ticket") return <TicketCard video={video} index={index} sizes={sizes} className={className} />;
  if (variant === "caption") return <CaptionCard video={video} sizes={sizes} className={className} />;
  const duration = formatDuration(video.durationSec);
  return (
    <a
      href={video.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn("group block w-64 shrink-0 snap-start outline-none sm:w-72", className)}
    >
      <div className="relative aspect-video overflow-hidden rounded-xl bg-muted ring-1 ring-[var(--glass-border)] transition-shadow duration-300 group-hover:shadow-[0_10px_30px_-10px_var(--dream-lilac)] group-focus-visible:ring-2 group-focus-visible:ring-[var(--dream-lilac)]">
        <Image
          src={video.thumbnailUrl}
          alt=""
          fill
          sizes={sizes}
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
          {platformLabel[video.platform]}
        </span>
        {duration && (
          <span className="absolute bottom-2 right-2 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[11px] text-white">
            {duration}
          </span>
        )}
      </div>
      <p className="mt-2.5 line-clamp-2 text-sm font-medium leading-snug group-hover:text-[var(--glow)]">
        {video.title}
      </p>
      {video.author && (
        <p className="mt-1 truncate text-xs text-muted-foreground">{video.author}</p>
      )}
    </a>
  );
}

export type CardVariant = "feature" | "print" | "caption" | "ticket";

type CardProps = { video: IveVideo; sizes: string; className?: string };

const linkProps = (v: IveVideo) => ({ href: v.url, target: "_blank", rel: "noopener noreferrer" });
const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-[var(--dream-lilac)]";

/** Lead story: the cover fills the slot, title set over it. */
function FeatureCard({ video, sizes, className }: CardProps) {
  return (
    <a {...linkProps(video)} className={cn("group relative block overflow-hidden rounded-md bg-muted text-white", focusRing, className)}>
      <div className="relative aspect-[4/3]">
        <Image src={video.thumbnailUrl} alt="" fill sizes={sizes} className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
        <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/15 to-transparent" />
      </div>
      <div className="absolute inset-x-0 bottom-0 p-4 md:p-6">
        <p className="font-mono text-[10px] tracking-[0.25em] uppercase text-white/75">
          {platformLabel[video.platform]} · {shortDate(videoDate(video))}
        </p>
        <p className="mt-2 line-clamp-3 font-display text-2xl italic leading-[1.05] md:text-4xl">{video.title}</p>
        {video.author && <p className="mt-2 text-xs text-white/70">{video.author}</p>}
      </div>
    </a>
  );
}

/** A photo print in a white border, sometimes taped, sitting slightly off-straight. */
function PrintCard({ video, sizes, className, index }: CardProps & { index: number }) {
  const duration = formatDuration(video.durationSec);
  const tilt = TILTS[index % TILTS.length];
  const tape = { "--tape": TAPES[index % TAPES.length] } as CSSProperties;
  return (
    <a
      {...linkProps(video)}
      style={{ rotate: `${tilt}deg` }}
      className={cn(
        "ive-paper group relative block rounded-[3px] p-2 pb-3 text-[#2b2340] transition-[rotate,translate] duration-300 hover:-translate-y-1 hover:rotate-0!",
        focusRing,
        className,
      )}
    >
      {index % 2 === 0 && (
        <span aria-hidden className="ive-tape -top-2.5 left-1/2 -translate-x-1/2" style={{ ...tape, rotate: `${-tilt * 2}deg` }} />
      )}
      <div className="relative aspect-video overflow-hidden rounded-[2px] bg-muted">
        <Image src={video.thumbnailUrl} alt="" fill sizes={sizes} className="object-cover" />
        {duration && (
          <span className="absolute bottom-1.5 right-1.5 rounded-sm bg-black/65 px-1 py-0.5 font-mono text-[10px] text-white">{duration}</span>
        )}
      </div>
      <p className="mt-2.5 line-clamp-2 px-0.5 text-[13px] font-medium leading-snug">{video.title}</p>
      <p className="mt-1 px-0.5 font-mono text-[10px] tracking-wider text-[#2b2340]/55 tabular-nums">{shortDate(videoDate(video))}</p>
    </a>
  );
}

/** No frame at all: image, then a magazine caption under a hairline. */
function CaptionCard({ video, sizes, className }: CardProps) {
  return (
    <a {...linkProps(video)} className={cn("group block", focusRing, className)}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[5px] bg-muted">
        <Image src={video.thumbnailUrl} alt="" fill sizes={sizes} className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
      </div>
      <div className="mt-2 flex gap-3 border-t border-foreground/20 pt-2">
        <span className="shrink-0 font-mono text-[10px] tracking-wider text-muted-foreground tabular-nums">
          {shortDate(videoDate(video))}
        </span>
        <span className="line-clamp-2 font-display text-[17px] italic leading-tight group-hover:text-[var(--glow)]">{video.title}</span>
      </div>
    </a>
  );
}

/** Y2K ticket stub: dashed outline, a tear line and a mono admit line. */
function TicketCard({ video, sizes, className, index }: CardProps & { index: number }) {
  return (
    <a
      {...linkProps(video)}
      className={cn(
        "group relative block rounded-md border border-dashed border-foreground/30 p-2 transition-colors hover:border-[var(--glow)]",
        focusRing,
        className,
      )}
      style={{ background: `color-mix(in oklch, ${TAPES[index % TAPES.length]} 14%, transparent)` }}
    >
      <div className="relative aspect-[16/10] overflow-hidden rounded-[3px] bg-muted">
        <Image src={video.thumbnailUrl} alt="" fill sizes={sizes} className="object-cover" />
      </div>
      {/* Tear line */}
      <div aria-hidden className="my-2.5 border-t border-dashed border-foreground/30" />
      <p className="line-clamp-2 px-1 text-[13px] font-medium leading-snug group-hover:text-[var(--glow)]">{video.title}</p>
      <p className="mt-1.5 flex justify-between px-1 font-mono text-[9px] tracking-[0.2em] uppercase text-muted-foreground">
        <span>Admit one</span>
        <span className="tabular-nums">{shortDate(videoDate(video))}</span>
      </p>
    </a>
  );
}
