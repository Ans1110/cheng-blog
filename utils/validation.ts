import { z } from "zod";

export const loginSchema = z.object({
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long")
    .max(255, "Password must be less than 255 characters"),
});

export const createPostSchema = z.object({
  slug: z
    .string()
    .min(1, "Slug is required")
    .max(255)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  title: z.string().min(1, "Title is required").max(255),
  content: z.string().min(1, "Content is required"),
  excerpt: z.string().max(500).optional(),
  tags: z.array(z.string()).default([]),
  published: z.boolean().default(false),
});

export const updatePostSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(255)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens")
    .optional(),
  title: z.string().min(1).max(255).optional(),
  content: z.string().min(1).optional(),
  excerpt: z.string().max(500).optional().nullable(),
  tags: z.array(z.string()).optional(),
  published: z.boolean().optional(),
});

/** Optional publish time for posts and notes, set by hand in admin. */
export const createdAtSchema = z.object({
  createdAt: z.coerce.date({ error: "Invalid upload time" }).optional(),
});

export const createNoteSchema = z.object({
  slug: z
    .string()
    .min(1, "Slug is required")
    .max(255)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  title: z.string().min(1, "Title is required").max(255),
  content: z.string(),
  category: z.string().min(1, "Category is required").max(100),
  tags: z.array(z.string()).default([]),
  pdfUrl: z.string().url().max(500).nullable().optional(),
}).refine((d) => d.content.trim().length > 0 || !!d.pdfUrl, {
  message: "Write some content or attach a PDF",
  path: ["content"],
});

export const updateNoteSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(255)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens")
    .optional(),
  title: z.string().min(1).max(255).optional(),
  content: z.string().optional(),
  category: z.string().min(1).max(100).optional(),
  tags: z.array(z.string()).optional(),
  pdfUrl: z.string().url().max(500).nullable().optional(),
});

export const createNoteCategorySchema = z.object({
  id: z
    .string()
    .min(1, "ID is required")
    .max(100)
    .regex(/^[a-z0-9-]+$/, "ID must be lowercase alphanumeric with hyphens"),
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
  icon: z.string().max(100).optional(),
});

export const updateNoteCategorySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional().nullable(),
  icon: z.string().max(100).optional().nullable(),
});

export const createInterestSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(50),
});

export const dailyImageSchema = z.object({
  url: z.string().url("Invalid image URL").max(500),
  caption: z.string().max(300, "Caption must be 300 characters or less"),
});

export const createDailyPostSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(255),
  content: z.string().max(100000),
  images: z.array(dailyImageSchema).min(1, "Add at least one photo").max(20),
});

export const updateDailyPostSchema = createDailyPostSchema.partial();

export type CreateDailyPostInput = z.infer<typeof createDailyPostSchema>;
export type UpdateDailyPostInput = z.infer<typeof updateDailyPostSchema>;

export const filmKinds = ["movie", "series", "anime", "documentary"] as const;

export const createFilmReviewSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(255),
  originalTitle: z.string().trim().max(255).optional().nullable(),
  year: z.number().int().min(1880, "Year looks too early").max(2100, "Year looks too late"),
  kind: z.enum(filmKinds),
  rating: z.number().min(0).max(5).multipleOf(0.5, "Rating must be in half-star steps"),
  genres: z.array(z.string().trim().min(1).max(50)).max(10),
  posterUrl: z.string().url("Invalid poster URL").max(500).optional().nullable(),
  verdict: z.string().trim().min(1, "Verdict is required").max(300),
  review: z.string().max(100000),
  watchedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Watched date must be YYYY-MM-DD"),
  topRank: z.number().int().min(1).max(5).optional().nullable(),
});

export const updateFilmReviewSchema = createFilmReviewSchema.partial();

export type CreateFilmReviewInput = z.infer<typeof createFilmReviewSchema>;
export type UpdateFilmReviewInput = z.infer<typeof updateFilmReviewSchema>;

export const createBoardMessageSchema = z
  .object({
    content: z.string().trim().max(500, "Message must be 500 characters or less"),
    imageUrl: z.string().url("Invalid image URL").max(500).optional().nullable(),
    collectionId: z.number().int().positive().optional().nullable(),
  })
  .refine((m) => m.content.length > 0 || !!m.imageUrl, {
    message: "Write a message or add a photo",
  });

export type CreateBoardMessageInput = z.infer<typeof createBoardMessageSchema>;

/** Move a message into a collection (null = unfiled). */
export const moveBoardMessageSchema = z.object({
  collectionId: z.number().int().positive().nullable(),
});

/** Deepest level a collection can sit at (1 = top level). Keeps the constellation readable. */
export const BOARD_MAX_DEPTH = 3;

export const createBoardCollectionSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60, "Name must be 60 characters or less"),
  parentId: z.number().int().positive().optional().nullable(),
});

export const updateBoardCollectionSchema = createBoardCollectionSchema.partial();

export type MoveBoardMessageInput = z.infer<typeof moveBoardMessageSchema>;
export type CreateBoardCollectionInput = z.infer<typeof createBoardCollectionSchema>;
export type UpdateBoardCollectionInput = z.infer<typeof updateBoardCollectionSchema>;

export const searchSchema = z.object({
  q: z.string().min(1, "Query is required"),
  type: z.enum(["posts", "notes", "all"]).default("all"),
});

export const createProjectSchema = z.object({
  title: z.string().min(1, "Title is required").max(255),
  description: z.string().min(1, "Description is required"),
  imageUrl: z
    .string()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Invalid image URL",
    })
    .optional(),
  tags: z.array(z.string()).default([]),
  projectUrl: z
    .string()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Invalid project URL",
    })
    .optional(),
  githubUrl: z
    .string()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Invalid GitHub URL",
    })
    .optional(),
});

export const updateProjectSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().min(1).optional(),
  imageUrl: z
    .string()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Invalid image URL",
    })
    .optional()
    .nullable(),
  tags: z.array(z.string()).optional(),
  projectUrl: z
    .string()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Invalid project URL",
    })
    .optional()
    .nullable(),
  githubUrl: z
    .string()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Invalid GitHub URL",
    })
    .optional()
    .nullable(),
});

export const createLearningSchema = z.object({
  year: z.number().min(1900, "Year must be greater than 1900"),
  title: z.string().min(1, "Title is required"),
  skills: z.array(z.string()).min(1, "At least one skill is required"),
});

export const updateLearningSchema = z.object({
  year: z.number().min(1900, "Year must be greater than 1900").optional(),
  title: z.string().min(1, "Title is required").optional(),
  skills: z
    .array(z.string())
    .min(1, "At least one skill is required")
    .optional(),
});

export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type SearchInput = z.infer<typeof searchSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateNoteCategoryInput = z.infer<typeof createNoteCategorySchema>;
export type UpdateNoteCategoryInput = z.infer<typeof updateNoteCategorySchema>;
export type CreateLearningInput = z.infer<typeof createLearningSchema>;
export type UpdateLearningInput = z.infer<typeof updateLearningSchema>;

/** Also the order sections appear in on the archive page. */
export const iveSections = [
  "mv",
  "stage",
  "123ive",
  "behind",
  "personal",
  "live",
  "variety",
  "cheering",
] as const;

/** Sections whose videos are grouped into named collections. */
export const iveCollectionSections: readonly IveSection[] = ["stage", "behind", "123ive", "personal", "live"];

export type IveSection = (typeof iveSections)[number];

const iveCollection = z.string().trim().max(100).optional().nullable();

/** A day picked by hand ("YYYY-MM-DD"); null clears it back to the platform's / added date. */
const iveDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
  .refine((d) => {
    const t = Date.parse(`${d}T12:00:00Z`);
    return !Number.isNaN(t) && t > Date.UTC(1970, 0, 2) && t < Date.UTC(2038, 0, 1);
  }, "Pick a date between 1970 and 2037")
  .optional()
  .nullable();

/** Noon UTC keeps the picked day the same day in every timezone from UTC-11 to UTC+11. */
export const iveDateToTimestamp = (d: string) => new Date(`${d}T12:00:00Z`);

export const iveHasRequiredCollection = (v: { section?: IveSection; collection?: string | null }) =>
  !v.section || !iveCollectionSections.includes(v.section) || !!v.collection?.trim();

export const iveVideoUrlSchema = z.object({
  url: z.string().trim().url("Paste a YouTube or Bilibili link").max(500),
});

export const createIveVideoSchema = iveVideoUrlSchema
  .extend({
    section: z.enum(iveSections),
    collection: iveCollection,
    recommended: z.boolean().default(false),
    /** Overrides the date the platform reports. */
    publishedAt: iveDate,
    /** Filled in by hand when the platform won't share the video's details. */
    title: z.string().trim().min(1).max(255).optional(),
    thumbnailUrl: z.string().url("Invalid cover URL").max(500).optional(),
  })
  .refine((v) => !v.title === !v.thumbnailUrl, {
    message: "Add both a title and a cover",
    path: ["title"],
  })
  .refine(iveHasRequiredCollection, {
    message: "This section needs a collection name",
    path: ["collection"],
  });

export const updateIveVideoSchema = z.object({
  section: z.enum(iveSections).optional(),
  collection: iveCollection,
  recommended: z.boolean().optional(),
  publishedAt: iveDate,
  /** true makes this video its collection's cover (and un-covers the others). */
  collectionCover: z.boolean().optional(),
});

/** Renames (or merges) every video in one collection of a section. */
export const renameIveCollectionSchema = z.object({
  section: z.enum(iveSections).refine((s) => iveCollectionSections.includes(s), {
    message: "This section has no collections",
  }),
  from: z.string().trim().min(1).max(100),
  to: z.string().trim().min(1, "Give the collection a name").max(100),
});

export type RenameIveCollectionInput = z.infer<typeof renameIveCollectionSchema>;

/** The admin's order for one section's collections, first to last. */
export const iveCollectionOrderSchema = z.object({
  section: z.enum(iveSections).refine((s) => iveCollectionSections.includes(s), {
    message: "This section has no collections",
  }),
  names: z
    .array(z.string().trim().min(1).max(100))
    .max(500)
    .refine((n) => new Set(n).size === n.length, "Each collection only once"),
});

export type IveCollectionOrderInput = z.infer<typeof iveCollectionOrderSchema>;
/** Saved order of collection names, by section. */
export type IveCollectionOrder = Partial<Record<IveSection, string[]>>;

const percent = z.number().min(0).max(100);

export const iveCoverSchema = z
  .object({
    coverUrl: z.string().url("Invalid cover URL").max(500).nullable().optional(),
    /** Focal point in % — used as CSS object-position. */
    position: z.object({ x: percent, y: percent }).optional(),
  })
  .refine((v) => v.coverUrl !== undefined || v.position !== undefined, {
    message: "Nothing to update",
  });

export type IveCoverInput = z.infer<typeof iveCoverSchema>;

export type CreateIveVideoInput = z.input<typeof createIveVideoSchema>;
export type UpdateIveVideoInput = z.infer<typeof updateIveVideoSchema>;
