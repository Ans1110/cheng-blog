"use client";

import { IveAdminProvider } from "@/components/record/ive/AdminControls";
import { ArchiveHero } from "@/components/record/ive/ArchiveHero";
import {
  Chapter,
  collectionHref,
  FolderCollage,
  groupCollections,
  VideoCollage,
  type ChapterFrame,
  type CollagePattern,
  type IveCollection,
} from "@/components/record/ive/ArchiveSection";
import { Contents, type ContentsEntry } from "@/components/record/ive/Contents";
import { ContactSheet, ExplorerWindow, type SpreadItem } from "@/components/record/ive/Specials";
import { Timeline } from "@/components/record/ive/Timeline";
import { shortDate, videoDate, type CardVariant } from "@/components/record/ive/VideoCard";
import { useIveCollectionOrder, useIveCover, useIveVideos } from "@/hooks/useIve";
import { iveSectionLabel, type IveVideo } from "@/types/ive";
import {
  iveCollectionSections,
  iveSections,
  type IveSection,
} from "@/utils/validation";
import { Loader2 } from "lucide-react";
import { useMemo } from "react";

/** One-line standfirst under each chapter title. */
const deks: Partial<Record<IveSection, string>> = {
  mv: "Where every era begins.",
  stage: "Music shows, fancams and the stages worth replaying.",
  "123ive": "The group's own variety series, episode by episode.",
  behind: "What happens between takes.",
  personal: "Solo moments from each member.",
  live: "Broadcasts, filed by date.",
  variety: "Guest spots on other shows.",
  cheering: "Learn the chant before the concert.",
};

/**
 * The looks chapters take, in turn, so neighbouring spreads never match: three collages in
 * different frames, then a Y2K explorer window and a contact sheet. Six or more chapters
 * start the cycle again, five chapters apart.
 */
type Look =
  | { kind: "collage"; frame: ChapterFrame; pattern: CollagePattern; variants: CardVariant[]; tint?: string }
  | { kind: "window" }
  | { kind: "sheet" };

const LOOKS: Look[] = [
  { kind: "collage", frame: "side", pattern: "right", variants: ["print", "caption", "ticket"] },
  { kind: "collage", frame: "band", pattern: "scatter", variants: ["caption", "print"], tint: "var(--dream-pink)" },
  { kind: "collage", frame: "open", pattern: "left", variants: ["ticket", "caption", "print"] },
  { kind: "window" },
  { kind: "sheet" },
];

const frameFor = (look: Look): ChapterFrame =>
  look.kind === "collage" ? look.frame : look.kind === "window" ? "window" : "film";

/** Videos or collections in the shape the shelf and the contact sheet take. */
function spreadItems(section: IveSection, list: IveVideo[], collections: IveCollection[] | null): SpreadItem[] {
  return collections
    ? collections.map((c) => ({
        key: c.name,
        href: collectionHref(section, c.name),
        external: false,
        thumb: c.cover.thumbnailUrl,
        title: c.name,
        meta: `${c.videos.length} ${c.videos.length === 1 ? "video" : "videos"}`,
        marked: c.videos.some((v) => v.recommended),
      }))
    : list.map((v) => ({
        key: v.id,
        href: v.url,
        external: true,
        thumb: v.thumbnailUrl,
        title: v.title,
        meta: shortDate(videoDate(v)),
        marked: v.recommended,
        video: v,
      }));
}

const pad = (n: number) => String(n).padStart(2, "0");

export default function IveArchivePage() {
  const { data, isLoading, error } = useIveVideos();
  const { data: cover } = useIveCover();
  const { data: order } = useIveCollectionOrder();

  const issue = useMemo(() => {
    const videos = data ?? [];
    const recommended = videos.filter((v) => v.recommended);
    const all = iveSections.map((section) => {
      const list = videos.filter((v) => v.section === section);
      const isCollection = iveCollectionSections.includes(section);
      const collections = isCollection ? groupCollections(list, order?.[section]) : [];
      return {
        section,
        list,
        isCollection,
        collections,
        count: isCollection ? collections.length : list.length,
        unit: isCollection ? "folders" : "videos",
      };
    });
    // Empty chapters stay out of the flow; the contents page names them instead.
    const chapters = all
      .filter((c) => c.list.length)
      .map((c, i) => ({ ...c, no: pad(i + 1) }));
    const empty = all
      .filter((c) => !c.list.length)
      .map((c) => iveSectionLabel[c.section]);

    const contents: ContentsEntry[] = [
      ...(recommended.length
        ? [
            {
              id: "picks",
              no: "00",
              title: "My Picks",
              count: recommended.length,
              unit: "videos",
              thumb: recommended[0].thumbnailUrl,
            },
          ]
        : []),
      ...chapters.map((c) => ({
        id: `ch-${c.section}`,
        no: c.no,
        title: iveSectionLabel[c.section],
        count: c.count,
        unit: c.unit,
        thumb: c.list[0].thumbnailUrl,
      })),
      {
        id: "chronicle",
        no: pad(chapters.length + 1),
        title: "Chronicle",
        count: videos.length,
        unit: "entries",
      },
    ];

    const years = videos.map((v) => videoDate(v).getFullYear());
    const span = years.length
      ? `${Math.min(...years)} — ${Math.max(...years)}`
      : undefined;

    return { videos, recommended, chapters, empty, contents, span };
  }, [data, order]);

  return (
    <IveAdminProvider videos={issue.videos}>
      <div className="mx-auto max-w-6xl px-4 pb-24">
        <ArchiveHero
          coverUrl={cover?.coverUrl}
          position={cover?.position}
          total={issue.videos.length}
          lines={issue.chapters.map((c) => ({
            label: iveSectionLabel[c.section],
            count: c.list.length,
          }))}
        />

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading...
          </div>
        ) : error ? (
          <p className="py-20 text-center text-muted-foreground">
            {error.message}
          </p>
        ) : (
          <div className="mt-16 space-y-28 md:mt-24 md:space-y-40">
            <Contents
              entries={issue.contents}
              empty={issue.empty}
              span={issue.span}
            />

            {issue.recommended.length > 0 && (
              <Chapter
                id="picks"
                no="00"
                title="My Picks"
                dek="Start here — the ones worth watching twice."
                count={issue.recommended.length}
                unit="videos"
                frame="open"
              >
                <VideoCollage
                  videos={issue.recommended}
                  pattern="left"
                  variants={["caption", "print", "ticket"]}
                />
              </Chapter>
            )}

            {issue.chapters.map((c, i) => {
              const look = LOOKS[i % LOOKS.length];
              return (
                <Chapter
                  key={c.section}
                  id={`ch-${c.section}`}
                  no={c.no}
                  title={iveSectionLabel[c.section]}
                  dek={deks[c.section]}
                  count={c.count}
                  unit={c.unit}
                  frame={frameFor(look)}
                  tint={look.kind === "collage" ? look.tint : undefined}
                >
                  {look.kind === "window" ? (
                    <ExplorerWindow
                      folders={c.isCollection}
                      path={["IVE", "Archive", iveSectionLabel[c.section]]}
                      items={spreadItems(c.section, c.list, c.isCollection ? c.collections : null)}
                    />
                  ) : look.kind === "sheet" ? (
                    <ContactSheet
                      roll={c.no}
                      items={spreadItems(c.section, c.list, c.isCollection ? c.collections : null)}
                    />
                  ) : c.isCollection ? (
                    <FolderCollage section={c.section} collections={c.collections} pattern={look.pattern} />
                  ) : (
                    <VideoCollage videos={c.list} pattern={look.pattern} variants={look.variants} />
                  )}
                </Chapter>
              );
            })}

            <Chapter
              id="chronicle"
              no={pad(issue.chapters.length + 1)}
              title="Chronicle"
              dek="Every entry on one line of time, newest first."
              count={issue.videos.length}
              unit="entries"
              frame="open"
            >
              <Timeline videos={issue.videos} />
            </Chapter>

            <footer className="flex items-center justify-between border-t border-foreground/15 pt-4">
              <span className="eyebrow">
                Dive Edition · fan-made, not official
              </span>
              <span
                aria-hidden
                className="ive-barcode h-5 w-16 text-foreground/60"
              />
            </footer>
          </div>
        )}
      </div>
    </IveAdminProvider>
  );
}
