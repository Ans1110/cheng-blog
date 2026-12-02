"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SuggestInput } from "@/components/ui/suggest-input";
import { Switch } from "@/components/ui/switch";
import { usePreviewIveVideo } from "@/hooks/useIve";
import { iveSectionLabel, type IveVideo } from "@/types/ive";
import { iveCollectionSections, iveSections, type IveSection } from "@/utils/validation";
import { format } from "date-fns";
import { CalendarSync, Loader2, X } from "lucide-react";
import { toast } from "sonner";

export const needsCollection = (s: IveSection) => iveCollectionSections.includes(s);

/** Collection names already used in each section, for the collection field's suggestions. */
export function collectionsBySection(videos: IveVideo[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const v of videos) {
    if (!v.collection) continue;
    const list = (out[v.section] ??= []);
    if (!list.includes(v.collection)) list.push(v.collection);
  }
  return out;
}

/** Section select + collection field (only for grouped sections) + "My Pick" switch. */
export function PlacementFields({
  idPrefix,
  section,
  setSection,
  collection,
  setCollection,
  recommended,
  setRecommended,
  knownCollections,
}: {
  idPrefix: string;
  section: IveSection;
  setSection: (s: IveSection) => void;
  collection: string;
  setCollection: (c: string) => void;
  recommended: boolean;
  setRecommended: (r: boolean) => void;
  knownCollections: Record<string, string[]>;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-section`}>Section</Label>
        <Select value={section} onValueChange={(v) => setSection(v as IveSection)}>
          <SelectTrigger id={`${idPrefix}-section`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {iveSections.map((s) => (
              <SelectItem key={s} value={s}>
                {iveSectionLabel[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-collection`}>Collection</Label>
        <SuggestInput
          id={`${idPrefix}-collection`}
          value={collection}
          onChange={setCollection}
          suggestions={knownCollections[section] ?? []}
          disabled={!needsCollection(section)}
          placeholder={needsCollection(section) ? "e.g. LOVE DIVE stages" : "Not used in this section"}
          maxLength={100}
        />
      </div>
      <label className="flex h-9 items-center gap-2 text-sm">
        <Switch checked={recommended} onCheckedChange={setRecommended} />
        My Pick
      </label>
    </div>
  );
}

/** A stored timestamp as the local day a date input shows ("" when there is none). */
export const toDateInput = (iso?: string | null) => (iso ? format(new Date(iso), "yyyy-MM-dd") : "");

/**
 * The day a video sits at on the timeline. Empty falls back to `fallbackHint`'s date;
 * with `videoUrl`, a button reads the upload date from the platform again.
 */
export function VideoDateField({
  idPrefix,
  value,
  onChange,
  videoUrl,
  fallbackHint,
}: {
  idPrefix: string;
  value: string;
  onChange: (v: string) => void;
  videoUrl?: string;
  fallbackHint: string;
}) {
  const preview = usePreviewIveVideo();

  const useVideoDate = () => {
    if (!videoUrl) return;
    preview.mutate(videoUrl, {
      onSuccess: (meta) => {
        if (meta.publishedAt) onChange(toDateInput(meta.publishedAt));
        else toast.error("The platform didn't share this video's date");
      },
      onError: (e) => toast.error(e.message),
    });
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={`${idPrefix}-date`}>Date</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={`${idPrefix}-date`}
          type="date"
          value={value}
          min="1970-01-02"
          max="2037-12-31"
          onChange={(e) => onChange(e.target.value)}
          className="w-44"
        />
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
            <X className="size-3.5" /> Clear
          </Button>
        )}
        {videoUrl && (
          <Button type="button" variant="outline" size="sm" onClick={useVideoDate} disabled={preview.isPending}>
            {preview.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <CalendarSync className="size-3.5" />}
            Use video&apos;s date
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{value ? "Set by you." : fallbackHint}</p>
    </div>
  );
}
