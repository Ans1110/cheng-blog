"use client";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SuggestInput } from "@/components/ui/suggest-input";
import { Switch } from "@/components/ui/switch";
import { iveSectionLabel, type IveVideo } from "@/types/ive";
import { iveCollectionSections, iveSections, type IveSection } from "@/utils/validation";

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
