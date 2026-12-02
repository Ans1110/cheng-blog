"use client";

import { NoteEditor } from "@/components/admin";
import { useCreateNote } from "@/hooks/useNotes";
import { CreateNote } from "@/types/note";
import { useRouter } from "next/navigation";

export default function NewNotePage() {
  const router = useRouter();
  const createNote = useCreateNote();

  const handleSave = async (data: CreateNote) => {
    await createNote.mutateAsync(data);
    router.push("/admin/notes");
  };

  return (
    <NoteEditor onSave={handleSave} />
  );
}
