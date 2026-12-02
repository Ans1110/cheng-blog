"use client";

import { AddVideoBar } from "@/components/admin/ive/AddVideoBar";
import { CoverEditor } from "@/components/admin/ive/CoverEditor";
import { VideoLibrary, type LibraryFilter } from "@/components/admin/ive/VideoLibrary";
import { collectionsBySection } from "@/components/record/ive/PlacementFields";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useIveVideos } from "@/hooks/useIve";
import { cn } from "@/lib/utils";
import { iveSectionLabel } from "@/types/ive";
import { iveSections } from "@/utils/validation";
import { ExternalLink, Loader2, Star } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

export default function AdminIvePage() {
  const { data, isLoading, error } = useIveVideos();
  const [filter, setFilter] = useState<LibraryFilter>("all");

  const videos = useMemo(() => data ?? [], [data]);
  const knownCollections = useMemo(() => collectionsBySection(videos), [videos]);

  const filters = useMemo(() => {
    const count = (f: LibraryFilter) =>
      f === "all" ? videos.length : f === "picks" ? videos.filter((v) => v.recommended).length : videos.filter((v) => v.section === f).length;
    return [
      { id: "all" as const, label: "All videos", n: count("all") },
      { id: "picks" as const, label: "My Picks", n: count("picks") },
      ...iveSections.map((s) => ({ id: s, label: iveSectionLabel[s], n: count(s) })),
    ];
  }, [videos]);

  const picks = filters[1].n;
  const defaultSection = filter !== "all" && filter !== "picks" ? filter : "mv";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">IVE Archive</h1>
          <p className="text-sm text-muted-foreground">
            {videos.length} videos · {picks} {picks === 1 ? "pick" : "picks"} ·{" "}
            {filters.slice(2).filter((f) => f.n).length} of {iveSections.length} sections in use
          </p>
        </div>
        <Link
          href="/record/kpop/archive"
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm transition-colors hover:bg-muted"
        >
          View page <ExternalLink className="size-3.5" />
        </Link>
      </header>

      <Tabs defaultValue="videos">
        <TabsList>
          <TabsTrigger value="videos">Videos</TabsTrigger>
          <TabsTrigger value="cover">Cover</TabsTrigger>
        </TabsList>

        <TabsContent value="videos" className="mt-5 space-y-6">
          <AddVideoBar
            defaultSection={defaultSection}
            defaultPick={filter === "picks"}
            knownCollections={knownCollections}
          />

          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading videos…
            </div>
          ) : error ? (
            <p className="py-16 text-center text-muted-foreground">{error.message}</p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
              {/* Section rail: a row of chips on small screens, a list beside the videos on large ones */}
              <nav aria-label="Filter videos" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:sticky lg:top-24 lg:flex-col lg:self-start lg:overflow-visible">
                {filters.map((f, i) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    aria-pressed={filter === f.id}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      filter === f.id ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                      i === 1 && "lg:mb-2",
                      !f.n && filter !== f.id && "opacity-60",
                    )}
                  >
                    {f.id === "picks" && <Star className="size-3.5 fill-amber-400 text-amber-400" />}
                    {f.label}
                    <span className="ml-auto pl-2 text-xs tabular-nums text-muted-foreground">{f.n}</span>
                  </button>
                ))}
              </nav>

              <VideoLibrary videos={videos} filter={filter} knownCollections={knownCollections} />
            </div>
          )}
        </TabsContent>

        <TabsContent value="cover" className="mt-5 max-w-5xl">
          <CoverEditor />
        </TabsContent>
      </Tabs>
    </div>
  );
}
