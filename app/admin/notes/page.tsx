"use client";

import { CategoriesPanel } from "@/components/admin/CategoriesPanel";
import { NotesPanel } from "@/components/admin/NotesPanel";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCategories } from "@/hooks/useCategories";
import { useNotes } from "@/hooks/useNotes";
import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

type Tab = "notes" | "categories";

function AdminNotes() {
  const router = useRouter();
  const pathname = usePathname();
  // The tab lives in the URL so category create/edit pages can return to it.
  const tab: Tab = useSearchParams().get("tab") === "categories" ? "categories" : "notes";
  const { data: notes } = useNotes();
  const { data: categories } = useCategories();

  const setTab = (next: string) =>
    router.replace(next === "categories" ? `${pathname}?tab=categories` : pathname, { scroll: false });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Notes</h1>
          <p className="text-sm text-muted-foreground">
            {notes ? `${notes.length} notes` : "…"}
            {categories ? ` · ${categories.length} categories` : ""}
          </p>
        </div>
        <Button asChild>
          <Link href={tab === "notes" ? "/admin/notes/new" : "/admin/categories/new"}>
            <Plus className="mr-2 size-4" />
            {tab === "notes" ? "New note" : "New category"}
          </Link>
        </Button>
      </header>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="notes">Notes</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
        </TabsList>
        <TabsContent value="notes" className="mt-5">
          <NotesPanel />
        </TabsContent>
        <TabsContent value="categories" className="mt-5">
          <CategoriesPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function AdminNotesPage() {
  // useSearchParams needs a Suspense boundary in a client page.
  return (
    <Suspense>
      <AdminNotes />
    </Suspense>
  );
}
