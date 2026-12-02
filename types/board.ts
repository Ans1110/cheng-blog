export interface BoardMessage {
  id: number;
  content: string;
  imageUrl: string | null;
  collectionId: number | null;
  createdAt: string;
}

export interface BoardCollection {
  id: number;
  name: string;
  parentId: number | null;
  /** Messages filed directly in this collection (not its sub-collections). */
  count: number;
}

export interface BoardPage {
  items: BoardMessage[];
  nextCursor: number | null;
}
